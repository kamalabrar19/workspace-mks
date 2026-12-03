import { useCallback, useEffect, useState } from 'react';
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
  return <div className="min-h-screen bg-slate-950 text-slate-100">
    <Navbar onNavigate={onNavigate} currentPath="/home" />
    <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-8">
      <div><p className="text-sm font-semibold text-sky-400">HOME · MKS WORKSPACE</p><h1 className="mt-2 text-2xl font-bold">Halo, {user.displayName}</h1><p className="mt-2 text-sm text-slate-400">Tugas pribadi dan produktivitas tim · {data?.today || 'Memuat…'}</p></div>
      {error && <p role="alert" className="text-rose-300">{error} <button onClick={load} className="underline">Coba lagi</button></p>}
      {data && <><div className="grid gap-5 lg:grid-cols-3">{[['followUp', 'Pending / Need to Follow Up'], ['daily', 'Daily Task'], ['weekly', 'Weekly Task']].map(([key, title]) => <section key={key} className={`rounded-2xl border bg-slate-900 p-5 ${key === 'followUp' ? 'border-amber-600/50' : 'border-slate-800'}`}>
        <h2 className="mb-4 font-semibold">{title} <span className="text-slate-400">({data[key].length})</span></h2>
        <div className="max-h-96 space-y-3 overflow-y-auto">{!data[key].length ? <p className="text-sm text-slate-400">Tidak ada tugas.</p> : data[key].map(task => <button key={task.id} onClick={() => onNavigate(`/boards/${task.boardId}`)} className="block w-full space-y-1 rounded-xl border border-slate-800 bg-slate-950 p-3 text-left hover:border-sky-600"><p className={task.done ? 'text-emerald-300' : 'text-white'}>{task.done ? '✓ ' : ''}{task.title}</p><p className="text-xs text-slate-400">{task.boardTitle} · {task.columnTitle}</p><p className={`text-xs ${task.followUp ? 'text-amber-300' : 'text-slate-500'}`}>{task.dueDay ? `Tenggat ${task.dueDay}` : 'Tanpa tenggat'}{task.followUp ? ' · Perlu tindak lanjut' : ''}</p></button>)}</div>
      </section>)}</div>
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5"><h2 className="font-semibold">Produktivitas mingguan tim</h2><p className="mt-2 text-xs text-slate-400">{data.weekStart} – {data.weekEnd} (WIB). Tugas dengan tenggat atau aktivitas minggu ini pada board yang dapat Anda akses. Card tanpa assignee dihitung untuk pembuatnya.</p><div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{data.members.map(member => <div key={member.id}><div className="mb-2 flex justify-between gap-2 text-sm"><span>{member.name}</span><span className="text-slate-400">{member.completed}/{member.total} · {member.progress}%</span></div><progress aria-label={`Produktivitas ${member.name}`} value={member.progress} max="100" className="h-2 w-full accent-sky-500" /></div>)}</div></section>
      <p className="text-xs text-slate-500">Daily: tenggat hari ini, atau tanpa tenggat dengan aktivitas hari ini. Follow up: tenggat maksimal dua hari lagi/lewat, atau ON PROGRESS / FOR REVIEW tanpa pembaruan ≥3 hari.</p></>}
    </main>
  </div>;
}
