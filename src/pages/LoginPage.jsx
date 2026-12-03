import { useState } from 'react';
import { LayoutGrid, Lock, ShieldAlert, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function LoginPage() {
  const { needsSetup, connectionError, refreshAuth, login, setupAdmin } = useAuth();
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (needsSetup) {
        await setupAdmin({ username: "xangabe", displayName, password });
      } else {
        await login(username, password);
      }
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <div className="mks-login min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-7 shadow-2xl backdrop-blur-md">
        <div className="flex items-center gap-3 mb-6">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500 text-white shadow-lg shadow-sky-500/25">
            <img className="mks-brand" src="/mks-logo.png" alt="MKS"/>
          </span>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">MKS Workspace</h1>
            <p className="text-xs text-slate-400">Workspace Kanban Internal Tim MKS</p>
          </div>
        </div>

        {connectionError ? (
          <div className="mb-5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-200 space-y-3">
            <p className="font-semibold text-rose-100">Server API belum terhubung</p>
            <p className="text-rose-200/85">
              {connectionError}. Pastikan menjalankan aplikasi dengan{' '}
              <code className="rounded bg-black/30 px-1.5 py-0.5">npm run dev</code> (bukan Vite saja).
            </p>
            <button
              type="button"
              onClick={refreshAuth}
              className="rounded-lg bg-rose-500/25 border border-rose-400/40 px-3 py-1.5 font-semibold text-white hover:bg-rose-500/35 cursor-pointer"
            >
              Coba Hubungkan Ulang
            </button>
          </div>
        ) : needsSetup ? (
          <div className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200 flex gap-2.5">
            <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-amber-100">Setup Akun Admin Pertama</p>
              <p className="mt-0.5 text-amber-200/80">
                Database belum memiliki pengguna. Buat akun Admin utama untuk mulai mengelola board dan anggota tim MKS.
              </p>
            </div>
          </div>
        ) : (
          <h2 className="text-base font-semibold text-slate-100 mb-4">
            Masuk ke akun tim MKS Anda
          </h2>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
              Username
            </label>
            <div className="relative">
              <User className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                autoFocus
                required
                autoComplete="username"
                readOnly={needsSetup} value={needsSetup ? "xangabe" : username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="contoh: kamal"
                className="w-full rounded-xl border border-slate-700 bg-slate-800 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder-slate-400 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          {needsSetup && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                Nama Tampilan
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="contoh: Kamal Abrar"
                className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 focus:border-sky-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="password"
                required
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={needsSetup ? 'Minimal 8 karakter' : 'Masukkan password'}
                className="w-full rounded-xl border border-slate-700 bg-slate-800 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder-slate-400 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-rose-500/30 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-white shadow-lg shadow-sky-500/20 hover:bg-sky-400 disabled:opacity-50 transition cursor-pointer"
          >
            {submitting
              ? 'Memproses...'
              : needsSetup
                ? 'Buat Admin & Masuk'
                : 'Masuk'}
          </button>
        </form>
      </div>
    </div>
  );
}
