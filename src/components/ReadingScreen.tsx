import { useState, type Dispatch, type SetStateAction } from 'react';
import ConfirmModal from './ConfirmModal';
import { compressImage, readMeter, KEY_STORE, type MeterResult } from '../services/geminiService';
import { money, previousReadings, total } from '../utils/billing';
import type { AppData, Bill } from '../types';
interface Props { data: AppData; setData: Dispatch<SetStateAction<AppData>>; roomId: string; month: string; onBack: () => void; onSaved: () => void; }
type Kind = 'electric' | 'water';
const num = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(',', '.')));
const field = 'mt-1 h-14 w-full rounded-xl border border-slate-300 bg-white px-4';

export default function ReadingScreen({ data, setData, roomId, month, onBack, onSaved }: Props) {
  const room = data.rooms.find((r) => r.id === roomId)!;
  const bill = data.bills[month]?.[roomId];
  const prev = previousReadings(data.bills, month, room);
  const skip = bill?.skipElectricity ?? room.skipElectricity ?? false;
  const [f, setF] = useState({
    electricOld: String(bill?.electricOld ?? prev.electricOld ?? ''),
    electricNew: String(bill?.electricNew ?? ''),
    waterOld: String(bill?.waterOld ?? prev.waterOld ?? ''),
    waterNew: String(bill?.waterNew ?? ''),
    people: String(bill?.people ?? room.people),
    extra: String(Math.abs(bill?.extra ?? 0) || ''),
    note: bill?.note ?? '',
  });
  const [minus, setMinus] = useState((bill?.extra ?? 0) < 0);
  const key = localStorage.getItem(KEY_STORE);
  const [busy, setBusy] = useState<Kind | null>(null);
  const [error, setError] = useState('');
  const [scan, setScan] = useState<{ kind: Kind; image: string; result: MeterResult } | null>(null);
  const set = (k: keyof typeof f, v: string) => setF((s) => ({ ...s, [k]: v }));

  async function onFile(kind: Kind, file?: File) {
    if (!file) return;
    setError(''); setBusy(kind);
    try {
      const image = await compressImage(file);
      const result = await readMeter(image, kind === 'electric' ? 'điện' : 'nước', data.settings.geminiModel);
      setScan({ kind, image, result });
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(null); }
  }

  const draft: Bill = {
    skipElectricity: skip,
    electricOld: skip ? 0 : num(f.electricOld), electricNew: skip ? 0 : num(f.electricNew),
    waterOld: num(f.waterOld), waterNew: num(f.waterNew),
    people: num(f.people), extra: (minus ? -1 : 1) * (num(f.extra) || 0), note: f.note.trim(),
    rent: bill?.rent ?? room.rent, prices: bill?.prices ?? data.settings.prices,
    status: 'waiting', updatedAt: 0,
  };
  const filled = [draft.electricOld, draft.electricNew, draft.waterOld, draft.waterNew, draft.people].every((n) => Number.isFinite(n) && n >= 0);
  const lower = draft.electricNew < draft.electricOld || draft.waterNew < draft.waterOld;
  const ready = filled && !lower;

  function save(status: Bill['status']) {
    const now = Date.now();
    setData((d) => ({
      ...d, updatedAt: now,
      bills: { ...d.bills, [month]: { ...d.bills[month], [roomId]: { ...draft, status, updatedAt: now } } },
    }));
    onSaved();
  }

  const meter = (kind: Kind, title: string) => (
    <section className="mt-4 rounded-2xl bg-white p-4">
      <h2 className="text-lg font-bold">{title}</h2>
      <label className={`mt-2 flex h-14 items-center justify-center rounded-xl bg-amber-300 font-bold ${busy || !key ? 'opacity-40' : ''}`}>
        {busy === kind ? 'Đang đọc ảnh…' : 'Chụp ảnh / Tải ảnh đồng hồ'}
        <input type="file" accept="image/*" capture="environment" className="hidden" disabled={!!busy || !key}
          onChange={(e) => { onFile(kind, e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      <label className={`mt-2 flex h-12 items-center justify-center rounded-xl border-2 border-amber-400 font-bold ${busy || !key ? 'opacity-40' : ''}`}>
        Chọn ảnh có sẵn
        <input type="file" accept="image/*" className="hidden" disabled={!!busy || !key}
          onChange={(e) => { onFile(kind, e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <label>Số cũ<input inputMode="decimal" className={field} value={f[`${kind}Old`]} onChange={(e) => set(`${kind}Old`, e.target.value)} /></label>
        <label>Số mới<input inputMode="decimal" className={field} value={f[`${kind}New`]} onChange={(e) => set(`${kind}New`, e.target.value)} /></label>
      </div>
      {draft[`${kind}New`] < draft[`${kind}Old`] && <p role="alert" className="mt-2 text-red-700">Số mới nhỏ hơn số cũ. Kiểm tra lại (nếu thay đồng hồ, sửa số cũ).</p>}
    </section>
  );

  return (
    <main className="mx-auto max-w-md px-4 pb-10 pt-[calc(env(safe-area-inset-top)+1rem)]">
      <button onClick={onBack} className="h-12 pr-6 text-lg">‹ Quay lại</button>
      <h1 className="text-2xl font-bold">{room.name}, tháng {month.slice(5)}/{month.slice(0, 4)}</h1>
      {!key && <p className="mt-3 rounded-xl bg-amber-100 p-3">Muốn đọc ảnh, hãy nhập Gemini API Key trong Cài đặt.</p>}
      {error && <p role="alert" className="mt-3 rounded-xl bg-red-100 p-3 text-red-800">{error}</p>}
      {skip ? <p className="mt-4 rounded-2xl bg-white p-4">Tiền điện: Khách tự thanh toán</p> : meter('electric', 'Điện')}
      {meter('water', 'Nước')}
      <section className="mt-4 rounded-2xl bg-white p-4">
        <label>Số người đang ở<input inputMode="numeric" className={field} value={f.people} onChange={(e) => set('people', e.target.value)} /></label>
        <p className="mt-3">Tiền phát sinh</p>
        <div className="flex gap-2">
          <button onClick={() => setMinus(!minus)} className="mt-1 h-14 w-28 shrink-0 rounded-xl border border-slate-300 font-bold">{minus ? '− Trừ' : '+ Cộng'}</button>
          <input inputMode="numeric" aria-label="Số tiền phát sinh" className={field} value={f.extra} onChange={(e) => set('extra', e.target.value.replace(/\D/g, ''))} />
        </div>
        <label className="mt-3 block">Lý do<input className={field} value={f.note} onChange={(e) => set('note', e.target.value)} /></label>
      </section>
      <p className="mt-4 text-center text-3xl font-bold">{ready ? money(total(draft)) : 'Chưa đủ số liệu'}</p>
      <button disabled={!ready} onClick={() => save(bill && total(bill) === total(draft) ? bill.status : 'waiting')} className="mt-3 h-14 w-full rounded-xl bg-[#4338ca] font-bold text-white disabled:opacity-40">Lưu hóa đơn</button>
      {bill && <button disabled={!ready} onClick={() => save(bill.status === 'paid' ? 'waiting' : 'paid')} className="mt-2 h-14 w-full rounded-xl bg-emerald-200 font-bold disabled:opacity-40">{bill.status === 'paid' ? 'Đánh dấu chưa thu' : 'Đã thu tiền'}</button>}
      {scan && <ConfirmModal image={scan.image} result={scan.result}
        old={Number.isFinite(draft[`${scan.kind}Old`]) ? draft[`${scan.kind}Old`] : null}
        onClose={() => setScan(null)} onOk={(v) => { set(`${scan.kind}New`, v); setScan(null); }} />}
    </main>
  );
}
