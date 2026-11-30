import { getLabelTextColor } from '../utils/themes.js';
import { useState } from 'react';
import { Check, Pencil, Plus, Tag, Trash2, X } from 'lucide-react';
import { LABEL_COLOR_SWATCHES } from '../utils/themes.js';

export function LabelPicker({
  boardLabels = [],
  cardLabels = [],
  onToggleCardLabel,
  onCreateBoardLabel,
  onUpdateBoardLabel,
  onDeleteBoardLabel,
  disabled = false,
  onClose,
}) {
  const [editingLabel, setEditingLabel] = useState(null);
  const [creating, setCreating] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [colorDraft, setColorDraft] = useState(LABEL_COLOR_SWATCHES[0].color);
  const [busy, setBusy] = useState(false);

  const selectedIds = new Set(cardLabels.map((l) => l.id));

  function startEdit(lbl) {
    setCreating(false);
    setEditingLabel(lbl);
    setNameDraft(lbl.name || '');
    setColorDraft(lbl.color || LABEL_COLOR_SWATCHES[0].color);
  }

  function startCreate() {
    setEditingLabel(null);
    setCreating(true);
    setNameDraft('');
    setColorDraft(LABEL_COLOR_SWATCHES[5].color);
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editingLabel || busy) return;
    setBusy(true);
    try {
      await onUpdateBoardLabel(editingLabel.id, { name: nameDraft.trim(), color: colorDraft });
      setEditingLabel(null);
    } finally {
      setBusy(false);
    }
  }

  async function handleCreate(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await onCreateBoardLabel({ name: nameDraft.trim(), color: colorDraft });
      setCreating(false);
      setNameDraft('');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(labelId) {
    if (busy) return;
    setBusy(true);
    try {
      await onDeleteBoardLabel(labelId);
      setEditingLabel(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-800/95 p-3 shadow-2xl space-y-3 animate-mks-popover">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
          <Tag className="h-3.5 w-3.5 text-sky-400" />
          Label Kategori
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-0.5 text-slate-400 hover:bg-slate-700 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {editingLabel || creating ? (
        <form onSubmit={creating ? handleCreate : handleSaveEdit} className="space-y-2.5">
          <div>
            <label className="block text-[11px] font-medium text-slate-300 mb-1">
              {creating ? 'Nama Label Baru' : 'Edit Nama Label'}
            </label>
            <input
              type="text"
              autoFocus
              maxLength={40}
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder="Misal: Urgent, Backend, UI/UX..."
              className="w-full rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-300 mb-1">Warna</label>
            <div className="grid grid-cols-5 gap-1.5">
              {LABEL_COLOR_SWATCHES.map((sw) => (
                <button
                  key={sw.color}
                  type="button"
                  title={sw.name}
                  onClick={() => setColorDraft(sw.color)}
                  style={{ backgroundColor: sw.color }}
                  className={`h-7 rounded-md flex items-center justify-center cursor-pointer ${
                    colorDraft === sw.color
                      ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-800'
                      : 'opacity-85 hover:opacity-100'
                  }`}
                >
                  {colorDraft === sw.color && <Check className="h-3.5 w-3.5 text-white drop-shadow" />}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-400 cursor-pointer"
              >
                Simpan
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingLabel(null);
                  setCreating(false);
                }}
                className="rounded-lg px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-700 cursor-pointer"
              >
                Batal
              </button>
            </div>
            {editingLabel && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDelete(editingLabel.id)}
                title="Hapus label"
                className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </form>
      ) : (
        <>
          <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
            {boardLabels.map((lbl) => {
              const active = selectedIds.has(lbl.id);
              return (
                <div key={lbl.id} className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={disabled || busy}
                    onClick={() => onToggleCardLabel(lbl.id)}
                    style={{ backgroundColor: lbl.color, color: getLabelTextColor(lbl.color) }}
                    className={`flex-1 flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:brightness-110 cursor-pointer ${
                      active ? 'ring-2 ring-white/90' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    <span className="truncate drop-shadow-xs">{lbl.name || 'Tanpa nama'}</span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0 drop-shadow" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(lbl)}
                    title="Edit label"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-700 hover:text-white cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={startCreate}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/70 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Buat Label Baru
          </button>
        </>
      )}
    </div>
  );
}
