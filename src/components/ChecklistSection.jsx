import { useState } from 'react';
import { Check, CheckSquare, Plus, Trash2, X } from 'lucide-react';

export function ChecklistSection({
  checklists = [],
  onCreateChecklist,
  onRenameChecklist,
  onDeleteChecklist,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
}) {
  const [addingChecklist, setAddingChecklist] = useState(false);
  const [newChecklistTitle, setNewChecklistTitle] = useState('Checklist');
  const [addingItemFor, setAddingItemFor] = useState(null);
  const [newItemText, setNewItemText] = useState('');
  const [editingChecklistId, setEditingChecklistId] = useState(null);
  const [checklistTitleDraft, setChecklistTitleDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function runAction(action) {
    if (busy) return;
    setBusy(true);
    try { await action(); setError(''); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function handleCreateChecklist(e) {
    e.preventDefault();
    const title = newChecklistTitle.trim();
    if (!title || busy) return;
    setBusy(true);
    try {
      await onCreateChecklist(title);
      setNewChecklistTitle('Checklist');
      setAddingChecklist(false);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleAddItem(e, checklistId) {
    e.preventDefault();
    const text = newItemText.trim();
    if (!text || busy) return;
    setBusy(true);
    try {
      await onAddItem(checklistId, text);
      setNewItemText('');
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function commitChecklistRename(checklist) {
    setEditingChecklistId(null);
    const trimmed = checklistTitleDraft.trim();
    if (!trimmed || trimmed === checklist.title) return;
    await runAction(() => onRenameChecklist(checklist.id, trimmed));
  }

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
          <CheckSquare className="h-4 w-4 text-sky-400" />
          Checklist
        </div>
        {!addingChecklist && (
          <button
            type="button"
            onClick={() => setAddingChecklist(true)}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Checklist
          </button>
        )}
      </div>

      {addingChecklist && (
        <form
          onSubmit={handleCreateChecklist}
          className="rounded-xl border border-slate-700 bg-slate-800/70 p-3 space-y-2 animate-mks-popover"
        >
          <input
            type="text"
            autoFocus
            maxLength={100}
            value={newChecklistTitle}
            onChange={(e) => setNewChecklistTitle(e.target.value)}
            placeholder="Judul checklist..."
            className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-1.5 text-sm text-white focus:border-sky-500 focus:outline-none"
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={busy || !newChecklistTitle.trim()}
              className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
            >
              Buat Checklist
            </button>
            <button
              type="button"
              onClick={() => setAddingChecklist(false)}
              className="rounded-lg px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-700 cursor-pointer"
            >
              Batal
            </button>
          </div>
        </form>
      )}

      {checklists.map((cl) => {
        const items = cl.items || [];
        const completedCount = items.filter((it) => it.isCompleted).length;
        const pct = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

        return (
          <div
            key={cl.id}
            className="rounded-xl border border-slate-800 bg-slate-800/45 p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              {editingChecklistId === cl.id ? (
                <input
                  type="text"
                  autoFocus
                  maxLength={100}
                  value={checklistTitleDraft}
                  onChange={(e) => setChecklistTitleDraft(e.target.value)}
                  onBlur={() => commitChecklistRename(cl)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitChecklistRename(cl);
                    if (e.key === 'Escape') setEditingChecklistId(null);
                  }}
                  className="flex-1 rounded-lg border border-sky-500 bg-slate-900 px-2 py-1 text-sm font-semibold text-white focus:outline-none"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setEditingChecklistId(cl.id);
                    setChecklistTitleDraft(cl.title);
                  }}
                  className="text-left text-sm font-semibold text-slate-100 hover:text-sky-300 cursor-text"
                >
                  {cl.title}
                </button>
              )}

              <button
                type="button"
                onClick={() => runAction(() => onDeleteChecklist(cl.id))}
                title="Hapus checklist"
                className="rounded-lg p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Progress bar */}
            <div className="flex items-center gap-2.5">
              <span className="w-9 text-[11px] font-semibold text-slate-300 tabular-nums">
                {pct}%
              </span>
              <div role="progressbar" aria-label={cl.title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-2 flex-1 overflow-hidden rounded-full bg-slate-900/90">
                <div
                  style={{ width: `${pct}%` }}
                  className={`h-full rounded-full transition-all duration-300 ${
                    pct === 100 ? 'bg-emerald-500' : 'bg-sky-500'
                  }`}
                />
              </div>
            </div>

            {/* Items */}
            <div className="space-y-1.5">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="group flex items-start gap-2.5 rounded-lg px-2 py-1.5 hover:bg-slate-800/80 transition"
                >
                  <button
                    type="button"
                    aria-label={item.text}
                    aria-pressed={Boolean(item.isCompleted)}
                    disabled={busy}
                    onClick={() =>
                      runAction(() => onUpdateItem(item.id, { isCompleted: !item.isCompleted }))
                    }
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition cursor-pointer ${
                      item.isCompleted
                        ? 'border-emerald-500 bg-emerald-500 text-white'
                        : 'border-slate-500 bg-slate-900 hover:border-sky-400'
                    }`}
                  >
                    {item.isCompleted && <Check className="h-3 w-3 stroke-[3]" />}
                  </button>
                  <span
                    onClick={() =>
                      runAction(() => onUpdateItem(item.id, { isCompleted: !item.isCompleted }))
                    }
                    className={`flex-1 text-xs sm:text-sm leading-snug cursor-pointer ${
                      item.isCompleted ? 'line-through text-slate-400' : 'text-slate-100'
                    }`}
                  >
                    {item.text}
                  </span>
                  <button
                    type="button"
                    onClick={() => runAction(() => onDeleteItem(item.id))}
                    title="Hapus item"
                    className="opacity-70 sm:opacity-0 group-hover:opacity-100 focus:opacity-100 rounded p-0.5 text-slate-400 hover:text-rose-400 transition cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Add item */}
            {addingItemFor === cl.id ? (
              <form onSubmit={(e) => handleAddItem(e, cl.id)} className="space-y-2 pt-1">
                <input
                  type="text"
                  autoFocus
                  maxLength={300}
                  value={newItemText}
                  onChange={(e) => setNewItemText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setAddingItemFor(null);
                      setNewItemText('');
                    }
                  }}
                  placeholder="Tambah langkah tugas..."
                  className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-1.5 text-xs sm:text-sm text-white placeholder-slate-400 focus:border-sky-500 focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={busy || !newItemText.trim()}
                    className="rounded-lg bg-sky-500 px-3 py-1 text-xs font-semibold text-white hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
                  >
                    Tambah
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingItemFor(null);
                      setNewItemText('');
                    }}
                    className="rounded-lg px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700 cursor-pointer"
                  >
                    Selesai
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAddingItemFor(cl.id);
                  setNewItemText('');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900/60 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700 hover:text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah item
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
