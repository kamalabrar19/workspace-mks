import { getInitials } from '../utils/themes.js';

export function Avatar({ user, size = 'sm', className = '' }) {
  if (!user) return null;
  const sizeClass =
    size === 'xs'
      ? 'h-6 w-6 text-[10px]'
      : size === 'md'
        ? 'h-9 w-9 text-xs'
        : 'h-7 w-7 text-[11px]';

  return (
    <span
      title={`${user.displayName} (@${user.username})`}
      style={{ color: '#fff', backgroundColor: user.avatarColor || '#2563eb' }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-white/20 select-none ${sizeClass} ${className}`}
    >
      {getInitials(user.displayName)}
    </span>
  );
}
