import { RotateCcw, Plus, Sparkles } from 'lucide-react';

export function EmptyState({
  variant = 'empty-board',
  title,
  description,
  actionLabel,
  onAction,
}) {
  const isFilter = variant === 'empty-filter';

  return (
    <div className="flex flex-col items-center justify-center text-center rounded-3xl border border-white/20 bg-black/25 backdrop-blur-md px-6 py-8 text-white shadow-xl max-w-md mx-auto animate-mks-fade">
      {/* Friendly Vector Illustration */}
      <div className="mb-4 relative">
        {isFilter ? (
          <svg
            viewBox="0 0 120 96"
            className="h-24 w-28 drop-shadow-lg"
            aria-hidden="true"
          >
            <rect
              x="16"
              y="18"
              width="72"
              height="52"
              rx="12"
              fill="rgba(255,255,255,0.12)"
              stroke="rgba(255,255,255,0.35)"
              strokeWidth="2"
              strokeDasharray="4 4"
            />
            <rect x="26" y="30" width="38" height="8" rx="4" fill="rgba(255,255,255,0.35)" />
            <rect x="26" y="44" width="26" height="6" rx="3" fill="rgba(255,255,255,0.22)" />
            <circle
              cx="78"
              cy="56"
              r="18"
              fill="#0f172a"
              fillOpacity="0.7"
              stroke="#38bdf8"
              strokeWidth="4"
            />
            <line
              x1="91"
              y1="69"
              x2="104"
              y2="82"
              stroke="#38bdf8"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M72 56h12M78 50v12"
              stroke="#7dd3fc"
              strokeWidth="2.5"
              strokeLinecap="round"
              transform="rotate(45 78 56)"
            />
          </svg>
        ) : (
          <svg
            viewBox="0 0 140 100"
            className="h-24 w-32 drop-shadow-lg"
            aria-hidden="true"
          >
            <rect
              x="14"
              y="22"
              width="34"
              height="60"
              rx="8"
              fill="rgba(255,255,255,0.16)"
              stroke="rgba(255,255,255,0.3)"
              strokeWidth="1.5"
            />
            <rect x="20" y="31" width="22" height="10" rx="4" fill="#38bdf8" fillOpacity="0.85" />
            <rect x="20" y="46" width="22" height="12" rx="4" fill="rgba(255,255,255,0.28)" />
            <rect
              x="54"
              y="16"
              width="34"
              height="68"
              rx="8"
              fill="rgba(255,255,255,0.2)"
              stroke="rgba(255,255,255,0.4)"
              strokeWidth="1.5"
            />
            <rect x="60" y="25" width="22" height="14" rx="4" fill="#34d399" fillOpacity="0.9" />
            <rect x="60" y="44" width="22" height="10" rx="4" fill="rgba(255,255,255,0.3)" />
            <rect
              x="94"
              y="26"
              width="34"
              height="56"
              rx="8"
              fill="rgba(255,255,255,0.12)"
              stroke="rgba(255,255,255,0.25)"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <circle cx="107" cy="20" r="10" fill="#f59e0b" />
            <path
              d="M107 15v10M102 20h10"
              stroke="#fff"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>
        )}
      </div>

      <h3 className="text-base font-bold tracking-tight flex items-center gap-1.5">
        {!isFilter && <Sparkles className="h-4 w-4 text-amber-300" />}
        {title}
      </h3>
      <p className="mt-1.5 text-xs text-white/80 leading-relaxed">{description}</p>

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-sky-500/25 transition cursor-pointer"
        >
          {isFilter ? <RotateCcw className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {actionLabel}
        </button>
      )}
    </div>
  );
}
