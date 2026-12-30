import { useState, type Dispatch, type SetStateAction } from 'react';
import { compressImage, readSheet, KEY_STORE } from '../services/geminiService';
import { money, previousReadings, total } from '../utils/billing';
import type { AppData, Bill } from '../types';
interface Props { data: AppData; setData: Dispatch<SetStateAction<AppData>>; month: string; onBack: () => void; }
const keys = ['electricOld', 'electricNew', 'waterOld', 'waterNew'] as const;
type Row = Record<(typeof keys)[number], string>;
const num = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(',', '.')));

export default function SheetScreen({ data, setData, month, onBack }: Props) {
  const [rows, setRows] = useState<Record<string, Row>>(() => Object.fromEntries(data.rooms.map((r) => {
    const b = data.bills[month]?.[r.id];
    const p = previousReadings(data.bills, month, r);
    return [r.id, {
      electricOld: String(b?.electricOld ?? p.electricOld ?? ''), electricNew: String(b?.electricNew ?? ''),
      waterOld: String(b?.waterOld ?? p.waterOld ?? ''), waterNew: String(b?.waterNew ?? ''),
    }];
  })));
  const [image, setImage] = useState('');
  const [zoom, setZoom] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function onFile(file?: File) {
    if (!file) return;
    if (!localStorage.getItem(KEY_STORE)) return setMessage('Chưa có Gemini API Key. Hãy nhập key trong Cài đặt.');
    setBusy(true); setMessage('');
    try {
      const img = await compressImage(file, 1600);
      setImage(img);
      await read(img);
    } catch (e) { setMessage((e as Error).message); }
    finally { setBusy(false); }
  }

  async function retry() {
    setBusy(true); setMessage('');
    try { await read(image); }
    catch (e) { setMessage((e as Error).message); }
    finally { setBusy(false); }
  }

  async function read(img: string) {
      const found = await readSheet(img, data.rooms.map((r) => r.name), data.settings.geminiModel);
      const next = { ...rows };
      let count = 0;
      for (const room of data.rooms) {
        const same = found.filter((x) => x.room === room.name);
        const hit = same.length === 1 ? same[0] : undefined;
        // Ảnh mới thay toàn bộ số mới, để không lẫn số của ảnh trước
        next[room.id] = { ...next[room.id], electricNew: String(hit?.electric ?? ''), waterNew: String(hit?.water ?? '') };
        count += (hit?.electric != null && !room.skipElectricity ? 1 : 0) + (hit?.water != null ? 1 : 0);
      }
      setRows(next);
      setMessage(`AI đọc được ${count}/${data.rooms.length * 2 - data.rooms.filter((r) => r.skipElectricity).length} số. Hãy so từng số với ảnh trước khi lưu.`);
  }

  const drafts = data.rooms.map((room) => {
    const old = data.bills[month]?.[room.id];
    const v = rows[room.id];
    const skip = old?.skipElectricity ?? room.skipElectricity ?? false;
    const bill: Bill = {
      skipElectricity: skip, electricOld: skip ? 0 : num(v.electricOld), electricNew: skip ? 0 : num(v.electricNew), waterOld: num(v.waterOld), waterNew: num(v.waterNew),
      extra: old?.extra ?? 0, note: old?.note ?? '', people: old?.people ?? room.people,
      rent: old?.rent ?? room.rent, prices: old?.prices ?? data.settings.prices,
      status: 'waiting', updatedAt: 0,
    };
    const lower = bill.electricNew < bill.electricOld || bill.waterNew < bill.waterOld;
    const ok = !lower && keys.every((k) => Number.isFinite(bill[k]) && bill[k] >= 0);
    if (ok && old?.status === 'paid' && total(old) === total(bill)) bill.status = 'paid';
    return { room, bill, ok, lower };
  });
  const good = drafts.filter((d) => d.ok);

  function save() {
    const now = Date.now();
    setData((d) => ({
      ...d, updatedAt: now,
      bills: { ...d.bills, [month]: { ...d.bills[month], ...Object.fromEntries(good.map((g) => [g.room.id, { ...g.bill, updatedAt: now }])) } },
    }));
    onBack();
  }

  return (
    <main className="mx-auto max-w-md px-4 pb-10 pt-[calc(env(safe-area-inset-top)+1rem)]">
      <button onClick={onBack} className="h-12 pr-6 text-lg">‹ Quay lại</button>
      <h1 className="text-2xl font-bold">Chốt số tháng {month.slice(5)}/{month.slice(0, 4)}</h1>
      <label className={`mt-3 flex h-14 items-center justify-center rounded-xl bg-amber-300 font-bold ${busy ? 'opacity-40' : ''}`}>
        {busy ? 'Đang đọc ảnh…' : 'Chụp / Tải ảnh tờ ghi số'}
        <input type="file" accept="image/*" capture="environment" className="hidden" disabled={busy}
          onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      <label className={`mt-2 flex h-14 items-center justify-center rounded-xl border-2 border-amber-400 bg-white font-bold ${busy ? 'opacity-40' : ''}`}>
        Chọn ảnh có sẵn trong máy
        <input type="file" accept="image/*" className="hidden" disabled={busy}
          onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      {image && <button disabled={busy} onClick={retry} className="mt-2 h-14 w-full rounded-xl bg-indigo-700 font-bold text-white disabled:opacity-40">{busy ? 'Đang đọc ảnh…' : 'Đọc lại ảnh này'}</button>}
      {message && <p role="status" className="mt-3 rounded-xl bg-amber-100 p-3">{message}</p>}
      {image && (
        <div className="mt-3 max-h-[60vh] overflow-auto rounded-xl bg-white">
          <img src={image} alt="Tờ ghi số, bấm để phóng to" onClick={() => setZoom(!zoom)} className={zoom ? 'w-[250%] max-w-none' : 'w-full'} />
        </div>
      )}
      {drafts.map(({ room, bill, ok, lower }) => (
        <section key={room.id} className="mt-3 rounded-2xl bg-white p-4">
          <h2 className="flex justify-between text-lg font-bold"><span>{room.name}</span><span>{ok ? money(total(bill)) : 'Chưa đủ'}</span></h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {keys.filter((k) => !bill.skipElectricity || !k.startsWith('electric')).map((k) => (
              <label key={k} className="text-sm">{k.startsWith('electric') ? 'Điện' : 'Nước'} {k.endsWith('Old') ? 'cũ' : 'mới'}
                <input inputMode="decimal" value={rows[room.id][k]}
                  onChange={(e) => setRows((s) => ({ ...s, [room.id]: { ...s[room.id], [k]: e.target.value } }))}
                  className="h-12 w-full rounded-lg border border-slate-300 px-3" />
              </label>
            ))}
          </div>
          {lower && <p role="alert" className="mt-2 text-red-700">Số mới nhỏ hơn số cũ, kiểm tra lại.</p>}
        </section>
      ))}
      <button disabled={busy || good.length === 0} onClick={save} className="mt-4 h-14 w-full rounded-xl bg-[#4338ca] font-bold text-white disabled:opacity-40">Đã kiểm tra, lưu {good.length}/{data.rooms.length} phòng</button>
    </main>
  );
}
