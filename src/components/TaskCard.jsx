import { getLabelTextColor } from '../utils/themes.js';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AlignLeft, Check, CheckSquare, Clock, MessageSquare } from 'lucide-react';
import { Avatar } from './Avatar.jsx';
import { StickerBadge } from './StickerBadge.jsx';
import {
  getCardCoverInfo,
  getChecklistSummary,
  getDueDateStatus,
} from '../utils/themes.js';

export function TaskCard({
  card,
  onOpen,
  onToggleDueCompleted,
  showLabelText = false,
  onToggleLabelDisplay,
  isOverlay = false,
  dragDisabled = false,
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    data: {
      type: 'card',
      card,
    },
    disabled: isOverlay || dragDisabled,
  });

  const style = isOverlay
    ? undefined
    : {
        transform: CSS.Transform.toString(transform),
        transition,
      };

  if (isDragging) {
    return (
      <div
        ref={setNodeRef}
        style={style}
        className="rounded-xl border-2 border-dashed border-sky-400/75 bg-sky-100/45 backdrop-blur-xs p-3 min-h-[60px] opacity-65 transition-all"
      />
    );
  }

  const hasDescription = Boolean(card.description && card.description.trim().length > 0);
  const assignees = card.assignees || [];
  const stickers = card.stickers || [];
  const labels = card.labels || [];
  const coverInfo = getCardCoverInfo(card.coverColor);
  const isFullCover = Boolean(coverInfo && card.coverMode === 'full');
  const isHalfCover = Boolean(coverInfo && card.coverMode !== 'full');
  const due = getDueDateStatus(card.dueDate, card.dueCompleted);
  const checklistSummary = getChecklistSummary(card.checklists);
  const commentCount = Number(card.commentCount || 0);

  const hasFooterBadges =
    due ||
    hasDescription ||
    checklistSummary.total > 0 ||
    commentCount > 0 ||
    assignees.length > 0;

  const fullCoverTextDark = isFullCover && !coverInfo.isDark;

  return (
    <div
      ref={setNodeRef}
      style={{
        ...style,
        ...(isFullCover && coverInfo?.style ? coverInfo.style : {}),
      }}
      {...attributes}
      {...listeners}
      aria-label={`Geser card: ${card.title}. Tekan Enter untuk membuka, spasi untuk menggeser.`}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'Enter') { event.preventDefault(); onOpen?.(card); }
        else listeners?.onKeyDown?.(event);
      }}
      onClick={() => onOpen?.(card)}
      data-fixed-colors={isFullCover || undefined}
      className={`mks-task-card group relative rounded-xl transition-all cursor-pointer select-none overflow-visible ${
        isFullCover
          ? `${coverInfo.className} ${
              fullCoverTextDark ? 'text-slate-950' : 'text-white'
            } shadow-md border border-white/25 hover:brightness-105`
          : 'bg-white text-slate-800 shadow-xs border border-slate-200/90 hover:border-sky-400 hover:shadow-md'
      } ${
        isOverlay
          ? 'rotate-2 scale-105 shadow-2xl ring-2 ring-sky-400/90 cursor-grabbing'
          : ''
      }`}
    >
      {/* Half-Cover Banner */}
      {isHalfCover && (
        <div
          data-fixed-colors
          style={coverInfo.style}
          className={`h-8 w-full rounded-t-[11px] ${coverInfo.className}`}
        />
      )}

      {/* Mounted Fun Stickers */}
      {stickers.length > 0 && (
        <div className="absolute -top-1 right-1.5 z-10 h-8 w-24 pointer-events-none">
          {stickers.slice(0, 3).map((st) => (
            <span key={st.id} className="absolute" style={{ left: `${st.x ?? 80}%`, top: `${st.y ?? 8}%`, transform: 'translate(-50%, -20%)' }}>
              <StickerBadge sticker={st} size="sm" showTag={false} />
            </span>
          ))}
        </div>
      )}

      <div className={`p-3 ${isFullCover ? 'pt-4' : ''}`}>
        {/* Color Labels (click to toggle bar vs named pills like Trello) */}
        {labels.length > 0 && (
          <div
            role="button"
            tabIndex={0}
            aria-label={showLabelText ? 'Ringkas label' : 'Tampilkan nama label'}
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onToggleLabelDisplay?.(); }
            }}
            onClick={(e) => {
              e.stopPropagation();
              onToggleLabelDisplay?.();
            }}
            title={showLabelText ? 'Klik untuk ringkas label' : 'Klik untuk tampilkan nama label'}
            className={`mb-2 flex flex-wrap gap-1 ${
              stickers.length > 0 && !isHalfCover ? 'pr-14' : ''
            }`}
          >
            {labels.map((lbl) =>
              showLabelText ? (
                <span
                  key={lbl.id}
                  style={{ backgroundColor: lbl.color, color: getLabelTextColor(lbl.color) }}
                  className="inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold text-white shadow-xs transition-all hover:brightness-110"
                >
                  {lbl.name || 'Label'}
                </span>
              ) : (
                <span
                  key={lbl.id}
                  style={{ backgroundColor: lbl.color, color: getLabelTextColor(lbl.color) }}
                  className="inline-block h-2 w-9 rounded-full shadow-xs transition-all hover:brightness-110"
                />
              )
            )}
          </div>
        )}

        {/* Title */}
        <div
          className={`text-sm font-semibold leading-snug break-words ${
            stickers.length > 0 && labels.length === 0 && !isHalfCover ? 'pr-14' : ''
          } ${
            isFullCover
              ? fullCoverTextDark
                ? 'text-slate-950 text-base font-bold'
                : 'text-white text-base font-bold drop-shadow-xs'
              : 'text-slate-800'
          }`}
        >
          {card.title}
        </div>

        {/* Footer Badges & Assignees */}
        {hasFooterBadges && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {due && (
                <button
                  type="button"
                  aria-pressed={Boolean(card.dueCompleted)}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleDueCompleted?.(card);
                  }}
                  title={`Tenggat: ${due.statusText} (klik untuk ubah status)`}
                  className={`group/due inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-semibold transition cursor-pointer ${due.cardBadgeClass}`}
                >
                  <Clock className="h-3 w-3 group-hover/due:hidden" />
                  <span
                    className={`hidden group-hover/due:inline-flex h-3 w-3 items-center justify-center rounded-xs border ${
                      card.dueCompleted
                        ? 'border-white bg-white/25'
                        : 'border-current/70'
                    }`}
                  >
                    {card.dueCompleted && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                  </span>
                  <span>{due.formatted}</span>
                </button>
              )}

              {hasDescription && (
                <span
                  title="Memiliki deskripsi"
                  className={`inline-flex items-center rounded-md px-1 py-0.5 ${
                    isFullCover
                      ? fullCoverTextDark
                        ? 'text-slate-800/80'
                        : 'text-white/85'
                      : 'text-slate-400'
                  }`}
                >
                  <AlignLeft className="h-3.5 w-3.5" />
                </span>
              )}

              {checklistSummary.total > 0 && (
                <div className="flex flex-col gap-1">
                  <span
                    title="Checklist"
                    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                      checklistSummary.allDone
                        ? 'bg-emerald-500 text-white'
                        : isFullCover
                          ? 'bg-black/25 text-white'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <CheckSquare className="h-3 w-3" />
                    <span>
                      {checklistSummary.completed}/{checklistSummary.total}
                    </span>
                  </span>
                  <div
                    role="progressbar"
                    aria-label="Checklist progres"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={checklistSummary.pct}
                    className={`h-1 w-16 overflow-hidden rounded-full ${
                      isFullCover ? 'bg-white/20' : 'bg-slate-200/60'
                    }`}
                  >
                    <div
                      style={{ width: `${checklistSummary.pct}%` }}
                      className={`h-full rounded-full transition-all duration-300 ${
                        checklistSummary.allDone ? 'bg-emerald-500' : 'bg-sky-500'
                      }`}
                    />
                  </div>
                </div>
              )}

              {commentCount > 0 && (
                <span
                  title={`${commentCount} komentar`}
                  className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                    isFullCover
                      ? 'bg-black/25 text-white'
                      : 'text-slate-500'
                  }`}
                >
                  <MessageSquare className="h-3 w-3" />
                  <span>{commentCount}</span>
                </span>
              )}
            </div>

            {assignees.length > 0 && (
              <div className="flex items-center -space-x-1.5 ml-auto">
                {assignees.slice(0, 4).map((member) => (
                  <Avatar key={member.id} user={member} size="xs" />
                ))}
                {assignees.length > 4 && (
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700 ring-2 ring-white">
                    +{assignees.length - 4}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
