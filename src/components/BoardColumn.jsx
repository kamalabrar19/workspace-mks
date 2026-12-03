import { useEffect, useRef, useState } from 'react';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, MoreHorizontal, Plus, Trash2, X } from 'lucide-react';
import { TaskCard } from './TaskCard.jsx';

export function BoardColumn({
  list,
  cards,
  onAddCard,
  onRenameList,
  onToggleReportTrigger,
  readOnly = false,
  onArchiveList,
  onOpenCard,
  onToggleDueCompleted,
  showLabelText = false,
  onToggleLabelDisplay,
  quickAddSignal = 0,
  dragDisabled = false,
  isOverlay = false,
}) {
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(list.title);
  const [menuOpen, setMenuOpen] = useState(false);

  const [addingCard, setAddingCard] = useState(false);
  const [newCardTitle, setNewCardTitle] = useState('');
  const [submittingCard, setSubmittingCard] = useState(false);
  const lastSignalRef = useRef(0);

  useEffect(() => {
    if (quickAddSignal && quickAddSignal !== lastSignalRef.current) {
      lastSignalRef.current = quickAddSignal;
      setAddingCard(true);
    }
  }, [quickAddSignal]);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: list.id,
    data: {
      type: 'list',
      list,
    },
    disabled: isOverlay || dragDisabled || readOnly,
  });

  const style = isOverlay
    ? undefined
    : {
        transform: CSS.Translate.toString(transform),
        transition,
      };

  async function commitRename() {
    setEditingTitle(false);
    const trimmed = titleDraft.trim();
    if (!trimmed || trimmed === list.title) {
      setTitleDraft(list.title);
      return;
    }
    await onRenameList(list.id, trimmed);
  }

  async function handleCreateCard(e) {
    e?.preventDefault();
    const trimmed = newCardTitle.trim();
    if (!trimmed || submittingCard) return;
    setSubmittingCard(true);
    try {
      const saved = await onAddCard(list.id, trimmed);
      if (saved !== false) setNewCardTitle('');
    } finally {
      setSubmittingCard(false);
    }
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`mks-board-column flex max-h-full w-76 shrink-0 flex-col rounded-2xl bg-slate-100/95 text-slate-800 shadow-lg backdrop-blur-xs border border-white/60 transition-opacity ${
        isDragging ? 'opacity-40 ring-2 ring-dashed ring-white/70' : ''
      } ${isOverlay ? 'rotate-1 scale-[1.02] shadow-2xl ring-2 ring-sky-400' : ''}`}
    >
      {/* List Header */}
      <div className="flex items-center justify-between gap-1.5 px-3 pt-3 pb-2 relative">
        <button
          type="button"
          {...attributes}
          {...listeners}
          title="Geser untuk ubah urutan list"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/80 hover:text-slate-600 cursor-grab active:cursor-grabbing shrink-0"
        >
          <GripVertical className="h-4 w-4" />
        </button>

        {editingTitle ? (
          <input
            type="text"
            autoFocus
            maxLength={80}
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename();
              if (e.key === 'Escape') {
                setTitleDraft(list.title);
                setEditingTitle(false);
              }
            }}
            className="flex-1 rounded-lg border border-sky-500 bg-white px-2 py-1 text-sm font-bold text-slate-900 focus:outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              if (readOnly) return;
              setTitleDraft(list.title);
              setEditingTitle(true);
            }}
            className="flex-1 text-left px-1.5 py-1 rounded-lg text-sm font-bold text-slate-800 hover:bg-slate-200/70 truncate cursor-text"
          >
            {list.title}
          </button>
        )}

        <span className="rounded-full bg-slate-200/90 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
          {list.isReportTrigger ? 'Laporan · ' : ''}{cards.length}
        </span>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/80 hover:text-slate-800 cursor-pointer"
            title="Opsi list"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
          {!readOnly && menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 top-8 z-20 w-44 rounded-xl border border-slate-200 bg-white py-1 shadow-xl animate-mks-popover">
                <button type="button" className="w-full px-3 py-2 text-left text-xs text-sky-700 hover:bg-sky-50" onClick={() => { setMenuOpen(false); onToggleReportTrigger?.(list.id, !list.isReportTrigger); }}>{list.isReportTrigger ? 'Nonaktifkan' : 'Aktifkan'} pemicu Daily Report</button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onArchiveList(list.id);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Arsipkan list ini
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Cards Container */}
      <div className="mks-scroll-y flex-1 overflow-y-auto px-2.5 pb-1 pt-1 space-y-2.5 min-h-[24px]">
        <SortableContext items={cards.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          {cards.map((card) => (
            <TaskCard
              key={card.id}
              card={card}
              onOpen={onOpenCard}
              onToggleDueCompleted={onToggleDueCompleted}
              showLabelText={showLabelText}
              onToggleLabelDisplay={onToggleLabelDisplay}
              dragDisabled={dragDisabled || isOverlay || readOnly}
            />
          ))}
        </SortableContext>
        {cards.length === 0 && !addingCard && (
          <div className="rounded-xl border border-dashed border-slate-300/80 bg-white/40 py-4 text-center text-xs text-slate-400">
            Seret card ke sini atau tambah baru
          </div>
        )}
      </div>

      {/* Add Card Footer */}
      <div className="p-2.5 pt-1.5" hidden={readOnly}>
        {addingCard ? (
          <form onSubmit={handleCreateCard} className="space-y-2 animate-mks-popover">
            <textarea
              autoFocus
              rows={2}
              maxLength={200}
              value={newCardTitle}
              onChange={(e) => setNewCardTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleCreateCard();
                }
                if (e.key === 'Escape') {
                  setAddingCard(false);
                  setNewCardTitle('');
                }
              }}
              placeholder="Masukkan judul card..."
              className="w-full resize-none rounded-xl border border-slate-300 bg-white p-2.5 text-sm text-slate-800 placeholder-slate-400 shadow-xs focus:border-sky-500 focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={submittingCard || !newCardTitle.trim()}
                className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
              >
                {submittingCard ? 'Menyimpan...' : 'Tambah Card'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingCard(false);
                  setNewCardTitle('');
                }}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAddingCard(true)}
            className="flex w-full items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200/80 hover:text-slate-900 transition cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Tambah card
          </button>
        )}
      </div>
    </div>
  );
}
