import type { Room, Settings } from '../types';
// [giá thuê, số người, điện ban đầu, nước ban đầu]
const real: [number, number, number | undefined, number][] = [
  [2200000, 1, 20720, 485],
  [2200000, 2, 13866, 384],
  [2300000, 2, 14143, 549],
  [2200000, 2, 17971, 475],
  [2200000, 2, 11397, 801],
  [1800000, 1, 12759, 257],
  [5000000, 1, undefined, 2041],
];
export const defaultRooms: Room[] = real.map(([rent, people, initialElectric, initialWater], i) => ({
  id: `P${i + 1}`, name: `Phòng ${i + 1}`, tenant: '', phone: '', rent, people,
  initialElectric, initialWater, skipElectricity: i === 6,
}));
export const defaultSettings: Settings = {
  prices: { electric: 4000, water: 35000, cleaning: 20000 },
  geminiModel: 'gemini-flash-latest',
  bankQr: '',
  closingDay: 1,
  bank: { bank: 'VietinBank', branch: 'CN TP Hà Nội - Hội Sở', owner: 'VU THI BACH TUYET', account: '101884211704' },
};
