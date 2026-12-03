import { useState } from 'react';
import { Globe, Lock, X } from 'lucide-react';
import { BOARD_THEMES } from '../utils/themes.js';
import { api } from '../api/client.js';

export function CreateBoardModal({ onClose, onCreated }) {
  const [title, setTitle] = useState('');
  const [background, setBackground] = useState('ocean');
  const [visibility, setVisibility] = useState('team');
  const [createDefaultLists, setCreateDefaultLists] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Judul board wajib diisi.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const data = await api.boards.create({
        title: trimmed,
        background,
        visibility,
        createDefaultLists,
      });
      onCreated(data.board);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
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
          <h2 className="text-lg font-bold">Buat Board Baru</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          data-fixed-colors
          className={`mb-5 h-24 rounded-xl p-4 flex items-end shadow-inner ${BOARD_THEMES[background].gradient}`}
        >
          <span className="font-bold text-white text-lg drop-shadow truncate">
            {title.trim() || 'Pratinjau Board MKS'}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
              Judul Board
            </label>
            <input
              type="text"
              autoFocus
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Proyek Website MKS Q4"
              className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
              Warna Latar
            </label>
            <div className="grid grid-cols-4 gap-2">
              {Object.entries(BOARD_THEMES).map(([key, theme]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setBackground(key)}
                  title={theme.label}
                  className={`h-9 rounded-lg bg-gradient-to-br ${theme.swatch} transition cursor-pointer ${
                    background === key
                      ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900 scale-95'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
              Visibilitas
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setVisibility('team')}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition cursor-pointer ${
                  visibility === 'team'
                    ? 'border-sky-500 bg-sky-500/15 text-white'
                    : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:border-slate-600'
                }`}
              >
                <Globe className="h-4 w-4 shrink-0 text-sky-400" />
                <div>
                  <div className="font-semibold">Tim MKS</div>
                  <div className="text-[11px] text-slate-400">Semua anggota tim</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setVisibility('private')}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition cursor-pointer ${
                  visibility === 'private'
                    ? 'border-sky-500 bg-sky-500/15 text-white'
                    : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:border-slate-600'
                }`}
              >
                <Lock className="h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <div className="font-semibold">Privat</div>
                  <div className="text-[11px] text-slate-400">Anggota terpilih</div>
                </div>
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={createDefaultLists}
              onChange={(e) => setCreateDefaultLists(e.target.checked)}
              className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-sky-500 focus:ring-sky-500"
            />
            Buat kolom awal (TO DO, ON PROGRESS, FOR REVIEW, COMPLETED)
          </label>

          {error && (
            <p className="rounded-lg bg-rose-500/15 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-sky-500 px-5 py-2 text-sm font-semibold text-white hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Membuat...' : 'Buat Board'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
