/** Chuỗi VietQR (chuẩn EMVCo của NAPAS) chuyển khoản tới tài khoản VietinBank */
const VIETINBANK_BIN = '970415';
const tlv = (id: string, value: string) => id + String(value.length).padStart(2, '0') + value;

export function crc16(s: string) {
  let crc = 0xffff;
  for (let i = 0; i < s.length; i++) {
    crc ^= s.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function vietQR(account: string, amount: number, note: string) {
  const receiver = tlv('00', 'A000000727') + tlv('01', tlv('00', VIETINBANK_BIN) + tlv('01', account)) + tlv('02', 'QRIBFTTA');
  const body = tlv('00', '01') + tlv('01', '12') + tlv('38', receiver) + tlv('53', '704') +
    tlv('54', String(Math.round(amount))) + tlv('58', 'VN') + tlv('62', tlv('08', note)) + '6304';
  return body + crc16(body);
}

/** Chỉ tự tạo mã khi là VietinBank, có số tài khoản và số tiền lớn hơn 0 */
export const canMakeQR = (bank: string, account: string, amount: number) =>
  /vietin/i.test(bank) && /^\d{6,19}$/.test(account) && amount > 0;
