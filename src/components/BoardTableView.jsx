import { getLabelTextColor } from '../utils/themes.js';
import { Calendar, Check, CheckSquare, MessageSquare } from 'lucide-react';
import { Avatar } from './Avatar.jsx';
import { StickerBadge } from './StickerBadge.jsx';
import { EmptyState } from './EmptyState.jsx';
import {
  getCardCoverInfo,
  getChecklistSummary,
  getDueDateStatus,
} from '../utils/themes.js';

export function BoardTableView({
  lists = [],
  cards = [],
  isFiltered = false,
  onResetFilter,
  onOpenCard,
  onToggleDueCompleted,
  onMoveCardToList,
  onQuickCreateCard,
}) {
  const listById = new Map(lists.map((l) => [l.id, l]));

  if (cards.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        {isFiltered ? (
          <EmptyState
            variant="empty-filter"
            title="Tidak ada card yang cocok"
            description="Coba ubah kata kunci pencarian atau filter anggota dan label."
            actionLabel="Reset Filter"
            onAction={onResetFilter}
          />
        ) : (
          <EmptyState
            variant="empty-board"
            title="Belum ada card di board ini"
            description="Tambahkan tugas pertama Anda untuk melihat daftar ringkas di tampilan tabel."
            actionLabel={lists.length > 0 ? 'Buat Card Pertama' : undefined}
            onAction={lists.length > 0 ? onQuickCreateCard : undefined}
          />
        )}
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto p-4 sm:p-6">
      <div className="mx-auto max-w-6xl overflow-hidden rounded-2xl border border-white/15 bg-slate-950/70 backdrop-blur-md shadow-2xl animate-mks-fade">
        <div className="overflow-x-auto mks-scroll-x">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 bg-black/25 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                <th className="py-3 px-4">Card</th>
                <th className="py-3 px-4">List</th>
                <th className="py-3 px-4">Label</th>
                <th className="py-3 px-4">Anggota</th>
                <th className="py-3 px-4">Tenggat</th>
                <th className="py-3 px-4 text-right">Progres</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-sm text-slate-100">
              {cards.map((card) => {
                const list = listById.get(card.listId);
                const coverInfo = getCardCoverInfo(card.coverColor);
                const due = getDueDateStatus(card.dueDate, card.dueCompleted);
                const cl = getChecklistSummary(card.checklists);
                const labels = card.labels || [];
                const assignees = card.assignees || [];
                const stickers = card.stickers || [];

                return (
                  <tr
                    key={card.id}
                    onClick={() => onOpenCard(card)}
                    className="hover:bg-white/10 transition cursor-pointer group"
                  >
                    <td className="py-3 px-4 min-w-[220px]">
                      <div className="flex items-center gap-2.5">
                        {coverInfo ? (
                          <span
                            data-fixed-colors style={coverInfo.style}
                            className={`h-6 w-2 rounded-full shrink-0 ${coverInfo.className}`}
                          />
                        ) : (
                          <span className="h-6 w-2 rounded-full bg-white/15 shrink-0" />
                        )}
                        <button type="button" onClick={(e) => { e.stopPropagation(); onOpenCard(card); }} className="text-left font-medium text-white group-hover:text-sky-300 transition line-clamp-1">
                          {card.title}
                        </button>
                        {stickers.length > 0 && (
                          <div className="flex items-center -space-x-1 shrink-0">
                            {stickers.slice(0, 3).map((st) => (
                              <StickerBadge
                                key={st.id}
                                sticker={st}
                                size="sm"
                                showTag={false}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <select
                        aria-label={`Pindahkan ${card.title} ke list`}
                        value={card.listId}
                        onChange={(e) => onMoveCardToList?.(card, e.target.value)}
                        className="rounded-lg border border-white/15 bg-slate-900/80 px-2.5 py-1 text-xs font-medium text-slate-100 focus:border-sky-400 focus:outline-none cursor-pointer"
                      >
                        {lists.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.title}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="py-3 px-4">
                      {labels.length > 0 ? (
                        <div className="flex flex-wrap gap-1 max-w-[200px]">
                          {labels.map((lbl) => (
                            <span
                              key={lbl.id}
                              style={{ backgroundColor: lbl.color, color: getLabelTextColor(lbl.color) }}
                              className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold text-white shadow-xs"
                            >
                              {lbl.name || 'Label'}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">-</span>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      {assignees.length > 0 ? (
                        <div className="flex items-center -space-x-1.5">
                          {assignees.slice(0, 4).map((m) => (
                            <Avatar key={m.id} user={m} size="xs" />
                          ))}
                          {assignees.length > 4 && (
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-800 text-[10px] font-bold text-slate-200 ring-2 ring-slate-900">
                              +{assignees.length - 4}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">-</span>
                      )}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      {due ? (
                        <button
                          type="button"
                          onClick={() => onToggleDueCompleted?.(card)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-semibold transition cursor-pointer ${due.darkBadgeClass}`}
                          title="Klik untuk toggle selesai"
                        >
                          <span
                            className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-xs border ${
                              card.dueCompleted
                                ? 'border-emerald-400 bg-emerald-500 text-white'
                                : 'border-current/60'
                            }`}
                          >
                            {card.dueCompleted && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                          </span>
                          <Calendar className="h-3 w-3" />
                          <span>{due.formatted}</span>
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500">-</span>
                      )}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-2 text-xs text-slate-300">
                        {cl.total > 0 && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium ${
                              cl.allDone
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-white/10 text-slate-200'
                            }`}
                          >
                            <CheckSquare className="h-3 w-3" />
                            {cl.completed}/{cl.total}
                          </span>
                        )}
                        {card.commentCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 text-slate-200">
                            <MessageSquare className="h-3 w-3" />
                            {card.commentCount}
                          </span>
                        )}
                        {cl.total === 0 && !card.commentCount && (
                          <span className="text-slate-500">{list?.title ? '-' : '-'}</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
