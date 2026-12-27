import { useEffect, useState } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, setDoc } from 'firebase/firestore';
import { normalize } from '../hooks/useStorage';
import type { AppData } from '../types';

const env = import.meta.env;
const config = { apiKey: env.VITE_FIREBASE_API_KEY, authDomain: env.VITE_FIREBASE_AUTH_DOMAIN, projectId: env.VITE_FIREBASE_PROJECT_ID, appId: env.VITE_FIREBASE_APP_ID };
export const configured = Object.values(config).every(Boolean);
const app = configured ? initializeApp(config) : null;
const auth = app && getAuth(app);
const db = app && getFirestore(app);

export function useUser() {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => (auth ? onAuthStateChanged(auth, setUser) : undefined), []);
  return user;
}
export const login = async (email: string, password: string) => { await signInWithEmailAndPassword(auth!, email, password); };
export const logout = () => signOut(auth!);
export const lastSync = () => localStorage.getItem('sync-time') ?? 'chưa đồng bộ';

export async function sync(mode: 'push' | 'pull' | 'auto', data: AppData, apply: (d: AppData) => void): Promise<string> {
  const uid = auth?.currentUser?.uid;
  if (!uid) return 'Hãy đăng nhập trong Cài đặt trước.';
  try {
    const ref = doc(db!, 'users', uid, 'app', 'data');
    const snap = await getDocFromServer(ref);
    const cloud = snap.exists() ? (snap.data() as { json: string; updatedAt: number }) : null;
    const base = Number(localStorage.getItem(`sync-base-${uid}`) ?? 0);
    const localChanged = data.updatedAt !== base;
    const cloudChanged = !!cloud && cloud.updatedAt !== base;
    const same = cloud?.updatedAt === data.updatedAt;
    const done = (at: number, text: string) => {
      localStorage.setItem(`sync-base-${uid}`, String(at));
      localStorage.setItem('sync-time', new Date().toLocaleString('vi-VN'));
      return text;
    };
    let act = mode;
    if (act === 'auto') {
      if (!cloud) act = 'push';
      else if (same) return done(data.updatedAt, 'Dữ liệu đã khớp với mây.');
      else if (!localChanged) act = 'pull';
      else if (!cloudChanged) act = 'push';
      else return 'Máy này và mây đều có thay đổi. Vào Cài đặt để chọn tải lên hoặc tải về.';
    }
    if (act === 'push') {
      if (cloudChanged && !same && !confirm('Trên mây có thay đổi từ máy khác. Ghi đè bằng dữ liệu máy này?')) return 'Đã hủy.';
      const json = JSON.stringify(data);
      if (new Blob([json]).size > 900000) return 'Dữ liệu quá lớn. Hãy thay ảnh QR nhỏ hơn.';
      await setDoc(ref, { json, updatedAt: data.updatedAt });
      return done(data.updatedAt, 'Đã đồng bộ lên mây.');
    }
    if (!cloud) return 'Trên mây chưa có dữ liệu.';
    if (localChanged && !same && !confirm('Máy này có thay đổi chưa đưa lên mây. Ghi đè bằng dữ liệu trên mây?')) return 'Đã hủy.';
    apply(normalize(JSON.parse(cloud.json)));
    return done(cloud.updatedAt, 'Đã tải dữ liệu từ mây.');
  } catch (e) {
    return `Không đồng bộ được. Kiểm tra mạng và cấu hình. (${(e as { code?: string }).code ?? 'lỗi'})`;
  }
}
