export const STICKER_CATALOG = [
  { type: 'ship-it', label: 'Ship It', emoji: '\u{1F680}', bg: '#0ea5e9', accent: '#bae6fd', tag: 'SHIP!' },
  { type: 'on-fire', label: 'On Fire', emoji: '\u{1F525}', bg: '#f97316', accent: '#fed7aa', tag: 'HOT!' },
  { type: 'done', label: 'Done!', emoji: '\u{1F389}', bg: '#10b981', accent: '#a7f3d0', tag: 'DONE!' },
  { type: 'reviewing', label: 'Reviewing', emoji: '\u{1F440}', bg: '#6366f1', accent: '#c7d2fe', tag: 'REVIEW' },
  { type: 'bug', label: 'Bug', emoji: '\u{1F41B}', bg: '#ef4444', accent: '#fecaca', tag: 'BUG' },
  { type: 'love-it', label: 'Love It', emoji: '\u{2764}\u{FE0F}', bg: '#ec4899', accent: '#fbcfe8', tag: 'LOVE' },
  { type: 'urgent', label: 'Urgent', emoji: '\u{26A1}', bg: '#eab308', accent: '#fef08a', tag: 'URGENT' },
  { type: 'idea', label: 'Idea', emoji: '\u{1F4A1}', bg: '#8b5cf6', accent: '#ddd6fe', tag: 'IDEA' },
  { type: 'good-job', label: 'Good Job', emoji: '\u{1F44F}', bg: '#14b8a6', accent: '#99f6e4', tag: 'NICE!' },
  { type: 'need-coffee', label: 'Need Coffee', emoji: '\u{2615}', bg: '#92400e', accent: '#fde68a', tag: 'KOPI' },
];

export function getStickerMeta(type) {
  return STICKER_CATALOG.find((s) => s.type === type) || STICKER_CATALOG[0];
}

function StickerSvgArtwork({ type }) {
  switch (type) {
    case 'ship-it':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#0284c7" />
          <path d="M20 7c5 4 7 10 7 15l-7 4-7-4c0-5 2-11 7-15Z" fill="#fff" />
          <circle cx="20" cy="17" r="3" fill="#0284c7" />
          <path d="M13 21l-4 4 4 1v-5Zm14 0l4 4-4 1v-5Z" fill="#f97316" />
          <path d="M17 26h6l-3 7-3-7Z" fill="#facc15" />
        </svg>
      );
    case 'on-fire':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#ea580c" />
          <path
            d="M21 7c1 5-3 7-2 11 1 2 4 1 5-2 3 3 4 7 2 11-2 4-7 6-11 4-4-2-6-7-4-12 2-5 7-8 10-12Z"
            fill="#fde047"
          />
          <path d="M20 19c2 3 3 6 1 9-2 2-5 1-6-1-1-3 2-6 5-8Z" fill="#fff" />
        </svg>
      );
    case 'done':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#059669" />
          <path
            d="M12 21l5 5 11-12"
            fill="none"
            stroke="#fff"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="11" cy="11" r="2" fill="#fde047" />
          <circle cx="30" cy="28" r="2" fill="#fde047" />
          <circle cx="29" cy="10" r="1.5" fill="#a7f3d0" />
        </svg>
      );
    case 'reviewing':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#4f46e5" />
          <ellipse cx="14.5" cy="20" rx="5" ry="6.5" fill="#fff" />
          <ellipse cx="25.5" cy="20" rx="5" ry="6.5" fill="#fff" />
          <circle cx="16" cy="20.5" r="2.6" fill="#0f172a" />
          <circle cx="27" cy="20.5" r="2.6" fill="#0f172a" />
          <circle cx="16.8" cy="19.5" r="0.9" fill="#fff" />
          <circle cx="27.8" cy="19.5" r="0.9" fill="#fff" />
        </svg>
      );
    case 'bug':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#dc2626" />
          <ellipse cx="20" cy="22" rx="7" ry="8.5" fill="#fecaca" />
          <circle cx="20" cy="14" r="4" fill="#0f172a" />
          <line x1="20" y1="15" x2="20" y2="30" stroke="#0f172a" strokeWidth="1.6" />
          <circle cx="17" cy="21" r="1.4" fill="#0f172a" />
          <circle cx="23" cy="24" r="1.4" fill="#0f172a" />
          <path d="M12 17l-3-2M12 22l-4 0M12 27l-3 2M28 17l3-2M28 22l4 0M28 27l3 2" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'love-it':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#db2777" />
          <path
            d="M20 30s-9-5.8-9-12.3C11 14 13.8 11.5 16.8 11.5c1.8 0 3.2 1 3.2 2.2 0-1.2 1.4-2.2 3.2-2.2 3 0 5.8 2.5 5.8 6.2C29 24.2 20 30 20 30Z"
            fill="#fff"
          />
        </svg>
      );
    case 'urgent':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#ca8a04" />
          <path d="M22 7L12 22h7l-2 11 11-16h-7l1-10Z" fill="#fef08a" stroke="#fff" strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      );
    case 'idea':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#7c3aed" />
          <path d="M20 9a7 7 0 0 0-4.2 12.6c.7.6 1.2 1.4 1.2 2.4h6c0-1 .5-1.8 1.2-2.4A7 7 0 0 0 20 9Z" fill="#fde047" />
          <rect x="17" y="25.5" width="6" height="2.4" rx="1" fill="#fff" />
          <rect x="18" y="29" width="4" height="2" rx="1" fill="#ddd6fe" />
        </svg>
      );
    case 'good-job':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#0d9488" />
          <path
            d="M20 9l3.1 6.3 7 1-5 4.9 1.2 6.9-6.3-3.3-6.3 3.3 1.2-6.9-5-4.9 7-1L20 9Z"
            fill="#fde047"
            stroke="#fff"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'need-coffee':
    default:
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#78350f" />
          <path d="M11 17h14v7a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6v-7Z" fill="#fef3c7" />
          <path d="M25 18h2.5a2.5 2.5 0 0 1 0 5H25" fill="none" stroke="#fef3c7" strokeWidth="2.2" />
          <path d="M15 11c0 1.5 1.5 2 1.5 3.5M20 10c0 1.5 1.5 2 1.5 3.5" fill="none" stroke="#fde68a" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
  }
}

export function StickerBadge({
  sticker,
  size = 'md',
  interactive = false,
  onClick,
  showTag = true,
}) {
  const meta = getStickerMeta(sticker.type);
  const rot = Number.isFinite(Number(sticker.rotation)) ? Number(sticker.rotation) : -6;
  const dimClass =
    size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-11 w-11' : 'h-8 w-8';

  return (
    <button
      type={interactive ? 'button' : 'button'}
      onClick={onClick}
      disabled={!interactive && !onClick}
      title={`${meta.emoji} ${meta.label}${interactive ? ' (klik untuk hapus)' : ''}`}
      style={{ transform: `rotate(${rot}deg)` }}
      className={`relative inline-flex items-center justify-center rounded-full border-[2.5px] border-white bg-white shadow-[0_4px_10px_rgba(15,23,42,0.35)] transition-transform ${dimClass} ${
        onClick ? 'hover:scale-110 active:scale-95 cursor-pointer' : 'pointer-events-none'
      }`}
    >
      <StickerSvgArtwork type={meta.type} />
      {showTag && size !== 'sm' && (
        <span
          style={{ backgroundColor: meta.bg }}
          className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full border border-white px-1.5 py-[0.5px] text-[7px] font-black tracking-wider text-white shadow-xs whitespace-nowrap"
        >
          {meta.tag}
        </span>
      )}
    </button>
  );
}
