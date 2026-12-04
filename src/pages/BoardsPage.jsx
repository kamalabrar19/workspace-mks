import { useCallback, useEffect, useState } from 'react';
import { Globe, Kanban, Lock, Plus, Star, Trash2 } from 'lucide-react';
import { api } from '../api/client.js';
import { getBoardTheme } from '../utils/themes.js';
import { Navbar } from '../components/Navbar.jsx';
import { CreateBoardModal } from '../components/CreateBoardModal.jsx';

function BoardTile({ board, onOpen, onToggleStar, onArchive, busy }) {
  const theme = getBoardTheme(board.background);

  return (
    <div
      onClick={() => onOpen(board.id)}
      className={`group relative h-32 rounded-2xl p-4 flex flex-col justify-between overflow-hidden shadow-md hover:shadow-xl hover:-translate-y-0.5 transition cursor-pointer workspace-surface`}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-bold text-white text-base leading-snug line-clamp-2 drop-shadow-xs">
          {board.title}
        </h3>
        <div className="flex items-center gap-1">
        {board.canManage && <button type="button" disabled={busy} aria-label={`Hapus board ${board.title}`} title="Hapus board dari daftar" className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15 disabled:opacity-50" onClick={e => { e.stopPropagation(); onArchive(board); }}><Trash2 className="h-4 w-4" /></button>}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleStar(board.id);
          }}
          title={board.isStarred ? 'Hapus bintang' : 'Tandai bintang'}
          className={`rounded-lg p-1.5 transition cursor-pointer ${
            board.isStarred
              ? 'text-amber-300 bg-black/25'
              : 'text-white/70 opacity-0 group-hover:opacity-100 hover:bg-black/25 hover:text-white'
          }`}
        >
          <Star className={`h-4 w-4 ${board.isStarred ? 'fill-amber-300' : ''}`} />
        </button>
        </div>
      </div>

      <div className="text-xs text-white"><div className="flex justify-between"><span>Progres pekerjaan</span><span>{board.progress||0}%</span></div><progress className="w-full h-1.5 accent-white" aria-label="Progres pekerjaan" value={board.progress||0} max="100"/></div>
      <div className="flex items-center justify-between text-xs text-white/85">
        <span className="inline-flex items-center gap-1 rounded-md bg-black/25 px-2 py-0.5 font-medium backdrop-blur-xs">
          {board.visibility === 'private' ? (
            <>
              <Lock className="h-3 w-3 text-amber-300" /> Privat
            </>
          ) : (
            <>
              <Globe className="h-3 w-3 text-sky-300" /> Tim MKS
            </>
          )}
        </span>
        <span className="rounded-md bg-black/20 px-2 py-0.5 text-[11px]">
          {board.listCount} list · {board.cardCount} card
        </span>
      </div>
    </div>
  );
}

export function BoardsPage({ onNavigate }) {
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [archiveBusy, setArchiveBusy] = useState(false);
  async function archiveBoard() {
    if (!archiveTarget || archiveBusy) return;
    setArchiveBusy(true); setError('');
    try { await api.boards.archive(archiveTarget.id); setBoards(prev => prev.filter(board => board.id !== archiveTarget.id)); setArchiveTarget(null); }
    catch (err) { setError(err.message); setArchiveTarget(null); }
    finally { setArchiveBusy(false); }
  }

  const loadBoards = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.boards.list();
      setBoards(data.boards || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBoards();
    const events = new EventSource('/api/home/events');
    const refresh = () => api.boards.list().then(data => setBoards(data.boards || [])).catch(err => setError(err.message));
    events.addEventListener('board_update', refresh);
    events.addEventListener('connected', refresh);
    return () => events.close();
  }, [loadBoards]);

  async function handleToggleStar(boardId) {
    setBoards((prev) =>
      prev.map((b) => (b.id === boardId ? { ...b, isStarred: !b.isStarred } : b))
    );
    try {
      await api.boards.toggleStar(boardId);
    } catch {
      loadBoards();
    }
  }

  const starredBoards = boards.filter((b) => b.isStarred);

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <Navbar onNavigate={onNavigate} currentPath="/boards" />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Workingtree Areas</h1>
            <p className="text-sm text-slate-400 mt-1">
              Pilih board untuk mulai mengelola tugas dan progres pekerjaan tim.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-sky-500/20 hover:bg-sky-400 transition cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Buat Board Baru
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/15 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-32 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <>
            {starredBoards.length > 0 && (
              <section className="space-y-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-amber-300">
                  <Star className="h-4 w-4 fill-amber-300" />
                  Board Berbintang
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {starredBoards.map((board) => (
                    <BoardTile
                      key={board.id}
                      board={board}
                      onOpen={(id) => onNavigate(`/boards/${id}`)}
                      onToggleStar={handleToggleStar}
                      onArchive={setArchiveTarget}
                      busy={archiveBusy}
                    />
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-300">
                <Kanban className="h-4 w-4 text-sky-400" />
                Workingtree Areas
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {boards.map((board) => (
                  <BoardTile
                    key={board.id}
                    board={board}
                    onOpen={(id) => onNavigate(`/boards/${id}`)}
                    onToggleStar={handleToggleStar}
                      onArchive={setArchiveTarget}
                      busy={archiveBusy}
                  />
                ))}

                <button
                  type="button"
                  onClick={() => setShowCreate(true)}
                  className="h-32 rounded-2xl border-2 border-dashed border-slate-700 bg-slate-900/50 hover:border-sky-500 hover:bg-slate-900 flex flex-col items-center justify-center gap-2 text-slate-400 hover:text-sky-300 transition cursor-pointer"
                >
                  <Plus className="h-6 w-6" />
                  <span className="text-sm font-semibold">Buat Board Baru</span>
                </button>
              </div>
            </section>
          </>
        )}
      </main>

      {archiveTarget && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => !archiveBusy && setArchiveTarget(null)}>
        <div role="dialog" aria-modal="true" aria-labelledby="archive-board-title" className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
          <h2 id="archive-board-title" className="text-lg font-bold">Hapus board dari daftar?</h2>
          <p className="mt-3 text-sm text-slate-400">“{archiveTarget.title}” akan diarsipkan dan tidak lagi muncul di daftar. Data board dan card tetap tersimpan.</p>
          <div className="mt-5 flex justify-end gap-3"><button type="button" disabled={archiveBusy} onClick={() => setArchiveTarget(null)} className="rounded-xl border border-slate-700 px-4 py-2 text-sm">Batal</button><button type="button" disabled={archiveBusy} onClick={archiveBoard} className="rounded-xl bg-rose-600 px-4 py-2 text-sm text-white">{archiveBusy ? 'Memproses…' : 'Hapus dari daftar'}</button></div>
        </div>
      </div>}
      {showCreate && (
        <CreateBoardModal
          onClose={() => setShowCreate(false)}
          onCreated={(board) => {
            setShowCreate(false);
            onNavigate(`/boards/${board.id}`);
          }}
        />
      )}
    </div>
  );
}
