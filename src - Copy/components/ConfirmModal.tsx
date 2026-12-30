import { useState } from 'react';
import type { MeterResult } from '../services/geminiService';
interface Props { image: string; result: MeterResult; old: number | null; onOk: (v: string) => void; onClose: () => void; }
export default function ConfirmModal({ image, result, old, onOk, onClose }: Props) {
  const [editing, setEditing] = useState(result.reading === null);
  const [value, setValue] = useState(String(result.reading ?? ''));
  const n = Number(value.replace(',', '.'));
  const valid = value.trim() !== '' && Number.isFinite(n) && n >= 0;
  return (
    <div className="fixed inset-0 z-10 overflow-y-auto bg-black/70 p-4">
      <div className="mx-auto max-w-md rounded-2xl bg-white p-4">
        <img src={image} alt="Ảnh đồng hồ vừa chụp" className="max-h-[40vh] w-full object-contain" />
        {result.clarity !== 'clear' && <p className="mt-3 rounded-lg bg-amber-100 p-3">Ảnh chưa rõ, hãy đối chiếu thật kỹ.</p>}
        {editing ? (
          <input autoFocus inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)}
            aria-label="Chỉ số đúng" className="mt-3 h-16 w-full rounded-xl border-2 border-[#4338ca] text-center !text-4xl font-bold" />
        ) : (
          <>
            <p className="mt-3 text-center text-5xl font-bold">{value}</p>
            <p className="mt-2 text-center">AI đọc được chỉ số: {value} — Số liệu này có chuẩn không?</p>
          </>
        )}
        {valid && old !== null && n < old && <p role="alert" className="mt-3 rounded-lg bg-red-100 p-3 text-red-800">Cảnh báo: số mới ({n}) nhỏ hơn số cũ ({old}).</p>}
        <button disabled={!valid} onClick={() => onOk(value)} className="mt-4 h-14 w-full rounded-xl bg-[#4338ca] font-bold text-white disabled:opacity-40">Chuẩn, điền số & tính tiền</button>
        {!editing && <button onClick={() => setEditing(true)} className="mt-2 h-14 w-full rounded-xl border-2 border-[#4338ca] font-bold">Sửa lại số</button>}
        <button onClick={onClose} className="mt-2 h-12 w-full text-slate-600">Hủy</button>
      </div>
    </div>
  );
}
