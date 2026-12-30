import type { Dispatch, SetStateAction } from 'react';
import { money } from '../utils/billing';
import type { AppData } from '../types';
interface Props { data: AppData; setData: Dispatch<SetStateAction<AppData>>; onBack: () => void; }
const kinds = [['electric', 'Điện', 'số'], ['water', 'Nước', 'm³']] as const;

export default function StatsScreen({ data, setData, onBack }: Props) {
  const months = Object.keys(data.bills).filter((m) => Object.keys(data.bills[m]).length).sort().reverse();
  const stat = (month: string, k: 'electric' | 'water') => {
    let used = 0, collected = 0;
    for (const b of Object.values(data.bills[month])) {
      if (k === 'electric' && b.skipElectricity) continue;
      const u = k === 'electric' ? b.electricNew - b.electricOld : b.waterNew - b.waterOld;
      used += u; collected += u * b.prices[k];
    }
    return { used, collected, paid: data.utility?.[month]?.[k] };
  };
  const setPaid = (month: string, k: 'electric' | 'water', v: string) => setData((d) => ({
    ...d, updatedAt: Date.now(),
    utility: { ...d.utility, [month]: { ...d.utility?.[month], [k]: v ? Number(v) : undefined } },
  }));
  const result = (n: number) => <b className={n < 0 ? 'text-red-700' : 'text-emerald-700'}>{n < 0 ? 'Lỗ' : 'Lãi'} {money(Math.abs(n))}</b>;

  return (
    <main className="mx-auto max-w-md px-4 pb-10 pt-[calc(env(safe-area-inset-top)+1rem)]">
      <button onClick={onBack} className="h-12 pr-6 text-lg">‹ Quay lại</button>
      <h1 className="text-2xl font-bold">Thống kê điện nước</h1>
      {!months.length && <p className="mt-4">Chưa có hóa đơn nào.</p>}
      {months.length > 0 && kinds.map(([k, title, unit]) => {
        const all = months.map((m) => stat(m, k));
        const entered = all.filter((s) => s.paid !== undefined);
        return (
          <section key={k} className="mt-3 rounded-2xl bg-indigo-100 p-4">
            <h2 className="font-bold">{title}: tất cả các tháng</h2>
            <p>{Number(all.reduce((t, s) => t + s.used, 0).toFixed(2))} {unit}, tính cho khách {money(all.reduce((t, s) => t + s.collected, 0))}</p>
            {entered.length > 0 && <p>{entered.length} tháng đã nhập hóa đơn: {result(entered.reduce((t, s) => t + s.collected - s.paid!, 0))}</p>}
          </section>
        );
      })}
      {months.map((m) => (
        <section key={m} className="mt-4 rounded-2xl bg-white p-4">
          <h2 className="text-lg font-bold">Tháng {m.slice(5)}/{m.slice(0, 4)} ({Object.keys(data.bills[m]).length}/{data.rooms.length} phòng)</h2>
          {kinds.map(([k, title, unit]) => {
            const s = stat(m, k);
            return (
              <div key={k} className="mt-3 border-t border-slate-200 pt-3">
                <p>{title}: {Number(s.used.toFixed(2))} {unit}, tính cho khách <b>{money(s.collected)}</b></p>
                <label className="mt-2 block text-sm">Hóa đơn tổng {title.toLowerCase()} (đồng)
                  <input inputMode="numeric" className="h-12 w-full rounded-lg border border-slate-300 px-3" value={s.paid ?? ''}
                    onChange={(e) => setPaid(m, k, e.target.value.replace(/\D/g, ''))} />
                </label>
                {s.paid !== undefined && <p className="mt-1">{result(s.collected - s.paid)}</p>}
              </div>
            );
          })}
        </section>
      ))}
    </main>
  );
}
