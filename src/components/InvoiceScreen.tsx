import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { compressImage } from '../services/geminiService';
import { drawInvoice, fileName, summary } from '../utils/invoiceCanvas';
import type { AppData, Bill } from '../types';
interface Props { data: AppData; setData: Dispatch<SetStateAction<AppData>>; roomId: string; month: string; onBack: () => void; onEdit: () => void; }
const big = 'mt-2 flex h-14 w-full items-center justify-center rounded-xl font-bold disabled:opacity-40';

export default function InvoiceScreen({ data, setData, roomId, month, onBack, onEdit }: Props) {
  const room = data.rooms.find((r) => r.id === roomId)!;
  const bill = data.bills[month][roomId];
  const qr = data.settings.bankQr;
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  const [message, setMessage] = useState('');

  // Vẽ sẵn ảnh, để bấm chia sẻ là mở ngay (iPhone yêu cầu vậy)
  useEffect(() => {
    let dead = false, made = '';
    setFile(null);
    drawInvoice(room, bill, month, data.settings).then((blob) => {
      if (dead) return;
      made = URL.createObjectURL(blob);
      setUrl(made);
      setFile(new File([blob], fileName(room, month), { type: 'image/png' }));
    }).catch((e: Error) => setMessage(e.message));
    return () => { dead = true; if (made) URL.revokeObjectURL(made); };
  }, [room, bill, month, data.settings]);

  function download() {
    const a = document.createElement('a');
    a.href = url; a.download = fileName(room, month);
    document.body.appendChild(a); a.click(); a.remove();
  }
  async function share() {
    if (!file) return;
    if (!navigator.canShare?.({ files: [file] })) {
      download();
      return setMessage('Trình duyệt này không chia sẻ được ảnh, app đã tải ảnh về. Hãy mở Zalo và gửi ảnh đó.');
    }
    try { await navigator.share({ files: [file] }); }
    catch (e) { if ((e as Error).name !== 'AbortError') setMessage('Chưa chia sẻ được. Hãy dùng nút Tải ảnh về máy.'); }
  }
  async function copy() {
    const content = summary(room, bill, month, data.settings.bank);
    try { await navigator.clipboard.writeText(content); }
    catch {
      const area = document.createElement('textarea');
      area.value = content; document.body.appendChild(area); area.select();
      const ok = document.execCommand('copy');
      area.remove();
      if (!ok) return setMessage(content);
    }
    setMessage('Đã chép tin nhắn.');
  }
  async function uploadQr(f?: File) {
    if (!f) return;
    try {
      const bankQr = await compressImage(f, 1200);
      setData((d) => ({ ...d, updatedAt: Date.now(), settings: { ...d.settings, bankQr } }));
    } catch (e) { setMessage((e as Error).message); }
  }
  function setStatus(status: Bill['status']) {
    const now = Date.now();
    setData((d) => ({ ...d, updatedAt: now, bills: { ...d.bills, [month]: { ...d.bills[month], [roomId]: { ...bill, status, updatedAt: now } } } }));
  }

  return (
    <main className="mx-auto max-w-md px-4 pb-10 pt-[calc(env(safe-area-inset-top)+1rem)]">
      <button onClick={onBack} className="h-12 pr-6 text-lg">‹ Trang chủ</button>
      {file ? <img src={url} alt={`Hóa đơn ${room.name}`} className="w-full rounded-xl shadow" /> : <p className="py-10 text-center">Đang vẽ hóa đơn…</p>}
      {message && <p role="status" className="mt-3 whitespace-pre-line rounded-xl bg-amber-100 p-3">{message}</p>}
      <button disabled={!file} onClick={share} className={`${big} bg-[#0068ff] text-white`}>Chia sẻ qua Zalo</button>
      <button disabled={!file} onClick={download} className={`${big} bg-white`}>Tải ảnh về máy</button>
      <button onClick={copy} className={`${big} bg-white`}>Copy tin nhắn tóm tắt</button>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button onClick={() => setStatus('waiting')} aria-pressed={bill.status === 'waiting'} className={`${big} ${bill.status === 'waiting' ? 'bg-amber-300' : 'bg-white'}`}>Chờ thanh toán</button>
        <button onClick={() => setStatus('paid')} aria-pressed={bill.status === 'paid'} className={`${big} ${bill.status === 'paid' ? 'bg-emerald-300' : 'bg-white'}`}>Đã thu tiền</button>
      </div>
      <label className={`${big} border-2 border-dashed border-slate-400`}>
        {qr ? 'Đổi ảnh mã QR' : 'Tải ảnh mã QR ngân hàng lên'}
        <input type="file" accept="image/*" className="hidden" onChange={(e) => { uploadQr(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      <button onClick={onEdit} className={`${big} text-slate-600`}>Sửa chỉ số</button>
    </main>
  );
}
