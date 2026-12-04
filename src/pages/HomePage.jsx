import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, CalendarDays, CheckCheck, Circle, Clock3, Leaf, ListTodo, Sparkles } from 'lucide-react';
import { Navbar } from '../components/Navbar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { request } from '../api/client.js';

export function HomePage({ onNavigate }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try { setData(await request('/api/home')); setError(''); } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => {
    load();
    const events = new EventSource('/api/home/events');
    events.addEventListener('board_update', load);
    events.addEventListener('connected', load);
    const timer = setInterval(load, 60000);
    return () => { events.close(); clearInterval(timer); };
  }, [load]);
  const completed = data?.weekly.filter(task => task.done).length || 0;
  return <div className="min-h-screen bg-slate-950 text-slate-100">
    <Navbar onNavigate={onNavigate} currentPath="/home" />
    <main className="mks-home">
      <div className="mks-home-hero">
        <div><p className="mks-eyebrow"><Sparkles size={14} /> YOUR EVERYDAY WORKSPACE</p><h1 className="mks-home-title">Shaping your human<br /><em>future.</em></h1><p className="mks-home-description">Halo, {user.displayName}. Satu langkah kecil, progres yang berarti.<br />Mari beri ruang untuk hal yang penting hari ini.</p><div className="mks-hero-actions"><button className="mks-primary" onClick={() => onNavigate('/boards')}>Buka Workingtree <ArrowUpRight size={15} /></button><span className="mks-date-chip"><CalendarDays size={14} />{data ? new Date(`${data.today}T12:00:00+07:00`).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric' }) : 'Memuat hari Anda…'}</span></div></div>
        <div className="mks-hero-art" aria-hidden="true"><i className="mks-art-disc" /><i className="mks-art-ring" />{Array.from({ length: 6 }, (_, i) => <i className="mks-art-petal" key={i} />)}<span className="mks-art-tag">Good things take a little focus.</span></div>
      </div>
      {error && <p role="alert" className="text-rose-300">{error} <button onClick={load} className="underline">Coba lagi</button></p>}
      {data && <>
        <div className="mks-home-summary">{[[ListTodo, data.daily.length, 'Tugas hari ini'], [Clock3, data.followUp.length, 'Perlu tindak lanjut'], [CheckCheck, completed, 'Selesai minggu ini']].map(([Icon, value, label]) => <div className="mks-summary-item" key={label}><span><Icon size={18} /></span><div><strong>{value.toString().padStart(2, '0')}</strong><p>{label}</p></div></div>)}</div>
        <div className="mks-section-heading"><h2>Ritme kerja Anda</h2><span>Pelan atau cepat, yang penting bergerak.</span></div>
        <div className="mks-task-grid">{[['daily', 'Daily Task', ListTodo], ['weekly', 'Weekly Task', CalendarDays], ['followUp', 'Need to Follow Up', Clock3]].map(([key, title, Icon]) => <section className="mks-task-panel" key={key}><header><Icon size={15} /><h3>{title}</h3><span>{data[key].length + (key==='daily' ? data.calendarEvents?.length || 0 : 0)}</span></header><div className="mks-task-list">{key==='daily' && data.calendarEvents?.map(event=><button key={'calendar-'+event.id} onClick={()=>onNavigate('/calendar')} className="mks-task-link"><strong>{event.title}</strong><p>Jadwal klien · {event.start}–{event.end} WIB{event.mode?' · '+event.mode:''}</p></button>)}{data[key].length ? data[key].map(task => <button key={task.id} onClick={() => onNavigate(`/boards/${task.boardId}`)} className="mks-task-link"><strong>{task.done ? '✓ ' : ''}{task.title}</strong><p>{task.boardTitle} · {task.columnTitle}</p><small>{task.dueDay ? `Tenggat ${task.dueDay}` : 'Tanpa tenggat'}{task.followUp ? ' · Perlu perhatian' : ''}</small></button>) : !(key==='daily' && data.calendarEvents?.length) && <div className="mks-task-empty">{key === 'followUp' ? <Leaf size={25} strokeWidth={1.2} /> : <Circle size={25} strokeWidth={1.2} />}<p>{key === 'followUp' ? 'Semua tenang. Tidak ada tindak lanjut.' : 'Ruang kosong untuk rencana berikutnya.'}</p></div>}</div></section>)}</div>
        <section className="mks-productivity"><div className="mks-section-heading"><h2>Tumbuh bersama tim</h2><span>{data.weekStart} — {data.weekEnd} · WIB</span></div><p className="mks-home-description">Produktivitas mingguan, satu langkah demi satu langkah.</p><div className="mks-team-progress">{data.members.map(member => <div key={member.id}><div className="mks-member-heading"><strong>{member.name}</strong><span>{member.completed}/{member.total} · {member.progress}%</span></div><progress aria-label={`Produktivitas ${member.name}`} value={member.progress} max="100" className="w-full" /></div>)}</div></section>
        <details className="mks-method"><summary>Tentang ringkasan produktivitas</summary><p>Daily: tenggat hari ini, atau tanpa tenggat dengan aktivitas hari ini. Weekly: tenggat atau aktivitas minggu ini. Follow up: tenggat maksimal dua hari lagi/lewat, atau ON PROGRESS / FOR REVIEW tanpa pembaruan ≥3 hari. Hanya board yang dapat Anda akses; card tanpa assignee dihitung untuk pembuatnya.</p></details>
      </>}
    </main>
  </div>;
}
