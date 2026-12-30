export interface Room { id: string; name: string; tenant: string; phone: string; rent: number; people: number;
  skipElectricity?: boolean; initialElectric?: number; initialWater?: number; electricFrom?: string; waterFrom?: string; }
export interface Prices { electric: number; water: number; cleaning: number; }
export interface Settings { prices: Prices; geminiModel: string; bankQr: string; closingDay: number;
  bank: { bank: string; branch: string; owner: string; account: string }; }
export type Status = 'open' | 'waiting' | 'paid';
export interface Bill {
  electricOld: number; electricNew: number; waterOld: number; waterNew: number;
  extra: number; note: string; skipElectricity?: boolean;
  // Lưu giá tại lúc chốt để sửa Cài đặt không làm đổi hóa đơn cũ
  rent: number; people: number; prices: Prices;
  status: Exclude<Status, 'open'>; updatedAt: number;
}
/** bills['2026-12']['P101'] */
export type Bills = Record<string, Record<string, Bill>>;
export interface AppData { rooms: Room[]; settings: Settings; bills: Bills; updatedAt: number;
  utility?: Record<string, { electric?: number; water?: number }>; }
