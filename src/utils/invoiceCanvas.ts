import qrcode from 'qrcode-generator';
import { canMakeQR, vietQR } from './vietqr';
import type { Bill, Room, Settings } from '../types';
import { money, total } from './billing';

export const period = (month: string) => `${month.slice(5)}/${month.slice(0, 4)}`;
export const transferNote = (room: Room, month: string) => `${room.id} T${Number(month.slice(5))} ${month.slice(0, 4)}`;
export const fileName = (room: Room, month: string) => `HoaDon_${room.id}_T${Number(month.slice(5))}_${month.slice(0, 4)}.png`;
export const summary = (room: Room, bill: Bill, month: string, bank: Settings['bank']) =>
  `${room.name}, tiền phòng tháng ${period(month)}: ${money(total(bill))}.\nChuyển khoản ${bank.bank} ${bank.account} - ${bank.owner}\nNội dung: ${transferNote(room, month)}`;

const loadImage = (src: string) => new Promise<HTMLImageElement>((ok, fail) => {
  const img = new Image();
  img.onload = () => ok(img);
  img.onerror = () => fail(new Error('Ảnh QR bị lỗi, hãy tải lại.'));
  img.src = src;
});

export async function drawInvoice(room: Room, bill: Bill, month: string, settings: Settings): Promise<Blob> {
  const { bank, bankQr: qr, closingDay } = settings;
  const W = 900, P = 50;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = 3000;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, canvas.height);
  g.textBaseline = 'top';
  let y = P;
  const box = (x: number, top: number, w: number, h: number, color: string | CanvasGradient) => {
    const r = 24;
    g.fillStyle = color; g.beginPath(); g.moveTo(x + r, top);
    g.arcTo(x + w, top, x + w, top + h, r); g.arcTo(x + w, top + h, x, top + h, r);
    g.arcTo(x, top + h, x, top, r); g.arcTo(x, top, x + w, top, r); g.fill();
  };
  const gradient = () => { const c = g.createLinearGradient(0, 0, W, 0); c.addColorStop(0, '#4338ca'); c.addColorStop(1, '#c026d3'); return c; };

  /** Viết chữ, tự xuống dòng khi quá rộng; trả về vị trí dòng kế tiếp */
  function text(s: string, x: number, top: number, size: number, o: { bold?: boolean; color?: string; align?: CanvasTextAlign; max?: number } = {}) {
    g.font = `${o.bold ? '700' : '400'} ${size}px -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;
    g.fillStyle = o.color ?? '#102a33'; g.textAlign = o.align ?? 'left';
    let line = '';
    for (const word of s.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (line && g.measureText(next).width > (o.max ?? W - 2 * P)) { g.fillText(line, x, top); top += size * 1.35; line = word; }
      else line = next;
    }
    g.fillText(line, x, top);
    return top + size * 1.35;
  }
  const center = (s: string, size: number, o: { bold?: boolean; color?: string } = {}) => { y = text(s, W / 2, y, size, { ...o, align: 'center' }); };
  function row(title: string, amount: number, detail?: string) {
    const [soft, dark] = ({ 'Tiền phòng': ['#eef2ff', '#4338ca'], 'Tiền điện': ['#fffbeb', '#b45309'], 'Tiền nước': ['#ecfeff', '#0e7490'], 'Phí vệ sinh': ['#ecfdf5', '#047857'] } as Record<string, string[]>)[title] ?? ['#fdf2f8', '#be185d'];
    // đo chiều cao trước, rồi vẽ nền và chữ đè lên
    const start = y;
    let end = text(title, P, y + 16, 34, { bold: true, max: 500 });
    if (detail) end = text(detail, P, end, 28, { max: 560 });
    box(30, start, W - 60, end - start + 12, soft);
    const top = start + 16;
    text(money(amount), W - P, top, 34, { bold: true, align: 'right' });
    y = text(title, P, top, 34, { bold: true, color: dark, max: 500 });
    if (detail) y = text(detail, P, y, 28, { color: '#4a6068', max: 560 });
    y += 28;
  }
  const n = (v: number) => v.toLocaleString('vi-VN');
  const usage = (a: number, b: number, price: number, unit: string) => `${a} → ${b} (${n(Number((b - a).toFixed(2)))} ${unit} × ${money(price)})`;

  box(20, 20, W - 40, room.tenant ? 270 : 230, gradient());
  center('HÓA ĐƠN TIỀN PHÒNG', 46, { bold: true, color: '#fff' });
  center(room.name, 56, { bold: true, color: '#fde68a' });
  if (room.tenant) center(`Khách: ${room.tenant}`, 30, { color: '#fff' });
  center(`Kỳ chốt ngày ${closingDay} tháng ${period(month)}`, 28, { color: '#fff' });
  y += 50;
  row('Tiền phòng', bill.rent);
  if (bill.skipElectricity) row('Tiền điện', 0, 'Khách tự thanh toán');
  else row('Tiền điện', (bill.electricNew - bill.electricOld) * bill.prices.electric, usage(bill.electricOld, bill.electricNew, bill.prices.electric, 'số'));
  row('Tiền nước', (bill.waterNew - bill.waterOld) * bill.prices.water, usage(bill.waterOld, bill.waterNew, bill.prices.water, 'm³'));
  row('Phí vệ sinh', bill.people * bill.prices.cleaning, `${bill.people} người × ${money(bill.prices.cleaning)}`);
  if (bill.extra || bill.note) row('Tiền phát sinh', bill.extra, bill.note || undefined);

  box(30, y, W - 60, 150, gradient());
  y += 24;
  center('TỔNG THANH TOÁN', 30, { color: '#fff' });
  center(money(total(bill)), 58, { bold: true, color: '#fde68a' });
  y += 50;

  if (canMakeQR(bank.bank, bank.account, total(bill))) {
    const code = qrcode(0, 'M');
    code.addData(vietQR(bank.account, total(bill), transferNote(room, month)));
    code.make();
    const count = code.getModuleCount();
    const cell = Math.floor(520 / (count + 8));
    const left = Math.floor((W - cell * count) / 2);
    y += cell * 4; // viền trắng quanh mã để dễ quét
    g.fillStyle = '#000';
    for (let r = 0; r < count; r++)
      for (let c = 0; c < count; c++)
        if (code.isDark(r, c)) g.fillRect(left + c * cell, y + r * cell, cell, cell);
    y += cell * (count + 4);
    center('Quét mã để chuyển đúng số tiền và nội dung', 26, { color: '#4a6068' });
  } else if (qr) {
    const img = await loadImage(qr);
    const k = Math.min(520 / img.width, 640 / img.height);
    g.drawImage(img, (W - img.width * k) / 2, y, img.width * k, img.height * k);
    y += img.height * k + 24;
  }
  center(bank.owner, 34, { bold: true });
  center(`${bank.account} | ${bank.bank}`, 40, { bold: true });
  center(bank.branch, 26, { color: '#4a6068' });
  center(`Nội dung: ${transferNote(room, month)}`, 34, { bold: true, color: '#4338ca' });

  const out = document.createElement('canvas');
  out.width = W; out.height = Math.ceil(y + P);
  out.getContext('2d')!.drawImage(canvas, 0, 0);
  return new Promise((ok, fail) => out.toBlob((b) => (b ? ok(b) : fail(new Error('Không tạo được ảnh.'))), 'image/png'));
}
