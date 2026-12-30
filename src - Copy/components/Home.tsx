import { useState } from 'react';
import { lastSync, sync, useUser } from '../services/syncService';
import type { AppData, Status } from '../types';
import { money, total } from '../utils/billing';
const label: Record<Status, [string, string]> = {
  open: ['Chưa chốt số', 'bg-slate-200 text-slate-700'],
  waiting: ['Chờ thanh toán', 'bg-amber-200 text-amber-900'],
  paid: ['Đã thu tiền', 'bg-emerald-200 text-emerald-900'],
};
const pad = (n: number) => String(n).padStart(2, '0');
interface Props { apply: (d: AppData) => void; data: AppData; month: string; setMonth: (m: string) => void; onOpen: (id: string) => void; }
export default function Home({ apply, data, month, setMonth, onOpen }: Props) {
  const user = useUser();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const quickSync = async () => { setBusy(true); setMessage(await sync('auto', data, apply)); setBusy(false); };
  const now = new Date();
  const current = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
  const [y, m] = month.split('-').map(Number);
  const shift = (step: number) => { const d = new Date(y, m - 1 + step, 1); setMonth(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`); };
  const bills = data.bills[month] ?? {};
  const list = data.rooms.map((r) => ({ room: r, bill: bills[r.id] }));
  const sum = (s: Status) => list.reduce((t, x) => (x.bill?.status === s ? t + total(x.bill) : t), 0);
  const done = list.filter((x) => x.bill).length;
  // Nhắc từ 4 ngày trước đến 4 ngày sau ngày chốt
  const due = [-1, 0, 1].map((o) => new Date(now.getFullYear(), now.getMonth() + o, data.settings.closingDay))
    .find((d) => Math.abs(now.getTime() - d.getTime()) < 5 * 86400000);
  const dueKey = due ? `${due.getFullYear()}-${pad(due.getMonth() + 1)}` : '';
  const missing = data.rooms.filter((r) => !data.bills[dueKey]?.[r.id]).length;
  const round = 'flex h-12 w-12 items-center justify-center rounded-full bg-white/20 active:bg-white/40 disabled:opacity-40';
  const icon = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  return (
    <main className="mx-auto max-w-md pb-10">
      <header className="rounded-b-[2rem] bg-gradient-to-br from-indigo-700 to-fuchsia-600 px-4 pb-5 pt-[calc(env(safe-area-inset-top)+1rem)] text-white shadow-lg">
        <div className="flex items-center gap-2">
          <h1 className="flex-1 text-2xl font-bold">Nhà trọ của tôi</h1>
          <button onClick={quickSync} disabled={!user || busy} aria-label="Đồng bộ nhanh" className={round}>
            <svg {...icon} className={busy ? 'animate-spin' : ''}><path d="M20 11a8 8 0 0 0-14-5L4 8m0-5v5h5M4 13a8 8 0 0 0 14 5l2-2m0 5v-5h-5" /></svg>
          </button>
          <button onClick={() => onOpen('settings')} aria-label="Cài đặt" className={round}>
            <svg {...icon}><path d="M4 6h10m4 0h2M4 12h2m4 0h10M4 18h12m4 0h0" /><circle cx="16" cy="6" r="2" /><circle cx="8" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></svg>
          </button>
        </div>
        <div className="mt-4 flex h-12 items-center rounded-full bg-white/20">
          <button onClick={() => shift(-1)} aria-label="Tháng trước" className="h-full w-16 text-3xl">‹</button>
          <button onClick={() => setMonth(current)} className="h-full flex-1 text-lg font-bold">Tháng {m}/{y}</button>
          <button onClick={() => shift(1)} aria-label="Tháng sau" className="h-full w-16 text-3xl">›</button>
        </div>
        <p className="mt-4 text-sm">Đã chốt {done}/{data.rooms.length} phòng</p>
        {user && <p className="text-sm">Đồng bộ lúc: {lastSync()}</p>}
        <div className="mt-2 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white p-3 text-emerald-700"><p className="text-sm">Đã thu</p><p className="text-xl font-bold">{money(sum('paid'))}</p></div>
          <div className="rounded-2xl bg-white p-3 text-orange-600"><p className="text-sm">Chưa thu</p><p className="text-xl font-bold">{money(sum('waiting'))}</p></div>
        </div>
      </header>
      <div className="px-4">
        {message && <p role="status" className="mt-3 rounded-xl bg-indigo-100 p-3">{message}</p>}
        {due && missing > 0 && (
          <button onClick={() => setMonth(dueKey)} className="mt-3 w-full rounded-xl bg-amber-100 p-4 text-left">
            Còn {missing} phòng chưa chốt số tháng {due.getMonth() + 1}. Bấm để xem.
          </button>
        )}
        <button onClick={() => onOpen('sheet')} className="mt-4 h-14 w-full rounded-2xl bg-gradient-to-r from-amber-300 to-orange-300 font-bold shadow">Chụp tờ ghi số cả {data.rooms.length} phòng</button>
        <button onClick={() => onOpen('stats')} className="mt-3 h-14 w-full rounded-2xl bg-white font-bold text-indigo-700 shadow-sm">Thống kê điện nước, lãi lỗ</button>
        <ul className="mt-4 space-y-3">
          {list.map(({ room, bill }, i) => {
            const [text, color] = label[bill?.status ?? 'open'];
            return (
              <li key={room.id}>
                <button onClick={() => onOpen(room.id)} className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-sm active:bg-indigo-50">
                  <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xl font-bold ${color}`}>{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-bold">{room.name}</span>
                    <span className="block text-sm text-slate-600">{room.tenant || 'Chưa có tên khách'}</span>
                    <span className="block text-sm text-slate-600">{bill?.people ?? room.people} người{room.skipElectricity ? ', tự trả điện' : ''}</span>
                  </span>
                  <span className="text-right">
                    <span className={`inline-block rounded-full px-2 py-1 text-xs font-bold ${color}`}>{text}</span>
                    <span className="mt-1 block font-bold">{money(bill ? total(bill) : room.rent)}</span>
                    {!bill && <span className="block text-xs text-slate-500">giá phòng</span>}
                  </span>
                  <span aria-hidden className="text-2xl text-indigo-300">›</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
