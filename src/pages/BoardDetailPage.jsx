import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import {
  ArrowLeft,
  Globe,
  Lock,
  Plus,
  Radio,
  Search,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { BOARD_THEMES, getBoardTheme } from '../utils/themes.js';
import { Navbar } from '../components/Navbar.jsx';
import { BoardColumn } from '../components/BoardColumn.jsx';
import { TaskCard } from '../components/TaskCard.jsx';
import { CardModal } from '../components/CardModal.jsx';
import { BoardMembersModal } from '../components/BoardMembersModal.jsx';
import { BoardTableView } from '../components/BoardTableView.jsx';
import { EmptyState } from '../components/EmptyState.jsx';

export function BoardDetailPage({ boardId, onNavigate }) {
  const { user } = useAuth();
  const [board, setBoard] = useState(null);
  const [lists, setLists] = useState([]);
  const [cards, setCards] = useState([]);
  const [members, setMembers] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [liveConnected, setLiveConnected] = useState(false);

  const [editingBoardTitle, setEditingBoardTitle] = useState(false);
  const [boardTitleDraft, setBoardTitleDraft] = useState('');
  const [addingList, setAddingList] = useState(false);
  const [newListTitle, setNewListTitle] = useState('');
  const [selectedCardId, setSelectedCardId] = useState(null);
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [confirmArchiveBoard, setConfirmArchiveBoard] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterAssigneeId, setFilterAssigneeId] = useState('');
  const [boardLabels, setBoardLabels] = useState([]);
  const [filterLabelId, setFilterLabelId] = useState('');
  const [view, setView] = useState('board');
  const [showLabelText, setShowLabelText] = useState(true);
  const [quickAddSignal, setQuickAddSignal] = useState(0);
  const [toast, setToast] = useState('');
  const [detailRevision, setDetailRevision] = useState(0);
  const searchRef = useRef(null);
  const requestRevision = useRef(0);
  const [, tickClock] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => tickClock((n) => n + 1), 60000);
    return () => clearInterval(timer);
  }, []);

  const updateCard = useCallback((updated) => {
    setCards((prev) => prev.map((c) => c.id === updated.id ? updated : c));
  }, []);

  function resetFilters() {
    setSearchQuery('');
    setFilterAssigneeId('');
    setFilterLabelId('');
  }

  function quickAdd() {
    resetFilters();
    setView('board');
    if (!lists.length) setAddingList(true);
    else setQuickAddSignal((n) => n + 1);
  }

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    function onKey(event) {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === 'Escape') {
        if (activeDrag) return;
        setShowMembersModal(false);
        setConfirmArchiveBoard(false);
        return;
      }
      if (event.target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
      if (selectedCardId || showMembersModal || confirmArchiveBoard) return;
      if (event.key === '/') { event.preventDefault(); searchRef.current?.focus(); }
      if (['n', 'c'].includes(event.key.toLowerCase())) { event.preventDefault(); quickAdd(); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const [activeDrag, setActiveDrag] = useState(null);
  const dragSnapshotRef = useRef(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const applyDetail = useCallback((detail) => {
    setBoard(detail.board);
    setBoardTitleDraft(detail.board.title);
    setLists(detail.lists || []);
    setCards(detail.cards || []);
    setMembers(detail.members || []);
    setBoardLabels(detail.labels || []);
  }, []);

  const loadBoard = useCallback(
    async ({ silent = false } = {}) => {
      const revision = ++requestRevision.current;
      if (!silent) setLoading(true);
      if (!silent) setError('');
      try {
        const [detail, usersRes] = await Promise.all([
          api.boards.get(boardId),
          api.users.list(false),
        ]);
        if (revision !== requestRevision.current) return;
        applyDetail(detail);
        setAllUsers(usersRes.users || []);
      } catch (err) {
        if (revision === requestRevision.current) setError(err.message);
      } finally {
        if (revision === requestRevision.current) setLoading(false);
      }
    },
    [applyDetail, boardId]
  );

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  // Live SSE sync across MKS teammates
  useEffect(() => {
    const es = new EventSource(`/api/boards/${boardId}/events`, { withCredentials: true });
    es.addEventListener('connected', () => {
      setLiveConnected(true);
      loadBoard({ silent: true });
      setDetailRevision((n) => n + 1);
    });
    es.addEventListener('board_update', (evt) => {
      try {
        const payload = JSON.parse(evt.data);
        if (payload.type === 'board_archived') {
          onNavigate('/boards');
          return;
        }
        loadBoard({ silent: true });
        setDetailRevision((n) => n + 1);
        if (payload.actorId !== user?.id) setToast(`${payload.actorName || 'Rekan tim'} ${payload.summary || 'memperbarui board'}`);
      } catch {
        loadBoard({ silent: true });
      }
    });
    es.onerror = () => setLiveConnected(false);

    return () => {
      setLiveConnected(false);
      es.close();
    };
  }, [boardId, loadBoard, onNavigate, user?.id]);

  const canManage = Boolean(
    board && (user?.role === 'admin' || board.createdBy === user?.id)
  );

  const assignableUsers = useMemo(() => {
    if (!board) return [];
    if (board.visibility === 'team') return allUsers;
    const memberIds = new Set(members.map((m) => m.id));
    return allUsers.filter((u) => memberIds.has(u.id) || u.id === board.createdBy);
  }, [allUsers, board, members]);

  const isFiltered = Boolean(searchQuery.trim() || filterAssigneeId || filterLabelId);

  const visibleCardsByList = useMemo(() => {
    const map = new Map();
    for (const l of lists) {
      map.set(l.id, []);
    }
    const q = searchQuery.trim().toLowerCase();
    for (const card of cards) {
      if (q && !`${card.title} ${card.description || ''}`.toLowerCase().includes(q)) continue;
      if (filterLabelId && !(card.labels || []).some((l) => l.id === filterLabelId)) continue;
      if (
        filterAssigneeId &&
        !(card.assignees || []).some((a) => a.id === filterAssigneeId)
      ) {
        continue;
      }
      if (!map.has(card.listId)) map.set(card.listId, []);
      map.get(card.listId).push(card);
    }
    return map;
  }, [cards, filterAssigneeId, filterLabelId, lists, searchQuery]);

  const visibleCards = [...visibleCardsByList.values()].flat();

  async function toggleDue(card) {
    try { updateCard((await api.cards.setDue(card.id, { dueCompleted: !card.dueCompleted })).card); }
    catch (err) { setError(err.message); }
  }

  async function moveFromTable(card, listId) {
    try {
      await api.cards.move(card.id, listId, cards.filter((c) => c.listId === listId).length);
      await loadBoard({ silent: true });
    } catch (err) { setError(err.message); }
  }

  const fullCardsByList = useMemo(() => {
    const map = new Map();
    for (const l of lists) map.set(l.id, []);
    for (const c of cards) {
      if (!map.has(c.listId)) map.set(c.listId, []);
      map.get(c.listId).push(c);
    }
    return map;
  }, [cards, lists]);

  const selectedCard = useMemo(
    () => cards.find((c) => c.id === selectedCardId) || null,
    [cards, selectedCardId]
  );

  async function handleCommitBoardTitle() {
    setEditingBoardTitle(false);
    const trimmed = boardTitleDraft.trim();
    if (!trimmed || !board || trimmed === board.title) {
      setBoardTitleDraft(board?.title || '');
      return;
    }
    try {
      const detail = await api.boards.update(board.id, { title: trimmed });
      applyDetail(detail);
    } catch (err) {
      setError(err.message);
      setBoardTitleDraft(board.title);
    }
  }

  async function handleChangeBackground(bgKey) {
    if (!board || !canManage) return;
    try {
      const detail = await api.boards.update(board.id, { background: bgKey });
      applyDetail(detail);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleToggleStar() {
    if (!board) return;
    setBoard((prev) => ({ ...prev, isStarred: !prev.isStarred }));
    try {
      await api.boards.toggleStar(board.id);
    } catch {
      loadBoard({ silent: true });
    }
  }

  async function handleArchiveBoard() {
    if (!board) return;
    try {
      await api.boards.archive(board.id);
      onNavigate('/boards');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateList(e) {
    e.preventDefault();
    const trimmed = newListTitle.trim();
    if (!trimmed) return;
    try {
      const data = await api.lists.create(board.id, trimmed);
      setLists((prev) => [...prev.filter((l) => l.id !== data.list.id), data.list]);
      setNewListTitle('');
      setAddingList(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRenameList(listId, title) {
    setLists((prev) => prev.map((l) => (l.id === listId ? { ...l, title } : l)));
    try {
      await api.lists.update(listId, { title });
    } catch (err) {
      setError(err.message);
      loadBoard({ silent: true });
    }
  }

  async function handleArchiveList(listId) {
    setLists((prev) => prev.filter((l) => l.id !== listId));
    setCards((prev) => prev.filter((c) => c.listId !== listId));
    try {
      await api.lists.update(listId, { isArchived: true });
    } catch (err) {
      setError(err.message);
      loadBoard({ silent: true });
    }
  }

  async function handleAddCard(listId, title) {
    try {
      const data = await api.cards.create(listId, { title });
      setCards((prev) => [...prev.filter((c) => c.id !== data.card.id), data.card]);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }

  // Drag-and-Drop Handlers
  function handleDragStart(event) {
    if (isFiltered) return;
    const { active } = event;
    dragSnapshotRef.current = { lists: [...lists], cards: [...cards] };
    const type = active.data.current?.type;
    if (type === 'list') {
      const item = lists.find((l) => l.id === active.id);
      if (item) setActiveDrag({ type: 'list', item });
    } else if (type === 'card') {
      const item = cards.find((c) => c.id === active.id);
      if (item) setActiveDrag({ type: 'card', item });
    }
  }

  function handleDragOver(event) {
    if (isFiltered) return;
    const { active, over } = event;
    if (!over || active.data.current?.type !== 'card') return;

    const activeId = active.id;
    const overId = over.id;
    if (activeId === overId) return;

    const overType = over.data.current?.type;
    setCards((prev) => {
      const activeIndex = prev.findIndex((c) => c.id === activeId);
      if (activeIndex === -1) return prev;
      const activeCard = prev[activeIndex];

      let targetListId = activeCard.listId;
      if (overType === 'list') {
        targetListId = overId;
      } else if (overType === 'card') {
        const overCard = prev.find((c) => c.id === overId);
        if (overCard) targetListId = overCard.listId;
      }

      if (activeCard.listId === targetListId) return prev;

      const updated = prev.map((c) =>
        c.id === activeId ? { ...c, listId: targetListId } : c
      );

      if (overType === 'card') {
        const fromIdx = updated.findIndex((c) => c.id === activeId);
        const toIdx = updated.findIndex((c) => c.id === overId);
        if (fromIdx !== -1 && toIdx !== -1) {
          return arrayMove(updated, fromIdx, toIdx);
        }
      }
      return updated;
    });
  }

  async function handleDragEnd(event) {
    const { active, over } = event;
    const snapshot = dragSnapshotRef.current;
    setActiveDrag(null);
    dragSnapshotRef.current = null;

    if (isFiltered || !over) {
      if (snapshot) {
        setLists(snapshot.lists);
        setCards(snapshot.cards);
      }
      return;
    }

    const activeType = active.data.current?.type;

    if (activeType === 'list') {
      const overListId =
        over.data.current?.type === 'list'
          ? over.id
          : cards.find((c) => c.id === over.id)?.listId;

      if (!overListId || overListId === active.id) return;
      const oldIndex = lists.findIndex((l) => l.id === active.id);
      const newIndex = lists.findIndex((l) => l.id === overListId);
      if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return;

      setLists((prev) => arrayMove(prev, oldIndex, newIndex));
      try {
        await api.lists.move(active.id, newIndex);
      } catch (err) {
        setError(err.message);
        if (snapshot) setLists(snapshot.lists);
      }
      return;
    }

    if (activeType === 'card') {
      const overType = over.data.current?.type;
      let nextCards = [...cards];
      const activeIndex = nextCards.findIndex((c) => c.id === active.id);
      if (activeIndex === -1) return;

      let targetListId = nextCards[activeIndex].listId;
      if (overType === 'list') {
        targetListId = over.id;
      } else if (overType === 'card') {
        const overCard = nextCards.find((c) => c.id === over.id);
        if (overCard) {
          targetListId = overCard.listId;
          if (active.id !== over.id) {
            const overIndex = nextCards.findIndex((c) => c.id === over.id);
            nextCards = arrayMove(nextCards, activeIndex, overIndex);
          }
        }
      }

      nextCards = nextCards.map((c) =>
        c.id === active.id ? { ...c, listId: targetListId } : c
      );
      setCards(nextCards);

      const listCards = nextCards.filter((c) => c.listId === targetListId);
      const targetIndex = listCards.findIndex((c) => c.id === active.id);

      const origListCards = snapshot
        ? snapshot.cards.filter((c) => c.listId === targetListId)
        : [];
      const origIndex = origListCards.findIndex((c) => c.id === active.id);
      const origCard = snapshot?.cards.find((c) => c.id === active.id);
      if (origCard && origCard.listId === targetListId && origIndex === targetIndex) {
        return;
      }

      try {
        const res = await api.cards.move(active.id, targetListId, targetIndex);
        setCards((prev) => prev.map((c) => (c.id === active.id ? res.card : c)));
      } catch (err) {
        setError(err.message);
        if (snapshot) setCards(snapshot.cards);
      }
    }
  }

  const theme = getBoardTheme(board?.background);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
        <Navbar onNavigate={onNavigate} currentPath={`/boards/${boardId}`} />
        <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
          Memuat board...
        </div>
      </div>
    );
  }

  if (!board) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
        <Navbar onNavigate={onNavigate} currentPath={`/boards/${boardId}`} />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center max-w-md space-y-4">
            <p className="text-sm text-rose-300">{error || 'Board tidak ditemukan.'}</p>
            <button
              type="button"
              onClick={() => onNavigate('/boards')}
              className="rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
            >
              Kembali ke Workingtree Areas
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`h-screen flex flex-col overflow-hidden workspace-surface`}>
      <Navbar onNavigate={onNavigate} currentPath={`/boards/${boardId}`} transparent />

      {/* Board Sub-header */}
      <div className="shrink-0 border-b border-white/15 bg-black/20 backdrop-blur-md px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('/boards')}
            className="rounded-lg bg-white/10 p-1.5 text-white hover:bg-white/20 transition cursor-pointer"
            title="Kembali ke Workingtree Areas"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          {editingBoardTitle && canManage ? (
            <input
              type="text"
              autoFocus
              maxLength={80}
              value={boardTitleDraft}
              onChange={(e) => setBoardTitleDraft(e.target.value)}
              onBlur={handleCommitBoardTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCommitBoardTitle();
                if (e.key === 'Escape') {
                  setBoardTitleDraft(board.title);
                  setEditingBoardTitle(false);
                }
              }}
              className="rounded-lg border border-sky-400 bg-slate-900 px-2.5 py-1 text-base font-bold text-white focus:outline-none"
            />
          ) : (
            <h1
              onClick={() => canManage && setEditingBoardTitle(true)}
              className={`text-base sm:text-lg font-bold text-white truncate px-1.5 py-0.5 rounded-lg ${
                canManage ? 'hover:bg-white/10 cursor-pointer' : ''
              }`}
            >
              {board.title}
            </h1>
          )}

          <button
            type="button"
            onClick={handleToggleStar}
            className="rounded-lg bg-white/10 p-1.5 text-white hover:bg-white/20 cursor-pointer"
            title={board.isStarred ? 'Hapus bintang' : 'Tandai bintang'}
          >
            <Star
              className={`h-4 w-4 ${board.isStarred ? 'fill-amber-300 text-amber-300' : ''}`}
            />
          </button>

          <button
            type="button"
            onClick={() => setShowMembersModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/20 cursor-pointer"
          >
            {board.visibility === 'private' ? (
              <Lock className="h-3.5 w-3.5 text-amber-300" />
            ) : (
              <Globe className="h-3.5 w-3.5 text-sky-300" />
            )}
            <span className="hidden sm:inline">
              {board.visibility === 'private' ? 'Privat' : 'Tim MKS'}
            </span>
            <Users className="h-3.5 w-3.5 ml-0.5 opacity-80" />
          </button>

          <span
            title={liveConnected ? 'Sinkronisasi live aktif' : 'Menghubungkan sinkronisasi...'}
            className={`hidden md:inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
              liveConnected
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                : 'bg-white/10 text-slate-300'
            }`}
          >
            <Radio className="h-3 w-3" />
            {liveConnected ? 'Live' : 'Offline'}
          </span>
        </div>

        {/* Right Controls: Search, Assignee Filter, Background Swatch, Archive */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-black/20 p-1" aria-label="Tampilan board">
            {[['board', 'Kanban'], ['table', 'Tabel']].map(([key, label]) => (
              <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${view === key ? 'bg-white text-slate-900 shadow-sm' : 'text-white hover:bg-white/15'}`}>{label}</button>
            ))}
          </div>
          <button type="button" onClick={quickAdd} title="Tambah card (N / C)" className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-slate-900 hover:bg-sky-100">+ Card</button>
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-white/60 absolute left-2.5 top-2.5" />
            <input
              type="text"
              ref={searchRef}
              aria-label="Cari card (/)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari card... /"
              className="w-36 sm:w-44 rounded-lg border border-white/15 bg-white/10 pl-8 pr-2.5 py-1.5 text-xs text-white placeholder-white/60 focus:border-white/40 focus:bg-slate-900/60 focus:outline-none"
            />
          </div>

          <select aria-label="Filter label" value={filterLabelId} onChange={(e) => setFilterLabelId(e.target.value)} className="max-w-36 rounded-lg border border-white/15 bg-slate-900/70 px-2.5 py-1.5 text-xs text-white">
            <option value="">Semua label</option>
            {boardLabels.map((label) => <option key={label.id} value={label.id}>{label.name}</option>)}
          </select>

          <select
            value={filterAssigneeId}
            onChange={(e) => setFilterAssigneeId(e.target.value)}
            className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs text-white focus:bg-slate-900 focus:outline-none"
          >
            <option value="" className="bg-slate-900 text-white">
              Semua Anggota
            </option>
            {assignableUsers.map((u) => (
              <option key={u.id} value={u.id} className="bg-slate-900 text-white">
                {u.displayName}
              </option>
            ))}
          </select>

          {isFiltered && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setFilterAssigneeId('');
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-500/25 border border-amber-300/40 px-2.5 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-500/35 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Reset Filter
            </button>
          )}

          {canManage && (
            <div className="hidden lg:flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1">
              {Object.entries(BOARD_THEMES).map(([key, item]) => (
                <button
                  key={key}
                  type="button"
                  title={`Tema ${item.label}`}
                  onClick={() => handleChangeBackground(key)}
                  className={`h-4 w-4 rounded-full bg-gradient-to-br ${item.swatch} cursor-pointer ${
                    board.background === key ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          )}

          {canManage && (
            <button
              type="button"
              onClick={() => setConfirmArchiveBoard(true)}
              title="Arsipkan board"
              className="rounded-lg bg-white/10 p-1.5 text-white/80 hover:bg-rose-500/30 hover:text-white cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="mx-4 mt-2 rounded-xl border border-rose-500/40 bg-rose-950/80 px-4 py-2 text-xs text-rose-200 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {isFiltered && (
        <div className="mx-4 mt-2 rounded-xl border border-amber-400/30 bg-slate-950/50 px-3 py-1.5 text-xs text-amber-200">
          Mode filter aktif — reset filter untuk menggeser urutan list atau card.
          <button type="button" onClick={resetFilters} className="ml-3 underline font-semibold">Reset filter</button>
        </div>
      )}

      {/* Horizontal Kanban Canvas */}
      {view === 'table' ? (
        <BoardTableView lists={lists} cards={visibleCards} isFiltered={isFiltered} onResetFilter={resetFilters} onOpenCard={(c) => setSelectedCardId(c.id)} onToggleDueCompleted={toggleDue} onMoveCardToList={moveFromTable} onQuickCreateCard={quickAdd} />
      ) : <>
      {visibleCards.length === 0 && (
        <div className="px-4 pt-3"><EmptyState variant={isFiltered ? 'empty-filter' : 'empty-board'} title={isFiltered ? 'Belum ketemu yang cocok' : 'Ide besar dimulai dari satu card'} description={isFiltered ? 'Ubah pencarian atau reset filter untuk melihat semua tugas.' : 'Tekan N untuk mulai. Susun tugas, ajak tim, lalu rayakan progresnya.'} actionLabel={isFiltered ? 'Reset filter' : 'Buat card pertama'} onAction={isFiltered ? resetFilters : quickAdd} /></div>
      )}
      <div className="mks-scroll-x flex-1 overflow-x-auto overflow-y-hidden p-4 sm:p-6">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={() => {
            const snapshot = dragSnapshotRef.current;
            if (snapshot) { setLists(snapshot.lists); setCards(snapshot.cards); }
            setActiveDrag(null);
            dragSnapshotRef.current = null;
          }}
        >
          <div className="flex h-full items-start gap-4">
            <SortableContext
              items={lists.map((l) => l.id)}
              strategy={horizontalListSortingStrategy}
            >
              {lists.map((list) => (
                <BoardColumn
                  key={list.id}
                  list={list}
                  cards={visibleCardsByList.get(list.id) || []}
                  onAddCard={handleAddCard}
                  readOnly={user.username === 'owner'}
                  onToggleReportTrigger={async (id, value) => {
                    try { await api.lists.update(id, { isReportTrigger: value }); setLists(prev => prev.map(l => l.id === id ? { ...l, isReportTrigger: value } : l)); } catch (err) { setError(err.message); }
                  }}
                  onRenameList={handleRenameList}
                  onArchiveList={handleArchiveList}
                  onOpenCard={(c) => setSelectedCardId(c.id)}
                  onToggleDueCompleted={toggleDue}
                  showLabelText={showLabelText}
                  onToggleLabelDisplay={() => setShowLabelText((v) => !v)}
                  quickAddSignal={list.id === lists[0]?.id ? quickAddSignal : 0}
                  dragDisabled={isFiltered}
                />
              ))}
            </SortableContext>

            {/* Add List Composer */}
            <div className="w-76 shrink-0">
              {addingList ? (
                <form
                  onSubmit={handleCreateList}
                  className="rounded-2xl bg-slate-100/95 p-3 text-slate-800 shadow-lg space-y-2"
                >
                  <input
                    type="text"
                    autoFocus
                    maxLength={80}
                    value={newListTitle}
                    onChange={(e) => setNewListTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setAddingList(false);
                        setNewListTitle('');
                      }
                    }}
                    placeholder="Masukkan judul list..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
                    >
                      Tambah List
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingList(false);
                        setNewListTitle('');
                      }}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddingList(true)}
                  className="flex w-full items-center gap-2 rounded-2xl border border-white/20 bg-white/15 px-4 py-3 text-sm font-semibold text-white backdrop-blur-xs hover:bg-white/25 transition cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Tambah list lain
                </button>
              )}
            </div>
          </div>

          <DragOverlay>
            {activeDrag?.type === 'card' && (
              <div className="w-72">
                <TaskCard card={activeDrag.item} isOverlay />
              </div>
            )}
            {activeDrag?.type === 'list' && (
              <BoardColumn
                list={activeDrag.item}
                cards={visibleCardsByList.get(activeDrag.item.id) || []}
                isOverlay
              />
            )}
          </DragOverlay>
        </DndContext>
      </div>
      </>}

      {toast && <div role="status" className="fixed bottom-5 right-5 z-40 max-w-sm rounded-2xl border border-white/20 bg-slate-950/95 px-4 py-3 text-sm text-white shadow-2xl animate-mks-toast">{toast}</div>}

      {selectedCard && (
        <CardModal
          key={selectedCard.id}
          card={selectedCard}
          detailRevision={detailRevision}
          boardLabels={boardLabels}
          onBoardLabelsChanged={() => loadBoard({ silent: true })}
          lists={lists}
          cardsByList={fullCardsByList}
          assignableUsers={assignableUsers}
          onClose={() => setSelectedCardId(null)}
          onCardUpdated={updateCard}
          onCardMoved={(moved) =>
            setCards((prev) =>
              prev
                .map((c) => (c.id === moved.id ? moved : c))
                .sort((a, b) => a.position - b.position)
            )
          }
          onCardDeleted={(id) => {
            setCards((prev) => prev.filter((c) => c.id !== id));
            setSelectedCardId(null);
          }}
        />
      )}

      {showMembersModal && (
        <BoardMembersModal
          board={board}
          members={members}
          allUsers={allUsers}
          canManage={canManage}
          onUpdated={applyDetail}
          onClose={() => setShowMembersModal(false)}
        />
      )}

      {confirmArchiveBoard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setConfirmArchiveBoard(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl space-y-4"
          >
            <h3 className="text-base font-bold">Arsipkan Board "{board.title}"?</h3>
            <p className="text-xs text-slate-400">
              Board akan disembunyikan dari daftar workspace tim MKS.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmArchiveBoard(false)}
                className="rounded-xl px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleArchiveBoard}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
              >
                Ya, Arsipkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
