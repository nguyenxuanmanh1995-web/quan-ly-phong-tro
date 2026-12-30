import type { Bill, Bills, Room } from '../types';
export const money = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} đ`;
export const total = (b: Bill) =>
  Math.round(b.rent + (b.skipElectricity ? 0 : (b.electricNew - b.electricOld) * b.prices.electric) +
    (b.waterNew - b.waterOld) * b.prices.water + b.people * b.prices.cleaning + b.extra);
/** Chỉ số cũ = chỉ số mới gần nhất trước đó, chưa có thì lấy số ban đầu của phòng */
export function previousReadings(bills: Bills, month: string, room: Room) {
  // Sau khi thay đồng hồ, bỏ qua hóa đơn của đồng hồ cũ
  const past = (from = '') => Object.keys(bills)
    .filter((m) => m < month && (month < from || m >= from) && bills[m][room.id])
    .sort().reverse().map((m) => bills[m][room.id]);
  return {
    electricOld: past(room.electricFrom).find((b) => !b.skipElectricity)?.electricNew ?? room.initialElectric,
    waterOld: past(room.waterFrom)[0]?.waterNew ?? room.initialWater,
  };
}
