import { useState, type Dispatch, type SetStateAction, type ReactNode } from 'react';
import SyncBox from './SyncBox';
import { normalize } from '../hooks/useStorage';
import { compressImage, KEY_STORE } from '../services/geminiService';
import type { AppData, Room, Settings } from '../types';
interface Props { data: AppData; setData: Dispatch<SetStateAction<AppData>>; month: string; onBack: () => void; onYear: () => void; }
const box = 'mt-1 h-12 w-full rounded-lg border border-slate-300 bg-white px-3';
const button = 'mt-3 flex min-h-[56px] w-full items-center justify-center rounded-xl bg-[#4338ca] px-4 font-bold text-white';

function Input({ label, value, onChange, numeric, type = 'text' }: { label: string; value: string | number | undefined; onChange: (v: string) => void; numeric?: boolean; type?: string }) {
  return <label className="mt-3 block">{label}<input type={type} inputMode={numeric ? 'numeric' : undefined} className={box} value={value ?? ''}
    onChange={(e) => onChange(numeric ? e.target.value.replace(/\D/g, '') : e.target.value)} /></label>;
}
const Group = ({ title, children }: { title: string; children: ReactNode }) =>
  <section className="mt-4 rounded-2xl bg-white p-4"><h2 className="text-lg font-bold text-indigo-800">{title}</h2>{children}</section>;

/** Kiểm tra file sao lưu trước khi nạp */
function valid(d: any): boolean {
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  const prices = (p: any) => !!p && [p.electric, p.water, p.cleaning].every(num);
  return !!d && Array.isArray(d.rooms) && d.rooms.length > 0 &&
    d.rooms.every((r: any) => r && typeof r.id === 'string' && typeof r.name === 'string' && num(r.rent) && num(r.people)) &&
    prices(d.settings?.prices) && !!d.bills && typeof d.bills === 'object' &&
    Object.values(d.bills).every((m: any) => !!m && Object.values(m).every((b: any) =>
      !!b && prices(b.prices) && ['waiting', 'paid'].includes(b.status) &&
      [b.rent, b.people, b.extra, b.electricOld, b.electricNew, b.waterOld, b.waterNew].every(num)));
}

export default function SettingsScreen({ data, setData, month, onBack, onYear }: Props) {
  const s = data.settings;
  const [key, setKey] = useState(localStorage.getItem(KEY_STORE) ?? '');
  const [show, setShow] = useState(false);
  const [message, setMessage] = useState('');
  const setSettings = (patch: Partial<Settings>) => setData((d) => ({ ...d, updatedAt: Date.now(), settings: { ...d.settings, ...patch } }));
  const setRoom = (id: string, patch: Partial<Room>) => setData((d) => ({ ...d, updatedAt: Date.now(), rooms: d.rooms.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));

  /** Số mới của đồng hồ áp dụng từ kỳ chưa chốt */
  function setMeter(room: Room, kind: 'Electric' | 'Water', v: string) {
    const [y, m] = month.split('-').map(Number);
    const next = new Date(y, m, 1);
    const from = data.bills[month]?.[room.id] ? `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}` : month;
    setRoom(room.id, { [`initial${kind}`]: v === '' ? undefined : Number(v), [kind === 'Electric' ? 'electricFrom' : 'waterFrom']: v === '' ? undefined : from });
  }

  async function uploadQr(f?: File) {
    if (!f) return;
    try { setSettings({ bankQr: await compressImage(f, 1200) }); }
    catch (e) { alert((e as Error).message); }
  }
  function exportFile() {
    const t = new Date();
    const day = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    const url = URL.createObjectURL(new Blob([JSON.stringify({ app: 'quan-ly-tro', data })], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = `quan-ly-tro-backup-${day}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage(`Đã xuất file ${a.download}.`);
  }
  async function importFile(f?: File) {
    if (!f) return;
    try {
      const json = JSON.parse(await f.text());
      if (json.app !== 'quan-ly-tro' || !valid(json.data)) throw new Error();
      if (!confirm('Ghi đè toàn bộ dữ liệu hiện tại bằng file này?')) return;
      setData({ ...normalize(json.data), updatedAt: Date.now() });
      setMessage('Đã nhập dữ liệu thành công.');
    } catch { setMessage('Lỗi: đây không phải file sao lưu hợp lệ. Dữ liệu cũ được giữ nguyên.'); }
  }

  return (
    <main className="mx-auto max-w-md px-4 pb-10 pt-[calc(env(safe-area-inset-top)+1rem)]">
      <button onClick={onBack} className="h-12 pr-6 text-lg">‹ Quay lại</button>
      <h1 className="text-2xl font-bold">Cài đặt</h1>
      <button onClick={onYear} className="mt-3 h-14 w-full rounded-2xl bg-gradient-to-r from-indigo-700 to-fuchsia-600 font-bold text-white shadow">Tổng kết năm</button>

      <Group title="Đơn giá và ngày chốt">
        <Input numeric label="Điện (đ/số)" value={s.prices.electric} onChange={(v) => setSettings({ prices: { ...s.prices, electric: Number(v) } })} />
        <Input numeric label="Nước (đ/m³)" value={s.prices.water} onChange={(v) => setSettings({ prices: { ...s.prices, water: Number(v) } })} />
        <Input numeric label="Vệ sinh (đ/người/tháng)" value={s.prices.cleaning} onChange={(v) => setSettings({ prices: { ...s.prices, cleaning: Number(v) } })} />
        <label className="mt-3 block">Ngày chốt số<select className={box} value={s.closingDay} onChange={(e) => setSettings({ closingDay: Number(e.target.value) })}>
          {Array.from({ length: 28 }, (_, i) => <option key={i + 1} value={i + 1}>Ngày {i + 1}</option>)}
        </select></label>
        <p className="mt-2 text-sm text-slate-600">Hóa đơn đã lưu giữ nguyên giá cũ.</p>
      </Group>

      <Group title="Phòng">
        {data.rooms.map((r) => (
          <details key={r.id} className="border-b border-slate-200">
            <summary className="py-4 font-bold">{r.name}{r.skipElectricity ? ' (tự trả điện)' : ''}</summary>
            <Input label="Tên phòng" value={r.name} onChange={(v) => setRoom(r.id, { name: v })} />
            <Input label="Tên khách" value={r.tenant} onChange={(v) => setRoom(r.id, { tenant: v })} />
            <Input type="tel" label="SĐT / Zalo" value={r.phone} onChange={(v) => setRoom(r.id, { phone: v })} />
            <Input numeric label="Giá thuê" value={r.rent} onChange={(v) => setRoom(r.id, { rent: Number(v) })} />
            <Input numeric label="Số người đang ở" value={r.people} onChange={(v) => setRoom(r.id, { people: Number(v) })} />
            <label className="mt-3 flex h-14 items-center justify-between">Khách tự trả điện
              <input type="checkbox" role="switch" className="h-7 w-7" checked={!!r.skipElectricity} onChange={(e) => setRoom(r.id, { skipElectricity: e.target.checked })} />
            </label>
            <details className="pb-4">
              <summary className="py-2 underline">Sửa chỉ số ban đầu / thay đồng hồ</summary>
              <Input numeric label="Điện bắt đầu" value={r.initialElectric} onChange={(v) => setMeter(r, 'Electric', v)} />
              <Input numeric label="Nước bắt đầu" value={r.initialWater} onChange={(v) => setMeter(r, 'Water', v)} />
              <p className="mt-2 text-sm text-slate-600">Áp dụng cho kỳ chưa chốt, tính từ tháng đang xem ở Trang chủ.</p>
            </details>
          </details>
        ))}
      </Group>

      <Group title="Ngân hàng và mã QR">
        <Input label="Ngân hàng" value={s.bank.bank} onChange={(v) => setSettings({ bank: { ...s.bank, bank: v } })} />
        <Input label="Chi nhánh" value={s.bank.branch} onChange={(v) => setSettings({ bank: { ...s.bank, branch: v } })} />
        <Input label="Chủ tài khoản" value={s.bank.owner} onChange={(v) => setSettings({ bank: { ...s.bank, owner: v } })} />
        <Input numeric label="Số tài khoản" value={s.bank.account} onChange={(v) => setSettings({ bank: { ...s.bank, account: v } })} />
        <p className="mt-3 text-sm text-slate-600">VietinBank: app tự tạo mã QR cho từng hóa đơn. Ảnh QR bên dưới chỉ dùng khi đổi sang ngân hàng khác.</p>
        {s.bankQr && <img src={s.bankQr} alt="Mã QR hiện tại" className="mx-auto mt-3 max-h-64" />}
        <label className={button}>{s.bankQr ? 'Thay ảnh QR' : 'Tải ảnh mã QR lên'}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => { uploadQr(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
      </Group>

      <Group title="Đọc ảnh bằng Gemini">
        <Input type={show ? 'text' : 'password'} label="Gemini API Key" value={key} onChange={(v) => { setKey(v.trim()); localStorage.setItem(KEY_STORE, v.trim()); }} />
        <button onClick={() => setShow(!show)} className="h-12 underline">{show ? 'Ẩn key' : 'Hiện key'}</button>
      </Group>

      <SyncBox data={data} apply={setData} />

      <Group title="Sao lưu">
        <button onClick={exportFile} className={button}>Xuất file sao lưu (.json)</button>
        <label className={button}>Nhập file sao lưu (.json)
          <input type="file" accept=".json,application/json" className="hidden" onChange={(e) => { importFile(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {message && <p role="status" className="mt-3 rounded-xl bg-amber-100 p-3">{message}</p>}
      </Group>
    </main>
  );
}
