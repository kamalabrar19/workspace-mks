import { Router } from 'express';
import { canAccessBoard, getUserFromRequest, requireAuth } from '../auth.js';

const jakartaDay = date => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' }).format(date);
export function createHomeRouter(db, eventBus) {
  const router = Router();
  router.use(requireAuth(db));
  router.get('/events', (req, res) => {
    eventBus.subscribe('workspace', res, () => Boolean(getUserFromRequest(db, req)));
  });
  router.get('/', (req, res) => {
    const today = jakartaDay(new Date());
    const start = new Date(`${today}T00:00:00Z`);
    start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7);
    const weekStart = start.toISOString().slice(0, 10);
    start.setUTCDate(start.getUTCDate() + 6);
    const weekEnd = start.toISOString().slice(0, 10);
    const visibleBoards = new Set(db.prepare('SELECT * FROM boards WHERE is_archived=0').all().filter(b => canAccessBoard(db, b, req.user)).map(b => b.id));
    const assignments = db.prepare('SELECT card_id,user_id FROM card_assignees').all();
    const byCard = new Map();
    for (const a of assignments) { if (!byCard.has(a.card_id)) byCard.set(a.card_id, []); byCard.get(a.card_id).push(a.user_id); }
    const tasks = db.prepare(`SELECT c.*, l.title AS column_title,l.stage,l.is_report_trigger,b.title AS board_title
      FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=c.board_id
      WHERE c.is_archived=0 AND l.is_archived=0 AND b.is_archived=0 ORDER BY c.due_date,c.updated_at`).all()
      .filter(c => visibleBoards.has(c.board_id)).map(c => {
        const done = Boolean(c.due_completed || c.is_report_trigger || ['done', 'daily report'].includes(c.stage));
        const dueDay = c.due_date ? jakartaDay(new Date(c.due_date)) : null;
        const touchedDay = jakartaDay(new Date(c.updated_at));
        const age = Math.floor((Date.now() - Date.parse(c.updated_at)) / 86400000);
        const nearDue = dueDay && dueDay <= jakartaDay(new Date(Date.now() + 2 * 86400000));
        return { id: c.id, title: c.title, boardId: c.board_id, boardTitle: c.board_title, columnTitle: c.column_title,
          dueDay, done, assigneeIds: byCard.get(c.id) || [c.created_by],
          followUp: !done && Boolean(nearDue || (['in progress', 'for review'].includes(c.stage) && age >= 3)),
          daily: dueDay === today || (!dueDay && touchedDay === today),
          weekly: (dueDay >= weekStart && dueDay <= weekEnd) || (touchedDay >= weekStart && touchedDay <= weekEnd) };
      });
    const mine = tasks.filter(c => c.assigneeIds.includes(req.user.id));
    const members = db.prepare("SELECT id,display_name FROM users WHERE is_active=1 AND username!='owner' ORDER BY display_name").all().map(u => {
      const weekly = tasks.filter(c => c.weekly && c.assigneeIds.includes(u.id));
      const completed = weekly.filter(c => c.done).length;
      return { id: u.id, name: u.display_name, total: weekly.length, completed, progress: weekly.length ? Math.round(completed / weekly.length * 100) : 0 };
    });
    const calendarEvents = db.prepare('SELECT id,date,start,end,name,mode FROM calendar_events WHERE date=? ORDER BY start,name').all(today).map(e=>({ id:e.id, title:e.name, date:e.date, start:e.start, end:e.end, mode:e.mode }));
    res.set('Cache-Control' , 'no-store').json({ calendarEvents, today, weekStart, weekEnd, daily: mine.filter(c => c.daily), weekly: mine.filter(c => c.weekly), followUp: mine.filter(c => c.followUp), members });
  });
  return router;
}
