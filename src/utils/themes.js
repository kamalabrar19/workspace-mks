export const BOARD_THEMES = {
  ocean: {
    label: 'Samudra',
    gradient: 'bg-gradient-to-br from-sky-700 via-blue-800 to-slate-900',
    swatch: 'from-sky-500 to-blue-700',
  },
  slate: {
    label: 'Arsitektur',
    gradient: 'bg-gradient-to-br from-slate-700 via-slate-800 to-zinc-950',
    swatch: 'from-slate-500 to-slate-800',
  },
  emerald: {
    label: 'Zamrud',
    gradient: 'bg-gradient-to-br from-emerald-700 via-teal-800 to-slate-900',
    swatch: 'from-emerald-500 to-teal-700',
  },
  sunset: {
    label: 'Senja',
    gradient: 'bg-gradient-to-br from-orange-600 via-rose-700 to-slate-900',
    swatch: 'from-orange-500 to-rose-600',
  },
  indigo: {
    label: 'Indigo',
    gradient: 'bg-gradient-to-br from-indigo-700 via-violet-800 to-slate-950',
    swatch: 'from-indigo-500 to-violet-700',
  },
  rose: {
    label: 'Karmijn',
    gradient: 'bg-gradient-to-br from-rose-700 via-pink-800 to-slate-900',
    swatch: 'from-rose-500 to-pink-700',
  },
  amber: {
    label: 'Amber',
    gradient: 'bg-gradient-to-br from-amber-600 via-orange-700 to-stone-900',
    swatch: 'from-amber-500 to-orange-700',
  },
  midnight: {
    label: 'Malam',
    gradient: 'bg-gradient-to-br from-blue-950 via-slate-900 to-black',
    swatch: 'from-blue-800 to-slate-950',
  },
};

export const CARD_COVERS = [
  { key: 'sky', label: 'Biru Langit', className: 'bg-sky-500', hex: '#0ea5e9', isDark: true },
  { key: 'emerald', label: 'Zamrud', className: 'bg-emerald-500', hex: '#10b981', isDark: true },
  { key: 'amber', label: 'Kuning Amber', className: 'bg-amber-500', hex: '#f59e0b', isDark: false },
  { key: 'rose', label: 'Merah Mawar', className: 'bg-rose-500', hex: '#f43f5e', isDark: true },
  { key: 'violet', label: 'Ungu Violet', className: 'bg-violet-500', hex: '#8b5cf6', isDark: true },
  { key: 'slate', label: 'Abu Elegan', className: 'bg-slate-700', hex: '#334155', isDark: true },
  {
    key: 'grad-ocean',
    label: 'Gradien Laut',
    className: 'bg-gradient-to-r from-cyan-500 via-sky-500 to-blue-600',
    isDark: true,
  },
  {
    key: 'grad-sunset',
    label: 'Gradien Senja',
    className: 'bg-gradient-to-r from-orange-500 via-rose-500 to-pink-600',
    isDark: true,
  },
  {
    key: 'grad-aurora',
    label: 'Gradien Aurora',
    className: 'bg-gradient-to-r from-emerald-400 via-teal-500 to-indigo-600',
    isDark: true,
  },
  {
    key: 'grad-berry',
    label: 'Gradien Berry',
    className: 'bg-gradient-to-r from-fuchsia-500 via-purple-600 to-indigo-600',
    isDark: true,
  },
  {
    key: 'grad-gold',
    label: 'Gradien Energi',
    className: 'bg-gradient-to-r from-amber-400 via-orange-500 to-red-500',
    isDark: true,
  },
  {
    key: 'grad-midnight',
    label: 'Gradien Malam',
    className: 'bg-gradient-to-r from-slate-800 via-indigo-900 to-slate-900',
    isDark: true,
  },
];

export const LABEL_COLOR_SWATCHES = [
  { name: 'Hijau', color: '#22c55e' },
  { name: 'Kuning', color: '#eab308' },
  { name: 'Oranye', color: '#f97316' },
  { name: 'Merah', color: '#ef4444' },
  { name: 'Ungu', color: '#a855f7' },
  { name: 'Biru', color: '#3b82f6' },
  { name: 'Cyan', color: '#06b6d4' },
  { name: 'Pink', color: '#ec4899' },
  { name: 'Lime', color: '#84cc16' },
  { name: 'Slate', color: '#64748b' },
];

export function getBoardTheme(key) {
  return BOARD_THEMES[key] || BOARD_THEMES.ocean;
}

export function getLabelTextColor(color) {
  if (!/^#[0-9a-f]{6}$/i.test(color || '')) return '#0f172a';
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255)
    .map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const luminance = rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  return luminance > 0.179 ? '#000000' : '#ffffff';
}

export function getCardCoverInfo(coverColor) {
  if (!coverColor) return null;
  const preset = CARD_COVERS.find((c) => c.key === coverColor || c.hex === coverColor);
  if (preset) return preset;
  return {
    key: coverColor,
    label: 'Kustom',
    className: '',
    style: { background: coverColor },
    isDark: true,
  };
}

export function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function getDueDateStatus(dueDate, dueCompleted) {
  if (!dueDate) return null;
  const parsed = new Date(dueDate);
  if (Number.isNaN(parsed.getTime())) return null;

  const formatted = parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
  });

  if (dueCompleted) {
    return {
      state: 'completed',
      formatted,
      statusText: 'Selesai',
      cardBadgeClass: 'bg-emerald-500 text-white border-emerald-600/40',
      darkBadgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    };
  }

  const diffMs = parsed.getTime() - Date.now();
  if (diffMs < 0) {
    return {
      state: 'overdue',
      formatted,
      statusText: 'Terlewat',
      cardBadgeClass: 'bg-rose-500 text-white border-rose-600/40',
      darkBadgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    };
  }

  if (diffMs <= 24 * 3600 * 1000) {
    return {
      state: 'soon',
      formatted,
      statusText: 'Segera',
      cardBadgeClass: 'bg-amber-400 text-slate-950 border-amber-500/40',
      darkBadgeClass: 'bg-amber-400/20 text-amber-200 border-amber-400/40',
    };
  }

  return {
    state: 'normal',
    formatted,
    statusText: 'Terjadwal',
    cardBadgeClass: 'bg-slate-200/85 text-slate-700 border-slate-300/80',
    darkBadgeClass: 'bg-slate-700/70 text-slate-200 border-slate-600',
  };
}

export function getChecklistSummary(checklists = []) {
  let total = 0;
  let completed = 0;
  for (const cl of checklists) {
    const items = cl.items || [];
    total += items.length;
    for (const item of items) {
      if (item.isCompleted) completed += 1;
    }
  }
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { total, completed, pct, allDone: total > 0 && completed === total };
}

export function formatRelativeTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.round((Date.now() - date.getTime()) / 1000);
  if (diffSec < 45) return 'baru saja';
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHour = Math.round(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
