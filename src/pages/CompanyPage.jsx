import { useCallback, useEffect, useState } from 'react';
import { Navbar } from '../components/Navbar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { request } from '../api/client.js';

const accounts = ['Rekening resmi perusahaan (pakai PPN)', 'Rekening lain perusahaan (tanpa PPN)', 'Pribadi Monica'];
const clientFields = [
  ['company_name', 'Nama perusahaan', 'text', true], ['project_name', 'Nama project', 'text', true],
  ['request_date', 'Tanggal request', 'date', true], ['pic_name', 'Nama PIC'], ['pic_phone', 'Telepon PIC', 'tel'], ['pic_email', 'Email PIC', 'email'],
  ['proposal_submit_date', 'Tanggal submit proposal', 'date'], ['program_title', 'Judul program'], ['program_price', 'Harga program (Rp)', 'number'],
];
const associateFields = [['name', 'Nama lengkap & gelar', 'text', true], ['phone', 'Telepon / WhatsApp', 'tel'], ['email', 'Email', 'email'], ['expertise', 'Bidang keahlian / topik']];
const inputClass = 'w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white';
const buttonClass = 'rounded-lg border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800 disabled:opacity-40';
const money = value => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);

export function CompanyPage({ onNavigate }) {
  const { user } = useAuth();
  const [tab, setTab] = useState('clients');
  const [rows, setRows] = useState([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [denied, setDenied] = useState(false);
  const clients = tab === 'clients';
  const allowed = user.canAccessCompanyMgmt && !denied;
  const load = useCallback(async () => {
    if (!user.canAccessCompanyMgmt) return;
    try {
      const data = await request(`/api/company/${tab}`);
      setRows(data.rows); setDenied(false); setError('');
    } catch (e) {
      setError(e.message);
      if (e.status === 403 || e.status === 401) { setRows([]); setDraft(null); setDenied(true); }
    } finally { setLoading(false); }
  }, [tab, user.canAccessCompanyMgmt]);
  useEffect(() => {
    setRows([]); setLoading(true); load();
    if (!user.canAccessCompanyMgmt) return;
    const events = new EventSource('/api/home/events');
    events.addEventListener('board_update', load);
    events.addEventListener('connected', load);
    return () => events.close();
  }, [load, user.canAccessCompanyMgmt]);
  async function save(e) {
    e.preventDefault(); setSaving(true); setError('');
    try {
      await request(`/api/company/${tab}${draft.id ? '/' + draft.id : ''}`, { method: draft.id ? 'PATCH' : 'POST', body: draft });
      setDraft(null); await load();
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  }
  async function remove(row) {
    if (!window.confirm(`Hapus ${row.company_name || row.name}?`)) return;
    try { await request(`/api/company/${tab}/${row.id}`, { method: 'DELETE' }); await load(); } catch (e) { setError(e.message); }
  }
  async function markPaid(row) {
    setSaving(true);
    try { await request(`/api/company/clients/${row.id}`, { method: 'PATCH', body: { payment_status: 'PAID' } }); await load(); } catch (e) { setError(e.message); } finally { setSaving(false); }
  }
  function field(key, value) { setDraft(prev => ({ ...prev, [key]: value })); }
  const filtered = rows.filter(row => Object.values(row).some(v => String(v).toLowerCase().includes(query.toLowerCase())) && (!filter || (clients ? row.deal_status === filter : row.expertise.toLowerCase().includes(filter.toLowerCase()))));
  return <div className="min-h-screen bg-slate-950 text-slate-100">
    <Navbar onNavigate={onNavigate} currentPath="/company" />
    <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-8">
      <div><h1 className="text-2xl font-bold">Company Management</h1><p className="mt-2 text-sm text-slate-400">Client pipeline dan direktori associate MKS.</p></div>
      {!allowed ? <p role="alert">Anda tidak memiliki izin Company Management.</p> : <>
        <div className="flex flex-wrap gap-3">{[['clients', 'Client & Sales Pipeline'], ['associates', 'Partner / Associate']].map(([key, label]) => <button className={`${buttonClass} ${tab === key ? 'bg-sky-600' : ''}`} key={key} onClick={() => { setTab(key); setFilter(''); setQuery(''); setDraft(null); }}>{label}</button>)}</div>
        <div className="flex flex-wrap gap-3">
          <input className={`${inputClass} max-w-sm`} aria-label="Cari data" placeholder={clients ? 'Cari perusahaan, project, PIC…' : 'Cari nama, kontak, keahlian…'} value={query} onChange={e => setQuery(e.target.value)} />
          {clients ? <select aria-label="Filter status deal" className={`${inputClass} max-w-xs`} value={filter} onChange={e => setFilter(e.target.value)}><option value="">Semua status</option>{['PENDING', 'GOAL', 'LOST'].map(v => <option key={v}>{v}</option>)}</select> : <input className={`${inputClass} max-w-xs`} placeholder="Filter bidang keahlian" aria-label="Filter expertise" value={filter} onChange={e => setFilter(e.target.value)} />}
          <button className={`${buttonClass} bg-sky-600`} onClick={() => setDraft(clients ? { company_name: '', project_name: '', request_date: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' }).format(new Date()), program_price: 0, deal_status: 'PENDING', project_status: 'NOT YET', payment_status: 'WAITING PAYMENT', payment_account: '' } : { name: '', phone: '', email: '', expertise: '' })}>+ {clients ? 'Client / Project' : 'Associate'}</button>
        </div>
        {error && <p role="alert" className="text-rose-300">{error}</p>}
        {loading ? <p>Memuat data…</p> : !filtered.length ? <p className="rounded-xl border border-dashed border-slate-700 p-8 text-slate-400">Belum ada data yang cocok.</p> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{filtered.map(row => <article key={row.id} className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <h2 className="text-lg font-semibold">{row.company_name || row.name}</h2>
          {clients ? <><p>{row.project_name}</p><span className="inline-block rounded-lg bg-sky-500/15 px-2 py-1 text-xs text-sky-200">{row.deal_status}</span><p className="text-sm text-slate-400">Request: {row.request_date} · Proposal: {row.proposal_submit_date || '—'}</p><p>{row.program_title || 'Belum ada program'} · {money(row.program_price)}</p><p className="break-words text-sm text-slate-400">PIC: {row.pic_name || '—'}<br />{row.pic_phone} {row.pic_email}</p>{row.deal_status === 'GOAL' && <div className="rounded-xl bg-slate-950 p-3 text-sm"><p>Project: {row.project_status}</p><p>Pembayaran: {row.payment_status}</p><p className="mt-2 text-slate-400">{row.payment_account || 'Rekening belum dipilih'}</p>{row.payment_status === 'WAITING PAYMENT' && <button disabled={saving} className={`${buttonClass} mt-3 text-emerald-300`} onClick={() => markPaid(row)}>Tandai PAID</button>}</div>}</> : <><p className="text-sky-300">{row.expertise || 'Keahlian belum diisi'}</p><p className="break-words text-sm text-slate-400">{row.phone || '—'}<br />{row.email || '—'}</p></>}
          <div className="flex gap-2"><button className={buttonClass} onClick={() => { setDraft({ ...row }); setError(''); }}>Detail / Edit</button><button className={`${buttonClass} text-rose-300`} onClick={() => remove(row)}>Hapus</button></div>
        </article>)}</div>}
        {draft && <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-4 sm:p-8"><form onSubmit={save} className="mx-auto max-w-3xl space-y-5 rounded-2xl border border-slate-700 bg-slate-900 p-6" role="dialog" aria-modal="true" aria-label={clients ? 'Detail client' : 'Detail associate'}>
          <h2 className="text-xl font-bold">{draft.id ? 'Edit' : 'Tambah'} {clients ? 'Client / Project' : 'Associate'}</h2>
          <div className="grid gap-4 sm:grid-cols-2">{(clients ? clientFields : associateFields).map(([key, label, type = 'text', required]) => <label key={key} className="space-y-1 text-sm text-slate-300"><span>{label}{required ? ' *' : ''}</span><input autoFocus={key === (clients ? 'company_name' : 'name')} className={inputClass} type={type} required={required} maxLength={2000} min={type === 'number' ? 0 : undefined} step={type === 'number' ? 'any' : undefined} value={draft[key] ?? ''} onChange={e => field(key, type === 'number' ? Number(e.target.value) : e.target.value)} /></label>)}</div>
          {clients && <><label className="block space-y-1 text-sm">Status penawaran<select className={inputClass} value={draft.deal_status} onChange={e => setDraft(prev => ({ ...prev, deal_status: e.target.value, ...(e.target.value !== 'GOAL' ? { project_status: 'NOT YET', payment_status: 'WAITING PAYMENT' } : {}) }))}>{['PENDING', 'GOAL', 'LOST'].map(v => <option key={v}>{v}</option>)}</select></label><fieldset disabled={draft.deal_status !== 'GOAL'} className="grid gap-4 rounded-xl border border-slate-700 p-4 disabled:opacity-40 sm:grid-cols-2"><legend className="px-2 text-sm">Tracking project & pembayaran (GOAL)</legend>{[['project_status', 'Status project', ['NOT YET', 'DONE']], ['payment_status', 'Status pembayaran', ['WAITING PAYMENT', 'PAID']], ['payment_account', 'Rekening penerima', ['', ...accounts]]].map(([key, label, options]) => <label className="space-y-1 text-sm" key={key}>{label}<select className={inputClass} value={draft[key]} onChange={e => field(key, e.target.value)}>{options.map(v => <option key={v} value={v}>{v || 'Pilih rekening'}</option>)}</select></label>)}</fieldset></>}
          {error && <p role="alert" className="text-rose-300">{error}</p>}
          <div className="flex justify-end gap-3"><button type="button" className={buttonClass} disabled={saving} onClick={() => setDraft(null)}>Batal</button><button className={`${buttonClass} bg-sky-600`} disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan'}</button></div>
        </form></div>}
      </>}
    </main>
  </div>;
}
