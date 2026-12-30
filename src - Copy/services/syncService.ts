import { useEffect, useRef, useState } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, onSnapshot, runTransaction, setDoc } from 'firebase/firestore';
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

/**
 * Tự động đồng bộ 2 chiều. Chống lặp: khi nhận dữ liệu từ mây, ghi mốc sync-base = updatedAt
 * của nó, nên bước đẩy lên thấy "không có gì mới". Chỉ thao tác của người dùng mới đổi updatedAt.
 */
export function useAutoSync(data: AppData, apply: (d: AppData) => void) {
  const user = useUser();
  const [status, setStatus] = useState('');
  const [, setSyncedAt] = useState(0); // để Trang chủ cập nhật giờ đồng bộ
  const latest = useRef(data);
  latest.current = data;
  const sent = useRef(new Set<number>()); // các mốc do chính máy này đẩy lên
  const timer = useRef<number>();
  const uid = user?.uid;

  const baseKey = `sync-base-${uid}`;
  const getBase = () => Number(localStorage.getItem(baseKey) ?? 0);
  const mark = (at: number) => {
    localStorage.setItem(baseKey, String(at));
    localStorage.setItem('sync-time', new Date().toLocaleString('vi-VN'));
    setStatus('');
    setSyncedAt(Date.now());
  };
  const conflict = 'Máy này và mây đều có thay đổi. Vào Cài đặt chọn "Đồng bộ lên mây" (giữ máy này) hoặc "Tải dữ liệu từ mây".';

  async function push() {
    const local = latest.current;
    if (!uid) return;
    const startBase = getBase();
    if (local.updatedAt === startBase) return setStatus('');
    const json = JSON.stringify(local);
    if (new Blob([json]).size > 900000) return setStatus('Dữ liệu quá lớn. Hãy thay ảnh QR nhỏ hơn.');
    sent.current.add(local.updatedAt);
    try {
      // Transaction: chỉ ghi khi mây chưa bị máy khác đổi; mất mạng thì báo lỗi, không xếp hàng ghi đè
      const ok = await runTransaction(db!, async (t) => {
        const ref = doc(db!, 'users', uid, 'app', 'data');
        const cloud = (await t.get(ref)).data();
        if (cloud && cloud.updatedAt !== getBase() && !sent.current.has(cloud.updatedAt)) return false;
        t.set(ref, { json, updatedAt: local.updatedAt });
        return true;
      });
      if (!ok) setStatus(conflict);
      else if (getBase() === startBase) mark(local.updatedAt);
    } catch {
      setStatus('Chưa đẩy được lên mây. App sẽ thử lại khi có mạng.');
    }
  }
  const pushRef = useRef(push);
  pushRef.current = push;
  const schedule = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => pushRef.current(), 1000);
  };

  useEffect(() => {
    if (uid) schedule();
    return () => window.clearTimeout(timer.current);
  }, [uid, data.updatedAt]);

  useEffect(() => {
    if (!uid) return;
    const ref = doc(db!, 'users', uid, 'app', 'data');
    const receive = (cloud?: { json: string; updatedAt: number }) => {
      if (!cloud) return schedule();
      const local = latest.current;
      if (cloud.updatedAt === local.updatedAt) return mark(cloud.updatedAt);
      if (cloud.updatedAt === getBase()) return schedule(); // máy này có thay đổi chưa đẩy
      if (sent.current.has(cloud.updatedAt)) { mark(cloud.updatedAt); return schedule(); }
      if (local.updatedAt !== getBase()) return setStatus(conflict);
      const next = normalize(JSON.parse(cloud.json));
      mark(cloud.updatedAt);
      latest.current = next;
      apply(next);
    };
    const stop = onSnapshot(ref, { includeMetadataChanges: true }, (snap) => {
      if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites) receive(snap.data() as any);
    }, () => setStatus('Mất kết nối đồng bộ. Kiểm tra quyền (Rules) rồi mở lại app.'));
    // Dự phòng khi điện thoại ngủ: kiểm tra mỗi phút và mỗi lần mở lại app
    const check = () => {
      if (document.visibilityState === 'visible') getDocFromServer(ref).then((s) => receive(s.data() as any)).catch(() => {});
    };
    const every = window.setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    const online = () => schedule();
    window.addEventListener('online', online);
    return () => { stop(); window.clearInterval(every); document.removeEventListener('visibilitychange', check); window.removeEventListener('online', online); };
  }, [uid]);

  return user ? status : '';
}
