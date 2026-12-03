import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { requireAuth } from '../auth.js';

export const PAYMENT_ACCOUNTS = ['Rekening resmi perusahaan (pakai PPN)', 'Rekening lain perusahaan (tanpa PPN)', 'Pribadi Monica'];
const clientFields = ['company_name', 'project_name', 'request_date', 'pic_name', 'pic_phone', 'pic_email', 'proposal_submit_date', 'program_title', 'program_price', 'deal_status', 'project_status', 'payment_status', 'payment_account'];
const associateFields = ['name', 'phone', 'email', 'expertise'];
const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;

export function requireCompanyAccess(req, res, next) {
  if (!req.user.canAccessCompanyMgmt) return res.status(403).json({ error: 'Anda tidak memiliki izin Company Management.' });
  next();
}

function validate(row, clients) {
  if (Object.values(row).some(v => typeof v === 'string' && v.length > 2000)) return 'Teks maksimal 2.000 karakter.';
  const email = clients ? row.pic_email : row.email;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Format email tidak valid.';
  if (!clients) return row.name ? null : 'Nama associate wajib diisi.';
  if (!row.company_name || !row.project_name || !validDate(row.request_date)) return 'Perusahaan, project, dan tanggal request yang valid wajib diisi.';
  if (row.proposal_submit_date && !validDate(row.proposal_submit_date)) return 'Tanggal proposal tidak valid.';
  if (typeof row.program_price !== 'number' || !Number.isFinite(row.program_price) || row.program_price < 0 || row.program_price > Number.MAX_SAFE_INTEGER) return 'Harga program harus angka Rupiah nonnegatif.';
  if (!['PENDING', 'GOAL', 'LOST'].includes(row.deal_status) || !['NOT YET', 'DONE'].includes(row.project_status) || !['WAITING PAYMENT', 'PAID'].includes(row.payment_status)) return 'Status tidak valid.';
  if (row.payment_account && !PAYMENT_ACCOUNTS.includes(row.payment_account)) return 'Rekening pembayaran tidak valid.';
  if (row.deal_status !== 'GOAL' && (row.project_status !== 'NOT YET' || row.payment_status !== 'WAITING PAYMENT')) return 'Tracking project dan pembayaran hanya aktif pada status GOAL.';
  return null;
}

export function createCompanyRouter(db, eventBus) {
  const router = Router();
  router.use(requireAuth(db), requireCompanyAccess);
  router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  for (const resource of ['clients', 'associates']) {
    const clients = resource === 'clients';
    const table = `company_${resource}`;
    const fields = clients ? clientFields : associateFields;
    router.get(`/${resource}`, (req, res) => {
      const q = String(req.query.q || '').toLocaleLowerCase();
      const expertise = String(req.query.expertise || '').toLocaleLowerCase();
      const rows = db.prepare(`SELECT * FROM ${table} ORDER BY updated_at DESC, id`).all().filter(row =>
        fields.some(field => String(row[field]).toLocaleLowerCase().includes(q)) &&
        (clients ? !req.query.status || row.deal_status === req.query.status : row.expertise.toLocaleLowerCase().includes(expertise)));
      res.json({ rows });
    });
    router.get(`/${resource}/:id`, (req, res) => {
      const row = db.prepare(`SELECT * FROM ${table} WHERE id=?`).get(req.params.id);
      if (!row) return res.status(404).json({ error: 'Data tidak ditemukan.' });
      res.json({ row });
    });
    const save = (req, res) => {
      const existing = req.params.id ? db.prepare(`SELECT * FROM ${table} WHERE id=?`).get(req.params.id) : null;
      if (req.params.id && !existing) return res.status(404).json({ error: 'Data tidak ditemukan.' });
      const defaults = Object.fromEntries(fields.map(f => [f, '']));
      if (clients) Object.assign(defaults, { program_price: 0, deal_status: 'PENDING', project_status: 'NOT YET', payment_status: 'WAITING PAYMENT' });
      const row = { ...defaults, ...existing };
      for (const field of fields) {
        if (req.body?.[field] === undefined) continue;
        if (field !== 'program_price' && typeof req.body[field] !== 'string') return res.status(400).json({ error: `${field} harus berupa teks.` });
        row[field] = typeof req.body[field] === 'string' ? req.body[field].trim() : req.body[field];
      }
      const error = validate(row, clients);
      if (error) return res.status(400).json({ error });
      const id = existing?.id || randomUUID();
      const now = new Date().toISOString();
      if (existing) db.prepare(`UPDATE ${table} SET ${fields.map(f => `${f}=?`).join(',')},updated_at=? WHERE id=?`).run(...fields.map(f => row[f]), now, id);
      else db.prepare(`INSERT INTO ${table}(id,${fields.join(',')},created_at,updated_at) VALUES(${Array(fields.length + 3).fill('?').join(',')})`).run(id, ...fields.map(f => row[f]), now, now);
      // Only an invalidation signal is shared; client/PIC/payment data never enters the public stream.
      eventBus.broadcastBoardUpdate('workspace', { type: 'invalidate' });
      res.status(existing ? 200 : 201).json({ row: db.prepare(`SELECT * FROM ${table} WHERE id=?`).get(id) });
    };
    router.post(`/${resource}`, save);
    router.patch(`/${resource}/:id`, save);
    router.delete(`/${resource}/:id`, (req, res) => {
      const result = db.prepare(`DELETE FROM ${table} WHERE id=?`).run(req.params.id);
      if (!result.changes) return res.status(404).json({ error: 'Data tidak ditemukan.' });
      eventBus.broadcastBoardUpdate('workspace', { type: 'invalidate' });
      res.json({ ok: true });
    });
  }
  return router;
}
