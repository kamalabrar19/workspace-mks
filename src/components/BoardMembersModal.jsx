import { useState } from 'react';
import { Globe, Lock, Trash2, UserPlus, X } from 'lucide-react';
import { Avatar } from './Avatar.jsx';
import { api } from '../api/client.js';

export function BoardMembersModal({
  board,
  members,
  allUsers,
  canManage,
  onUpdated,
  onClose,
}) {
  const [selectedUserId, setSelectedUserId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const memberIds = new Set(members.map((m) => m.id));
  const availableUsers = allUsers.filter((u) => !memberIds.has(u.id));

  async function handleVisibilityChange(nextVisibility) {
    if (!canManage || nextVisibility === board.visibility) return;
    setBusy(true);
    setError('');
    try {
      const detail = await api.boards.update(board.id, { visibility: nextVisibility });
      onUpdated(detail);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleAddMember(e) {
    e.preventDefault();
    if (!selectedUserId) return;
    setBusy(true);
    setError('');
    try {
      const detail = await api.boards.addMember(board.id, selectedUserId);
      setSelectedUserId('');
      onUpdated(detail);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveMember(userId) {
    setBusy(true);
    setError('');
    try {
      const detail = await api.boards.removeMember(board.id, userId);
      onUpdated(detail);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">Akses & Anggota Board</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Visibilitas Board
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!canManage || busy}
              onClick={() => handleVisibilityChange('team')}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                board.visibility === 'team'
                  ? 'border-sky-500 bg-sky-500/15 text-white'
                  : 'border-slate-700 bg-slate-800/70 text-slate-300'
              } ${canManage ? 'cursor-pointer hover:border-slate-600' : 'opacity-70 cursor-not-allowed'}`}
            >
              <Globe className="h-4 w-4 text-sky-400 shrink-0" />
              <div>
                <div className="font-semibold">Tim MKS</div>
                <div className="text-[11px] text-slate-400">Terbuka untuk semua</div>
              </div>
            </button>
            <button
              type="button"
              disabled={!canManage || busy}
              onClick={() => handleVisibilityChange('private')}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                board.visibility === 'private'
                  ? 'border-sky-500 bg-sky-500/15 text-white'
                  : 'border-slate-700 bg-slate-800/70 text-slate-300'
              } ${canManage ? 'cursor-pointer hover:border-slate-600' : 'opacity-70 cursor-not-allowed'}`}
            >
              <Lock className="h-4 w-4 text-amber-400 shrink-0" />
              <div>
                <div className="font-semibold">Privat</div>
                <div className="text-[11px] text-slate-400">Hanya anggota di bawah</div>
              </div>
            </button>
          </div>
        </div>

        {canManage && availableUsers.length > 0 && (
          <form onSubmit={handleAddMember} className="mb-4 flex gap-2">
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="flex-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
            >
              <option value="">Pilih anggota tim...</option>
              {availableUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.displayName} (@{u.username})
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!selectedUserId || busy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-sm font-semibold text-white hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              Tambah
            </button>
          </form>
        )}

        {error && (
          <p className="mb-3 rounded-lg bg-rose-500/15 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
            {error}
          </p>
        )}

        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
          {members.map((member) => (
            <div
              key={member.id}
              className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-800/50 px-3 py-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar user={member} size="sm" />
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white truncate">
                    {member.displayName}
                  </div>
                  <div className="text-xs text-slate-400 truncate">
                    @{member.username} · {member.id === board.createdBy ? 'Pembuat' : 'Anggota'}
                  </div>
                </div>
              </div>
              {canManage && member.id !== board.createdBy && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRemoveMember(member.id)}
                  title="Hapus dari board"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
