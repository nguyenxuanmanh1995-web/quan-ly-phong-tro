import { useEffect, useState } from 'react';
import { defaultRooms, defaultSettings } from '../data/defaultRooms';
import type { AppData } from '../types';
const KEY = 'nha-tro-data-v2';
const initial: AppData = { rooms: defaultRooms, settings: defaultSettings, bills: {}, updatedAt: 0 };
/** Bổ sung mục mới còn thiếu trong dữ liệu cũ */
export const normalize = (d: any): AppData => ({
  ...initial, ...d,
  settings: { ...defaultSettings, ...d.settings, bank: { ...defaultSettings.bank, ...d.settings?.bank } },
});
export function useStorage() {
  const [data, setData] = useState<AppData>(() => {
    const raw = localStorage.getItem(KEY);
    if (!raw) return initial;
    try { return normalize(JSON.parse(raw)); }
    catch { localStorage.setItem(`${KEY}-loi`, raw); return initial; }
  });
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); }
    catch { alert('Không lưu được dữ liệu. Bộ nhớ trình duyệt có thể đã đầy.'); }
  }, [data]);
  return [data, setData] as const;
}
