import {ReportEditor,Engagement} from '../components/ReportEditor.jsx';
import {MarkdownText} from '../components/MarkdownText.jsx';
import {useEffect,useState} from 'react';
import {Navbar} from '../components/Navbar.jsx';
import {useAuth} from '../context/AuthContext.jsx';

async function request(path,body){
 const response=await fetch('/api/'+path,body===undefined?{}:{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw Error(data.error||'Permintaan gagal. Silakan coba lagi.');
 return data;
}
function CardEntries({row}){
 return row?.entries?.length>0&&<div><h3>Ringkasan kartu</h3>{row.entries.map(entry=><article key={entry.id}><strong>{entry.title}</strong><p>{entry.summary}</p><small>{entry.source}</small></article>)}</div>;
}
export function ReportsPage({onNavigate}){
 const {user}=useAuth();
 const owner=user.username==='owner',superAdmin=user.username==='xangabe'&&user.role==='admin';
 const [metrics,setMetrics]=useState({});
 const [day,setDay]=useState(()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta'}).format(new Date()));
 const [rows,setRows]=useState([]),[target,setTarget]=useState(user.id),[draft,setDraft]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[paused,setPaused]=useState(null),[ready,setReady]=useState(false);
 useEffect(()=>{
  let live=true;
  setMetrics({});setReady(false);setRows([]);setDraft('');setMessage('');
  request('reports?day='+day).then(({rows})=>{if(live){setRows(rows);setDraft(rows.find(r=>r.id===target)?.body||'');setMetrics(rows.find(r=>r.id===target)?.metrics||{});setReady(true)}}).catch(e=>{if(live)setMessage(e.message)});
  return ()=>{live=false};
 },[day,target]);
 useEffect(()=>{
  let live=true;
  const refresh=async()=>{
   if(document.hidden)return;
   try{
    const {rows:latest}=await request('reports?day='+day);
    if(live)setRows(latest);
   }catch{}
  };
  const timer=setInterval(refresh,10000);
  const events=new EventSource('/api/home/events');
  events.addEventListener('board_update',refresh);
  events.addEventListener('connected',refresh);
  return ()=>{live=false;clearInterval(timer);events.close()};
 },[day]);
 useEffect(()=>{if(superAdmin)request('system').then(d=>setPaused(d.paused)).catch(e=>setMessage(e.message))},[superAdmin]);
 async function save(e){
  e.preventDefault();setBusy(true);
  try{await request('reports',{day,body:draft,userId:target,metrics});setRows(old=>old.map(r=>r.id===target?{...r,body:draft.trim(),metrics}:r));setMessage('Laporan tersimpan.')}catch(e){setMessage(e.message)}finally{setBusy(false)}
 }
 async function toggle(){
  if(!window.confirm(paused?'Buka kembali workspace untuk tim?':'Shutdown MKS Workspace? Akses operasional tim akan ditutup sampai Anda membukanya kembali.'))return;
  setBusy(true);try{setPaused((await request('system',{paused:!paused})).paused)}catch(e){setMessage(e.message)}finally{setBusy(false)}
 }
 return <div className="ws-shell"><Navbar currentPath="/reports" onNavigate={onNavigate}/><main className="ws-main reports"><div className="ws-heading"><h1>Daily Report</h1><input type="date" aria-label="Tanggal laporan" disabled={busy} value={day} onChange={e=>{if(e.target.value)setDay(e.target.value)}}/></div>
 {(owner||superAdmin)&&<section><h2>Monitoring tim</h2><p>{rows.filter(r=>r.body||r.entries?.length).length} dari {rows.length} pengguna sudah mengisi laporan.</p>{rows.map(r=><article key={r.id}><strong>{r.name}</strong><small>{r.roles&&' · '+r.roles}</small>{r.body?<div className="report-markdown"><MarkdownText content={r.body}/></div>:!r.entries?.length&&<p>Belum mengisi laporan</p>}<CardEntries row={r}/><Engagement values={r.metrics}/></article>)}</section>}
 {!owner&&<form onSubmit={save}><h2>Laporan harian</h2>{superAdmin&&<label>Pengguna<select disabled={busy} value={target} onChange={e=>setTarget(e.target.value)}>{rows.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>}<p>{rows.find(r=>r.id===target)?.roles}</p>{!superAdmin&&<CardEntries row={rows.find(r=>r.id===target)}/>}<ReportEditor text={draft} setText={setDraft} values={metrics} setValues={setMetrics} disabled={!ready||busy}/><button disabled={busy||!ready||!draft.trim()}>Simpan laporan</button></form>}
 <p role="status">{message}</p>{superAdmin&&<section><h2>Kontrol sistem</h2><p>Status workspace · {paused===null?'Memuat':paused?'Ditutup':'Aktif'}</p><button disabled={busy||paused===null} onClick={toggle}>{paused?'Aktifkan kembali':'Shutdown workspace'}</button></section>}</main></div>
}
