import { Check, Palette, X } from 'lucide-react';
import { CARD_COVERS } from '../utils/themes.js';

export function CoverPicker({
  coverColor,
  coverMode = 'half',
  onUpdate,
  disabled = false,
  onClose,
}) {
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-800/95 p-3 shadow-2xl space-y-3 animate-mks-popover">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
          <Palette className="h-3.5 w-3.5 text-sky-400" />
          Cover Kartu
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

      {/* Mode toggle */}
      <div>
        <p className="text-[11px] text-slate-400 mb-1.5">Gaya Tampilan di Board</p>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onUpdate({ coverMode: 'half' })}
            className={`rounded-lg border px-2 py-1.5 text-left transition cursor-pointer ${
              coverMode === 'half'
                ? 'border-sky-400 bg-sky-500/15 text-white'
                : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-600'
            }`}
          >
            <div className="h-2 w-full rounded-sm bg-sky-400 mb-1" />
            <div className="text-[11px] font-semibold">Header Cover</div>
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onUpdate({ coverMode: 'full' })}
            className={`rounded-lg border px-2 py-1.5 text-left transition cursor-pointer ${
              coverMode === 'full'
                ? 'border-sky-400 bg-sky-500/15 text-white'
                : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-600'
            }`}
          >
            <div className="h-2 w-full rounded-sm bg-gradient-to-r from-sky-400 to-indigo-500 mb-1" />
            <div className="text-[11px] font-semibold">Full Color Card</div>
          </button>
        </div>
      </div>

      {/* Swatches */}
      <div>
        <p className="text-[11px] text-slate-400 mb-1.5">Pilih Warna & Gradien</p>
        <div className="grid grid-cols-4 gap-1.5">
          {CARD_COVERS.map((item) => {
            const active = coverColor === item.key || (item.hex && coverColor === item.hex);
            return (
              <button
                key={item.key}
                type="button"
                disabled={disabled}
                title={item.label}
                onClick={() => onUpdate({ coverColor: item.key })}
                className={`h-8 rounded-lg ${item.className} flex items-center justify-center transition hover:scale-105 cursor-pointer ${
                  active ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-800' : 'opacity-90 hover:opacity-100'
                }`}
              >
                {active && <Check className="h-4 w-4 text-white drop-shadow" />}
              </button>
            );
          })}
        </div>
      </div>

      {coverColor && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onUpdate({ coverColor: null })}
          className="w-full rounded-lg border border-slate-700 bg-slate-900/70 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700 hover:text-white cursor-pointer"
        >
          Hapus Cover
        </button>
      )}
    </div>
  );
}
