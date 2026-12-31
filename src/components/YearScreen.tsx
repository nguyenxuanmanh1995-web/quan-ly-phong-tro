import { useState } from 'react';
import { money, total } from '../utils/billing';
import type { AppData, Bill } from '../types';
const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const round = (n: number) => Number(n.toFixed(2));
const electricUse = (b: Bill) => (b.skipElectricity ? 0 : b.electricNew - b.electricOld);
const waterUse = (b: Bill) => b.waterNew - b.waterOld;
const sum = (list: Bill[], f: (b: Bill) => number) => round(list.reduce((t, b) => t + f(b), 0));
const card = 'mt-4 rounded-3xl bg-white p-4 shadow-md';

function Chart({ title, unit, values, color, format }: { title: string; unit: string; values: number[]; color: string; format: (n: number) => string }) {
  const max = Math.max(...values, 1);
  const last = values.reduce((at, v, i) => (v ? i : at), 0);
  const [picked, setPicked] = useState<number | null>(null);
  const at = picked ?? last;
  return (
    <section className={card}>
      <h2 className="font-bold">{title}</h2>
      <p className="text-2xl font-bold">{format(values[at])} <span className="text-sm font-normal text-slate-500">{unit} tháng {at + 1}</span></p>
      <div className="mt-2 flex h-32 items-end gap-1">
        {values.map((v, i) => (
          <button key={i} onClick={() => setPicked(i)} aria-label={`Tháng ${i + 1}: ${format(v)} ${unit}`} className="flex h-full flex-1 flex-col items-center justify-end">
            <span className={`w-full rounded-full bg-gradient-to-t ${color} ${i === at ? '' : 'opacity-40'}`} style={{ height: `${Math.max(v > 0 ? (v / max) * 85 : 0, 4)}%` }} />
            <span className={`mt-1 text-[11px] ${i === at ? 'font-bold' : 'text-slate-500'}`}>{i + 1}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export default function YearScreen({ data, onBack }: { data: AppData; onBack: () => void }) {
  const years = [...new Set(Object.keys(data.bills).filter((m) => Object.keys(data.bills[m]).length).map((m) => m.slice(0, 4)))].sort();
  const [year, setYear] = useState(years[years.length - 1] ?? String(new Date().getFullYear()));
  const i = years.indexOf(year);
  const byMonth = months.map((m) => Object.values(data.bills[`${year}-${m}`] ?? {}));
  const all = byMonth.flat();
  const sumTotal = sum(all, total);
  const paid = sum(all.filter((b) => b.status === 'paid'), total);
  const percent = sumTotal ? Math.round((paid / sumTotal) * 100) : 0;
  // Lãi lỗ chỉ tính các tháng đã nhập hóa đơn tổng
  let profit = 0, entered = 0;
  months.forEach((m, at) => (['electric', 'water'] as const).forEach((k) => {
    const cost = data.utility?.[`${year}-${m}`]?.[k];
    if (cost === undefined) return;
    entered++;
    profit += sum(byMonth[at], (b) => (k === 'electric' ? electricUse(b) : waterUse(b)) * b.prices[k]) - cost;
  }));

  return (
    <main className="mx-auto max-w-md px-4 pb-10 pt-[calc(env(safe-area-inset-top)+1rem)]">
      <button onClick={onBack} className="h-12 pr-6 text-lg">‹ Quay lại</button>
      <header className="rounded-3xl bg-gradient-to-br from-indigo-700 to-fuchsia-600 p-5 text-white shadow-lg">
        <div className="flex items-center justify-between">
          <button disabled={i <= 0} onClick={() => setYear(years[i - 1])} aria-label="Năm trước" className="h-12 w-12 rounded-full bg-white/20 text-2xl disabled:opacity-30">‹</button>
          <h1 className="text-xl font-bold">Năm {year}</h1>
          <button disabled={i < 0 || i >= years.length - 1} onClick={() => setYear(years[i + 1])} aria-label="Năm sau" className="h-12 w-12 rounded-full bg-white/20 text-2xl disabled:opacity-30">›</button>
        </div>
        <div className="mt-4 flex items-center gap-4">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full" style={{ background: `conic-gradient(#6ee7b7 ${percent}%, rgba(255,255,255,.25) 0)` }}>
            <div className="flex h-18 min-h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full bg-indigo-700 text-lg font-bold">{percent}%</div>
          </div>
          <div>
            <p className="text-2xl font-bold">{money(sumTotal)}</p>
            <p className="text-sm text-emerald-200">Đã thu {money(paid)}</p>
            <p className="text-sm text-amber-200">Chưa thu {money(sumTotal - paid)}</p>
          </div>
        </div>
      </header>
      {entered > 0 && <p className={`${card} text-lg font-bold ${profit < 0 ? 'text-red-700' : 'text-emerald-700'}`}>Điện nước {profit < 0 ? 'lỗ' : 'lãi'} {money(Math.abs(profit))}</p>}
      <Chart key={`m${year}`} title="Tiền hóa đơn" unit="triệu đồng," color="from-indigo-600 to-fuchsia-400" values={byMonth.map((l) => sum(l, total) / 1e6)} format={(n) => n.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} />
      <Chart key={`e${year}`} title={`Điện cả năm: ${sum(all, electricUse)} số`} unit="số," color="from-orange-500 to-amber-300" values={byMonth.map((l) => sum(l, electricUse))} format={String} />
      <Chart key={`w${year}`} title={`Nước cả năm: ${sum(all, waterUse)} m³`} unit="m³," color="from-sky-600 to-cyan-300" values={byMonth.map((l) => sum(l, waterUse))} format={String} />
      <h2 className="mt-6 text-lg font-bold">Chỉ số từng phòng</h2>
      {data.rooms.map((r) => (
        <details key={r.id} className={card}>
          <summary className="py-2 font-bold">{r.name}</summary>
          {months.map((m) => {
            const b = data.bills[`${year}-${m}`]?.[r.id];
            return b && (
              <div key={m} className="mt-2 rounded-2xl bg-slate-100 p-3 text-sm">
                <p className="flex justify-between font-bold"><span>Tháng {Number(m)}</span><span>{money(total(b))}</span></p>
                <p>Điện: {b.skipElectricity ? 'khách tự trả' : `${b.electricOld} → ${b.electricNew} (dùng ${round(electricUse(b))})`}</p>
                <p>Nước: {b.waterOld} → {b.waterNew} (dùng {round(waterUse(b))})</p>
              </div>
            );
          })}
        </details>
      ))}
    </main>
  );
}
