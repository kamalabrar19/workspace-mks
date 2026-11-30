import { useState } from 'react';
import { Activity, MessageSquare, Pencil, Send, StickyNote, Trash2 } from 'lucide-react';
import { Avatar } from './Avatar.jsx';
import { formatRelativeTime } from '../utils/themes.js';

export function CardComments({
  comments = [],
  activities = [],
  currentUser,
  onCreateComment,
  onUpdateComment,
  onDeleteComment,
}) {
  const [content, setContent] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState('');
  const [showActivities, setShowActivities] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e?.preventDefault();
    const trimmed = content.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      await onCreateComment(trimmed);
      setContent('');
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdit(commentId) {
    const trimmed = editDraft.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      await onUpdateComment(commentId, trimmed);
      setEditingId(null);
      setEditDraft('');
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
          <StickyNote className="h-4 w-4 text-amber-300" />
          Catatan & Diskusi Tim
          {comments.length > 0 && (
            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-300">
              {comments.length}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowActivities((prev) => !prev)}
          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
            showActivities
              ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Activity className="h-3.5 w-3.5" />
          {showActivities ? 'Sembunyikan Aktivitas' : 'Tampilkan Aktivitas'}
        </button>
      </div>

      {/* Quick Sticky Note / Comment Input */}
      <form onSubmit={handleSubmit} className="flex items-start gap-2.5">
        <Avatar user={currentUser} size="sm" className="mt-1" />
        <div className="flex-1 space-y-2">
          <textarea
            rows={2}
            maxLength={4000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder="Tulis catatan cepat atau komentar tim... (Ctrl+Enter untuk kirim)"
            className="w-full rounded-xl border border-slate-700 bg-slate-800/90 px-3 py-2 text-sm text-white placeholder-slate-400 focus:border-sky-500 focus:outline-none"
          />
          {content.trim() && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                Kirim Catatan
              </button>
            </div>
          )}
        </div>
      </form>

      {/* Comments List */}
      {comments.length > 0 ? (
        <div className="space-y-2.5">
          {comments.map((comment) => {
            const canModify =
              currentUser?.id === comment.userId;
            const isEditing = editingId === comment.id;

            return (
              <div
                key={comment.id}
                className="flex items-start gap-2.5 rounded-xl border border-slate-800 bg-slate-800/50 p-3"
              >
                <Avatar user={comment.author} size="sm" className="mt-0.5" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-semibold text-white truncate">
                        {comment.author?.displayName || 'Anggota'}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatRelativeTime(comment.createdAt)}
                        {comment.updatedAt ? ' (diedit)' : ''}
                      </span>
                    </div>

                    {canModify && !isEditing && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(comment.id);
                            setEditDraft(comment.content);
                          }}
                          title="Edit komentar"
                          className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-white cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try { await onDeleteComment(comment.id); setError(''); }
                            catch (err) { setError(err.message); }
                            finally { setBusy(false); }
                          }}
                          title="Hapus komentar"
                          className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  {isEditing ? (
                    <div className="mt-2 space-y-2">
                      <textarea
                        rows={2}
                        autoFocus
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        className="w-full rounded-lg border border-slate-600 bg-slate-900 p-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy || !editDraft.trim()}
                          onClick={() => handleSaveEdit(comment.id)}
                          className="rounded-lg bg-sky-500 px-3 py-1 text-xs font-semibold text-white hover:bg-sky-400 cursor-pointer"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700 cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-1 text-xs sm:text-sm text-slate-200 whitespace-pre-wrap break-words">
                      {comment.content}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-xl border border-dashed border-slate-800 px-3 py-2.5 text-xs text-slate-400">
          <MessageSquare className="h-3.5 w-3.5" />
          Belum ada catatan diskusi di card ini.
        </div>
      )}

      {/* Activity Timeline */}
      {showActivities && (
        <div className="pt-2 border-t border-slate-800/80 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Riwayat Aktivitas Kartu
          </div>
          {activities.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada riwayat aktivitas.</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {activities.map((act) => (
                <div key={act.id} className="flex items-start gap-2 text-xs text-slate-300">
                  <Avatar user={act.user} size="xs" className="mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <span className="font-semibold text-white">
                      {act.user?.displayName || 'Anggota'}
                    </span>{' '}
                    <span className="text-slate-300">{act.actionText}</span>
                    <div className="text-[11px] text-slate-500">
                      {formatRelativeTime(act.createdAt)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
