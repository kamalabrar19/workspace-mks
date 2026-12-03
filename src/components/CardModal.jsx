import { getLabelTextColor } from '../utils/themes.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlignLeft,
  ArrowRightLeft,
  Calendar,
  Check,
  CreditCard,
  Palette,
  Sparkles,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { getCardCoverInfo, getDueDateStatus } from '../utils/themes.js';
import { Avatar } from './Avatar.jsx';
import { MarkdownText } from './MarkdownText.jsx';
import { StickerBadge } from './StickerBadge.jsx';
import { StickerPicker } from './StickerPicker.jsx';
import { CoverPicker } from './CoverPicker.jsx';
import { LabelPicker } from './LabelPicker.jsx';
import { ChecklistSection } from './ChecklistSection.jsx';
import { CardComments } from './CardComments.jsx';

function toLocalDateInput(isoString) {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function CardModal({
  card,
  detailRevision = 0,
  lists,
  cardsByList,
  boardLabels = [],
  assignableUsers,
  onClose,
  onCardUpdated,
  onCardMoved,
  onCardDeleted,
  onBoardLabelsChanged,
}) {
  const { user } = useAuth();
  const [title, setTitle] = useState(card.title);
  const [description, setDescription] = useState(card.description || '');
  const [editingDesc, setEditingDesc] = useState(false);
  const [selectedListId, setSelectedListId] = useState(card.listId);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  // Popover drawers in sidebar
  const [openDrawer, setOpenDrawer] = useState(null); // 'labels' | 'cover' | 'stickers' | 'due' | null
  const [dueInput, setDueInput] = useState(() => toLocalDateInput(card.dueDate));

  // Detailed comments + card activities
  const [comments, setComments] = useState([]);
  const [activities, setActivities] = useState([]);
  const dialogRef = useRef(null);

  useEffect(() => {
    const previous = document.activeElement;
    dialogRef.current?.focus();
    return () => previous?.focus?.();
  }, []);

  useEffect(() => {
    setTitle(card.title);
    setDescription(card.description || '');
    setSelectedListId(card.listId);
    setDueInput(toLocalDateInput(card.dueDate));
  }, [card.id, card.title, card.description, card.listId, card.dueDate]);

  const loadDetails = useCallback(async () => {
    try {
      const res = await api.cards.get(card.id);
      setComments(res.comments || []);
      setActivities(res.activities || []);
    } catch (err) {
      setError(err.message);
    }
  }, [card.id]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails, detailRevision, card.updatedAt]);

  const currentList = lists.find((l) => l.id === card.listId);
  const assigneeIds = new Set((card.assignees || []).map((a) => a.id));
  const coverInfo = getCardCoverInfo(card.coverColor);
  const due = getDueDateStatus(card.dueDate, card.dueCompleted);
  const cardLabels = card.labels || [];
  const stickers = card.stickers || [];

  async function saveTitle() {
    const trimmed = title.trim();
    if (!trimmed || trimmed === card.title) {
      setTitle(card.title);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const data = await api.cards.update(card.id, { title: trimmed });
      onCardUpdated(data.card);
      loadDetails();
    } catch (err) {
      setError(err.message);
      setTitle(card.title);
    } finally {
      setBusy(false);
    }
  }

  async function saveDescription() {
    setBusy(true);
    setError('');
    try {
      const data = await api.cards.update(card.id, { description });
      onCardUpdated(data.card);
      setEditingDesc(false);
      loadDetails();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleAssignee(userId) {
    const nextIds = new Set(assigneeIds);
    if (nextIds.has(userId)) nextIds.delete(userId);
    else nextIds.add(userId);

    setBusy(true);
    setError('');
    try {
      const data = await api.cards.setAssignees(card.id, [...nextIds]);
      onCardUpdated(data.card);
      loadDetails();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleMoveList(nextListId) {
    setSelectedListId(nextListId);
    if (nextListId === card.listId) return;
    const targetCount = (cardsByList.get(nextListId) || []).length;
    setBusy(true);
    setError('');
    try {
      const data = await api.cards.move(card.id, nextListId, targetCount);
      onCardMoved(data.card);
      loadDetails();
    } catch (err) {
      setError(err.message);
      setSelectedListId(card.listId);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    setBusy(true);
    setError('');
    try {
      await api.cards.remove(card.id);
      onCardDeleted(card.id);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function handleStickersChange(nextStickers) {
    setError('');
    try {
      const data = await api.cards.setStickers(card.id, nextStickers);
      if (data.card) onCardUpdated(data.card);
      loadDetails();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdateCover(payload) {
    setBusy(true);
    setError('');
    try {
      const data = await api.cards.setCover(card.id, payload);
      if (data.card) onCardUpdated(data.card);
      loadDetails();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleCardLabel(labelId) {
    const currentIds = new Set(cardLabels.map((l) => l.id));
    if (currentIds.has(labelId)) currentIds.delete(labelId);
    else currentIds.add(labelId);

    setError('');
    try {
      const data = await api.cards.setLabels(card.id, [...currentIds]);
      if (data.card) onCardUpdated(data.card);
      loadDetails();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateBoardLabel(payload) {
    setError('');
    try {
      const res = await api.labels.create(card.boardId, payload);
      await onBoardLabelsChanged?.();
      if (res.label?.id) {
        const nextIds = [...cardLabels.map((l) => l.id), res.label.id];
        const cardRes = await api.cards.setLabels(card.id, nextIds);
        if (cardRes.card) onCardUpdated(cardRes.card);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdateBoardLabel(labelId, payload) {
    setError('');
    try {
      await api.labels.update(labelId, payload);
      await onBoardLabelsChanged?.();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteBoardLabel(labelId) {
    setError('');
    try {
      await api.labels.remove(labelId);
      await onBoardLabelsChanged?.();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveDueDate(dateStr) {
    setBusy(true);
    setError('');
    try {
      let iso = null;
      if (dateStr) {
        const d = new Date(`${dateStr}T17:00:00`);
        iso = Number.isNaN(d.getTime()) ? new Date(dateStr).toISOString() : d.toISOString();
      }
      const data = await api.cards.setDue(card.id, {
        dueDate: iso,
        ...(iso === null ? { dueCompleted: false } : {}),
      });
      if (data.card) onCardUpdated(data.card);
      setOpenDrawer(null);
      loadDetails();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleDueCompleted() {
    setBusy(true);
    setError('');
    try {
      const data = await api.cards.setDue(card.id, {
        dueCompleted: !card.dueCompleted,
      });
      if (data.card) onCardUpdated(data.card);
      loadDetails();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function applyQuickDueOffset(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    const pad = (n) => String(n).padStart(2, '0');
    const local = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    setDueInput(local);
    handleSaveDueDate(local);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-3 sm:p-6 sm:py-10 backdrop-blur-xs animate-mks-fade"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Detail card: ${card.title}`}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            if (openDrawer) setOpenDrawer(null);
            else onClose();
          }
          if (event.key === 'Tab') {
            const nodes = [...dialogRef.current.querySelectorAll('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]')].filter((el) => el.getClientRects().length);
            const first = nodes[0], last = nodes.at(-1);
            if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) { event.preventDefault(); last?.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
          }
        }}
        className="w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-700/90 bg-slate-900 text-slate-100 shadow-2xl animate-mks-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Optional Card Cover Banner */}
        {coverInfo && (
          <div
            data-fixed-colors style={coverInfo.style}
            className={`relative h-24 w-full ${coverInfo.className} flex items-end justify-between p-4`}
          >
            <span className="rounded-lg bg-black/35 backdrop-blur-xs px-2.5 py-1 text-[11px] font-semibold text-white">
              Cover: {coverInfo.label} ({card.coverMode === 'full' ? 'Full Card' : 'Header'})
            </span>
            <button
              type="button"
              onClick={() => setOpenDrawer(openDrawer === 'cover' ? null : 'cover')}
              className="rounded-lg bg-black/35 hover:bg-black/55 backdrop-blur-xs px-2.5 py-1 text-xs font-medium text-white cursor-pointer"
            >
              Ubah Cover
            </button>
          </div>
        )}

        <div className="p-5 sm:p-6">
          {/* Header / Title & Stickers */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <CreditCard className="h-5 w-5 text-sky-400 mt-1.5 shrink-0" />
              <div className="flex-1 min-w-0">
                <input
                  type="text"
                  maxLength={200}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={saveTitle}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                  }}
                  className="w-full rounded-lg bg-transparent px-2 py-1 -ml-2 text-lg sm:text-xl font-bold text-white hover:bg-slate-800/80 focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <p className="mt-1 text-xs text-slate-400">
                  Di list{' '}
                  <span className="font-semibold text-slate-200">{currentList?.title || '-'}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {stickers.length > 0 && (
                <div className="hidden sm:flex items-center gap-1.5 mr-1">
                  {stickers.map((st) => (
                    <StickerBadge
                      key={st.id}
                      sticker={st}
                      size="md"
                      interactive
                      onClick={() =>
                        handleStickersChange(stickers.filter((item) => item.id !== st.id))
                      }
                    />
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setOpenDrawer(openDrawer === 'stickers' ? null : 'stickers')}
                title="Tambah Stiker Fun"
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                  openDrawer === 'stickers'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                <span className="hidden sm:inline">Stiker</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                title="Tutup (Esc)"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {error && (
            <p className="mt-4 rounded-lg bg-rose-500/15 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          {/* Metadata Strip: Labels + Due Date */}
          {(cardLabels.length > 0 || due) && (
            <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-slate-800 bg-slate-950/50 px-3.5 py-2.5">
              {cardLabels.length > 0 && (
                <div className="space-y-1">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Label
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {cardLabels.map((lbl) => (
                      <button
                        key={lbl.id}
                        type="button"
                        onClick={() => setOpenDrawer('labels')}
                        style={{ backgroundColor: lbl.color, color: getLabelTextColor(lbl.color) }}
                        className="rounded-md px-2.5 py-1 text-xs font-semibold text-white shadow-xs hover:brightness-110 cursor-pointer"
                      >
                        {lbl.name || 'Label'}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {due && (
                <div className="space-y-1">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Tenggat Waktu
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleToggleDueCompleted}
                      className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${due.darkBadgeClass}`}
                    >
                      <span
                        className={`inline-flex h-4 w-4 items-center justify-center rounded border ${
                          card.dueCompleted
                            ? 'border-emerald-400 bg-emerald-500 text-white'
                            : 'border-current/70'
                        }`}
                      >
                        {card.dueCompleted && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <span>
                        {due.formatted} · {due.statusText}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Main Left Column */}
            <div className="md:col-span-2 space-y-6">
              {/* Description with Markdown support */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <AlignLeft className="h-4 w-4 text-slate-400" />
                    Deskripsi (Mendukung Markdown)
                  </div>
                  {!editingDesc && (
                    <button
                      type="button"
                      onClick={() => setEditingDesc(true)}
                      className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-700 cursor-pointer"
                    >
                      Edit
                    </button>
                  )}
                </div>

                {editingDesc ? (
                  <div className="space-y-2">
                    <textarea
                      rows={5}
                      autoFocus
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Gunakan **tebal**, *miring*, `kode`, atau - daftar bullet..."
                      className="w-full rounded-xl border border-slate-700 bg-slate-800 p-3 text-sm text-white placeholder-slate-400 focus:border-sky-500 focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={saveDescription}
                        className="rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
                      >
                        Simpan
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDescription(card.description || '');
                          setEditingDesc(false);
                        }}
                        className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => setEditingDesc(true)}
                    className="min-h-[84px] rounded-xl bg-slate-800/60 p-3.5 hover:bg-slate-800 transition cursor-pointer"
                  >
                    {card.description ? (
                      <MarkdownText content={card.description} />
                    ) : (
                      <span className="text-sm text-slate-400">
                        Belum ada deskripsi. Klik untuk menambahkan catatan dengan format Markdown...
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Checklist Section */}
              <ChecklistSection
                checklists={card.checklists || []}
                onCreateChecklist={async (clTitle) => {
                  const res = await api.checklists.create(card.id, clTitle);
                  if (res.card) onCardUpdated(res.card);
                  loadDetails();
                }}
                onRenameChecklist={async (clId, clTitle) => {
                  const res = await api.checklists.update(clId, clTitle);
                  if (res.card) onCardUpdated(res.card);
                }}
                onDeleteChecklist={async (clId) => {
                  const res = await api.checklists.remove(clId);
                  if (res.card) onCardUpdated(res.card);
                  loadDetails();
                }}
                onAddItem={async (clId, text) => {
                  const res = await api.checklists.addItem(clId, text);
                  if (res.card) onCardUpdated(res.card);
                }}
                onUpdateItem={async (itemId, payload) => {
                  const res = await api.checklists.updateItem(itemId, payload);
                  if (res.card) onCardUpdated(res.card);
                  loadDetails();
                }}
                onDeleteItem={async (itemId) => {
                  const res = await api.checklists.removeItem(itemId);
                  if (res.card) onCardUpdated(res.card);
                }}
              />

              {/* Comments & Activity Log */}
              <CardComments
                comments={comments}
                activities={activities}
                currentUser={user}
                onCreateComment={async (text) => {
                  const res = await api.comments.create(card.id, text);
                  setComments(res.comments || []);
                  setActivities(res.activities || []);
                  if (res.card) onCardUpdated(res.card);
                }}
                onUpdateComment={async (commentId, text) => {
                  const res = await api.comments.update(commentId, text);
                  setComments(res.comments || []);
                  if (res.card) onCardUpdated(res.card);
                }}
                onDeleteComment={async (commentId) => {
                  const res = await api.comments.remove(commentId);
                  setComments(res.comments || []);
                  if (res.card) onCardUpdated(res.card);
                }}
              />
            </div>

            {/* Sidebar Actions */}
            <div className="space-y-4">
              {/* Feature Buttons */}
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Tambahkan ke Card
                </div>

                <div className="grid grid-cols-2 md:grid-cols-1 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setOpenDrawer(openDrawer === 'labels' ? null : 'labels')}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
                      openDrawer === 'labels'
                        ? 'border-sky-500 bg-sky-500/15 text-white'
                        : 'border-slate-800 bg-slate-800/70 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Tag className="h-3.5 w-3.5 text-emerald-400" />
                    Label Warna
                  </button>

                  <button
                    type="button"
                    onClick={() => setOpenDrawer(openDrawer === 'due' ? null : 'due')}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
                      openDrawer === 'due'
                        ? 'border-sky-500 bg-sky-500/15 text-white'
                        : 'border-slate-800 bg-slate-800/70 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Calendar className="h-3.5 w-3.5 text-amber-300" />
                    Tenggat Waktu
                  </button>

                  <button
                    type="button"
                    onClick={() => setOpenDrawer(openDrawer === 'cover' ? null : 'cover')}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
                      openDrawer === 'cover'
                        ? 'border-sky-500 bg-sky-500/15 text-white'
                        : 'border-slate-800 bg-slate-800/70 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Palette className="h-3.5 w-3.5 text-sky-400" />
                    Cover Kartu
                  </button>

                  <button
                    type="button"
                    onClick={() => setOpenDrawer(openDrawer === 'stickers' ? null : 'stickers')}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
                      openDrawer === 'stickers'
                        ? 'border-sky-500 bg-sky-500/15 text-white'
                        : 'border-slate-800 bg-slate-800/70 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                    Stiker Fun ({stickers.length}/3)
                  </button>
                </div>

                {/* Active Feature Drawer */}
                {openDrawer === 'labels' && (
                  <LabelPicker
                    boardLabels={boardLabels}
                    cardLabels={cardLabels}
                    onToggleCardLabel={handleToggleCardLabel}
                    onCreateBoardLabel={handleCreateBoardLabel}
                    onUpdateBoardLabel={handleUpdateBoardLabel}
                    onDeleteBoardLabel={handleDeleteBoardLabel}
                    disabled={busy}
                    onClose={() => setOpenDrawer(null)}
                  />
                )}

                {openDrawer === 'cover' && (
                  <CoverPicker
                    coverColor={card.coverColor}
                    coverMode={card.coverMode}
                    onUpdate={handleUpdateCover}
                    disabled={busy}
                    onClose={() => setOpenDrawer(null)}
                  />
                )}

                {openDrawer === 'stickers' && (
                  <StickerPicker
                    stickers={stickers}
                    onChange={handleStickersChange}
                    disabled={busy}
                    onClose={() => setOpenDrawer(null)}
                  />
                )}

                {openDrawer === 'due' && (
                  <div className="rounded-xl border border-slate-700 bg-slate-800/95 p-3 shadow-2xl space-y-3 animate-mks-popover">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                        <Calendar className="h-3.5 w-3.5 text-amber-300" />
                        Atur Tenggat Waktu
                      </div>
                      <button
                        type="button"
                        onClick={() => setOpenDrawer(null)}
                        className="rounded-md p-0.5 text-slate-400 hover:bg-slate-700 hover:text-white cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => applyQuickDueOffset(0)}
                        className="rounded-lg bg-slate-900/80 border border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-400 cursor-pointer"
                      >
                        Hari ini
                      </button>
                      <button
                        type="button"
                        onClick={() => applyQuickDueOffset(1)}
                        className="rounded-lg bg-slate-900/80 border border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-400 cursor-pointer"
                      >
                        Besok
                      </button>
                      <button
                        type="button"
                        onClick={() => applyQuickDueOffset(7)}
                        className="rounded-lg bg-slate-900/80 border border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-400 cursor-pointer"
                      >
                        +7 Hari
                      </button>
                    </div>

                    <input
                      aria-label="Tanggal tenggat waktu"
                      type="date"
                      value={dueInput}
                      onChange={(e) => setDueInput(e.target.value)}
                      className="w-full rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                    />

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy || !dueInput}
                        onClick={() => handleSaveDueDate(dueInput)}
                        className="flex-1 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
                      >
                        Simpan
                      </button>
                      {card.dueDate && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setDueInput('');
                            handleSaveDueDate(null);
                          }}
                          className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/25 cursor-pointer"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Assignees */}
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  <Users className="h-3.5 w-3.5" />
                  Anggota Ditugaskan
                </div>
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1 mks-scroll-y">
                  {assignableUsers.map((member) => {
                    const assigned = assigneeIds.has(member.id);
                    return (
                      <button
                        key={member.id}
                        type="button"
                        disabled={busy}
                        onClick={() => toggleAssignee(member.id)}
                        className={`flex w-full items-center justify-between rounded-xl border px-2.5 py-1.5 text-left text-xs transition cursor-pointer ${
                          assigned
                            ? 'border-sky-500/60 bg-sky-500/15 text-white'
                            : 'border-slate-800 bg-slate-800/60 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Avatar user={member} size="xs" />
                          <span className="truncate font-medium">{member.displayName}</span>
                        </span>
                        {assigned && <Check className="h-3.5 w-3.5 text-sky-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Move to list */}
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  <ArrowRightLeft className="h-3.5 w-3.5" />
                  Pindah ke List
                </div>
                <select
                  value={selectedListId}
                  disabled={busy}
                  onChange={(e) => handleMoveList(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-white focus:border-sky-500 focus:outline-none cursor-pointer"
                >
                  {lists.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Delete Card */}
              <div className="pt-2 border-t border-slate-800">
                {confirmDelete ? (
                  <div className="space-y-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3">
                    <p className="text-xs text-rose-200">Hapus card ini secara permanen?</p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleDelete}
                        className="flex-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
                      >
                        Ya, Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="rounded-lg px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus Card
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
