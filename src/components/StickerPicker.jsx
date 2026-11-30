import { useState } from 'react';
import { Sparkles, Trash2, X } from 'lucide-react';
import { STICKER_CATALOG, StickerBadge } from './StickerBadge.jsx';

export function StickerPicker({ stickers = [], onChange, disabled = false, onClose }) {
  const [busy, setBusy] = useState(false);

  async function addSticker(type) {
    if (busy || disabled) return;
    if (stickers.length >= 3) return;

    const slot = stickers.length;
    const presetAngles = [-11, 8, -5];
    const randomJitter = Math.floor(Math.random() * 7) - 3;
    const newSticker = {
      id: `stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type,
      x: 82 - slot * 20,
      y: 8 + (slot % 2) * 8,
      rotation: presetAngles[slot % presetAngles.length] + randomJitter,
    };

    setBusy(true);
    try {
      await onChange([...stickers, newSticker]);
    } finally {
      setBusy(false);
    }
  }

  async function removeSticker(stickerId) {
    if (busy || disabled) return;
    setBusy(true);
    try {
      await onChange(stickers.filter((s) => s.id !== stickerId));
    } finally {
      setBusy(false);
    }
  }

  async function clearAll() {
    if (busy || disabled || stickers.length === 0) return;
    setBusy(true);
    try {
      await onChange([]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-800/95 p-3 shadow-2xl space-y-3 animate-mks-popover">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          Stiker Ekspresif ({stickers.length}/3)
        </div>
        <div className="flex items-center gap-1">
          {stickers.length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={clearAll}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-rose-300 hover:bg-rose-500/15 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
              Hapus Semua
            </button>
          )}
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
      </div>

      {stickers.length > 0 && (
        <div className="rounded-lg bg-slate-900/70 border border-slate-700/70 p-2">
          <p className="text-[11px] text-slate-400 mb-2">Terpasang (klik stiker untuk lepas):</p>
          <div className="flex flex-wrap items-center gap-2.5">
            {stickers.map((st) => (
              <StickerBadge
                key={st.id}
                sticker={st}
                size="md"
                interactive
                onClick={() => removeSticker(st.id)}
              />
            ))}
          </div>
        </div>
      )}

      <div>
        <p className="text-[11px] text-slate-400 mb-2">
          {stickers.length >= 3
            ? 'Maksimal 3 stiker per card. Lepas salah satu untuk mengganti.'
            : 'Pilih stiker untuk ditempel ke card:'}
        </p>
        <div className="grid grid-cols-5 gap-2">
          {STICKER_CATALOG.map((item) => {
            const limitReached = stickers.length >= 3;
            return (
              <button
                key={item.type}
                type="button"
                disabled={busy || limitReached}
                onClick={() => addSticker(item.type)}
                title={`${item.emoji} ${item.label}`}
                className={`group flex flex-col items-center gap-1 rounded-xl border border-slate-700/70 bg-slate-900/60 p-1.5 transition ${
                  limitReached
                    ? 'opacity-40 cursor-not-allowed'
                    : 'hover:border-sky-400/70 hover:bg-slate-700/60 hover:-translate-y-0.5 cursor-pointer'
                }`}
              >
                <StickerBadge
                  sticker={{ id: item.type, type: item.type, rotation: -4 }}
                  size="sm"
                  showTag={false}
                />
                <span className="text-[9px] font-medium text-slate-300 truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
