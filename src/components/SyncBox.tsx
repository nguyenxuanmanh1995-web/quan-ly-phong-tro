import { useState } from 'react';
import { configured, lastSync, login, logout, sync, useUser } from '../services/syncService';
import type { AppData } from '../types';
const field = 'mt-2 h-12 w-full rounded-lg border border-slate-300 px-3';
const button = 'mt-2 h-14 w-full rounded-xl bg-indigo-700 font-bold text-white disabled:opacity-40';

export default function SyncBox({ data, apply }: { data: AppData; apply: (d: AppData) => void }) {
  const user = useUser();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function run(job: () => Promise<string>) {
    setBusy(true); setMessage(await job()); setBusy(false);
  }
  return (
    <section className="mt-4 rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="text-lg font-bold text-indigo-800">Đồng bộ đám mây (Firebase)</h2>
      {!configured ? <p className="mt-2">Chưa cấu hình Firebase. App vẫn dùng bình thường trên máy này (xem README).</p> : !user ? (
        <>
          <input type="email" placeholder="Email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} />
          <input type="password" placeholder="Mật khẩu" className={field} value={password} onChange={(e) => setPassword(e.target.value)} />
          <button disabled={busy} className={button} onClick={() => run(async () => {
            try { await login(email.trim(), password); return 'Đã đăng nhập.'; } catch { return 'Sai email, mật khẩu hoặc mất mạng.'; }
          })}>Đăng nhập</button>
        </>
      ) : (
        <>
          <p className="mt-2">Đang đăng nhập: {user.email}</p>
          <p className="text-sm text-slate-600">Đồng bộ gần nhất: {lastSync()}</p>
          <button disabled={busy} className={button} onClick={() => run(() => sync('push', data, apply))}>Đồng bộ lên mây</button>
          <button disabled={busy} className={button} onClick={() => run(() => sync('pull', data, apply))}>Tải dữ liệu từ mây</button>
          <button className="h-12 w-full underline" onClick={() => logout()}>Đăng xuất</button>
        </>
      )}
      {message && <p role="status" className="mt-2 rounded-xl bg-amber-100 p-3">{message}</p>}
    </section>
  );
}
