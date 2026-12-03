import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Shield, UserCheck, UserPlus, UserX } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Navbar } from '../components/Navbar.jsx';
import { Avatar } from '../components/Avatar.jsx';

export function AdminUsersPage({ onNavigate }) {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('member');
  const [creating, setCreating] = useState(false);

  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.users.list(true);
      setUsers(data.users || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function handleCreateUser(e) {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      const data = await api.users.create({ username, displayName, password, role });
      setUsers((prev) => [...prev, data.user].sort((a, b) => a.displayName.localeCompare(b.displayName)));
      setUsername('');
      setDisplayName('');
      setPassword('');
      setRole('member');
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleActive(target) {
    setError('');
    try {
      const data = await api.users.update(target.id, { isActive: !target.isActive });
      setUsers((prev) => prev.map((u) => (u.id === target.id ? data.user : u)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleToggleRole(target) {
    setError('');
    const nextRole = target.role === 'admin' ? 'member' : 'admin';
    try {
      const data = await api.users.update(target.id, { role: nextRole });
      setUsers((prev) => prev.map((u) => (u.id === target.id ? data.user : u)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    if (!resetTarget) return;
    setError('');
    try {
      await api.users.update(resetTarget.id, { password: newPassword });
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      setError(err.message);
    }
  }

  if (currentUser?.username !== 'xangabe' || currentUser?.role !== 'admin') {
    return (
      <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
        <Navbar onNavigate={onNavigate} currentPath="/admin/users" />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center max-w-sm">
            <p className="text-sm text-slate-300 mb-4">Halaman ini khusus untuk Admin MKS.</p>
            <button
              type="button"
              onClick={() => onNavigate('/boards')}
              className="rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
            >
              Kembali ke Boards
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <Navbar onNavigate={onNavigate} currentPath="/admin/users" />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 sm:px-6 py-8 space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-white">Kelola Anggota Tim MKS</h1>
          <p className="text-sm text-slate-400 mt-1">
            Tambahkan akun anggota baru, atur peran Admin/Member, atau nonaktifkan akses.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/15 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        )}

        {/* Create User Form */}
        <form
          onSubmit={handleCreateUser}
          className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4"
        >
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <UserPlus className="h-4 w-4 text-sky-400" />
            Tambah Anggota Baru
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username (mis: budi)"
              className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-400 focus:border-sky-500 focus:outline-none"
            />
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Nama Tampilan (mis: Budi Santoso)"
              className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-400 focus:border-sky-500 focus:outline-none"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 8 karakter)"
              className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-400 focus:border-sky-500 focus:outline-none"
            />
            <div className="flex gap-2">
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
              <button
                type="submit"
                disabled={creating}
                className="rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
              >
                {creating ? '...' : 'Tambah'}
              </button>
            </div>
          </div>
        </form>

        {/* User List */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
            <span className="text-sm font-semibold text-white">Daftar Anggota ({users.length})</span>
          </div>

          {loading ? (
            <div className="p-6 text-sm text-slate-400">Memuat daftar anggota...</div>
          ) : (
            <div className="divide-y divide-slate-800">
              {users.map((member) => {
                const isSelf = member.id === currentUser.id;
                return (
                  <div
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-800/40"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar user={member} size="md" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-white truncate">
                            {member.displayName}
                          </span>
                          {!member.isActive && (
                            <span className="rounded-md bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase text-rose-300">
                              Nonaktif
                            </span>
                          )}
                          {isSelf && (
                            <span className="rounded-md bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase text-sky-300">
                              Anda
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400">
                          <button type="button" className="underline mr-2" onClick={async()=>{const roles=window.prompt('Peran kerja untuk '+member.displayName+' (pisahkan dengan koma)');if(roles===null)return;try{const r=await fetch('/api/team/profiles/'+member.id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({roles})});if(!r.ok)throw Error();window.alert('Peran kerja tersimpan.')}catch{window.alert('Gagal menyimpan peran kerja.')}}}>Atur peran kerja</button>@{member.username} · Role: <span className="text-slate-200">{member.role}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="flex items-center gap-2 text-xs">
                        <input type="checkbox" aria-label={`Izin Company Management ${member.displayName}`} checked={member.canAccessCompanyMgmt} disabled={member.username === 'owner' || (member.username === 'xangabe' && member.role === 'admin')} onChange={async e => {
                          try { const data = await api.users.update(member.id, { canAccessCompanyMgmt: e.target.checked }); setUsers(prev => prev.map(u => u.id === member.id ? data.user : u)); } catch (err) { setError(err.message); }
                        }} /> Company Management
                      </label>
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => handleToggleRole(member)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Shield className="h-3.5 w-3.5 text-sky-400" />
                        {member.role === 'admin' ? 'Jadikan Member' : 'Jadikan Admin'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setResetTarget(member);
                          setNewPassword('');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
                      >
                        <KeyRound className="h-3.5 w-3.5 text-amber-400" />
                        Reset Password
                      </button>

                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => handleToggleActive(member)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed ${
                          member.isActive
                            ? 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                            : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                        }`}
                      >
                        {member.isActive ? (
                          <>
                            <UserX className="h-3.5 w-3.5" /> Nonaktifkan
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-3.5 w-3.5" /> Aktifkan
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setResetTarget(null)}
        >
          <form
            onSubmit={handleResetPassword}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-5 space-y-4 shadow-2xl"
          >
            <h3 className="text-base font-bold text-white">
              Reset Password: {resetTarget.displayName}
            </h3>
            <input
              type="password"
              required
              minLength={8}
              autoFocus
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Password baru (min 8 karakter)"
              className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 focus:border-sky-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="rounded-xl px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-400 cursor-pointer"
              >
                Simpan Password
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
