import {useEffect,useState} from 'react';
import {Navbar} from '../components/Navbar.jsx';
import {useAuth} from '../context/AuthContext.jsx';

async function jpeg(file){
 if(!file)return '';
 const bitmap=await createImageBitmap(file);
 const scale=Math.min(1,800/Math.max(bitmap.width,bitmap.height));
 const canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
 canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
 return canvas.toDataURL('image/jpeg',0.78);
}
export function Attendance({onNavigate}){
 const {user}=useAuth(),owner=user.username==='owner';
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta'}).format(new Date());
 const [month,setMonth]=useState(today.slice(0,7)),[monthly,setMonthly]=useState([]);
 const [day,setDay]=useState(today),[rows,setRows]=useState([]),[status,setStatus]=useState('Hadir'),[photo,setPhoto]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[revision,reload]=useState(0);
 useEffect(()=>{let live=true;const load=()=>fetch('/api/team/attendance?day='+day).then(async r=>{if(!r.ok)throw Error();const data=await r.json();if(live)setRows(data.rows)}).catch(()=>{if(live)setMessage('Absensi gagal dimuat.')});load();const events=new EventSource('/api/home/events');events.addEventListener('board_update',load);return()=>{live=false;events.close()}},[day,revision]);
 useEffect(()=>{if(!owner)return;let live=true;const load=()=>fetch('/api/team/attendance/monthly?month='+month).then(async r=>{if(!r.ok)throw Error('Rekap gagal dimuat.');return r.json()}).then(data=>{if(live)setMonthly(data.rows)}).catch(e=>{if(live)setMessage(e.message)});load();const events=new EventSource('/api/home/events');events.addEventListener('board_update',load);return()=>{live=false;events.close()}},[month,revision,owner]);
 async function submit(e){e.preventDefault();setBusy(true);try{let st=status;const r=await fetch('/api/team/attendance',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:st,photo:status==='Hadir'?photo:null})});if(!r.ok){const data=await r.json().catch(()=>({}));throw Error(data.error||'Gagal menyimpan absensi');}const data=await r.json();setPhoto('');setDay(data.day);reload(n=>n+1);setMessage('Absensi tersimpan ('+data.status+').')}catch(e){setMessage(e.message||'Absensi gagal disimpan.')}finally{setBusy(false)}}
 return <div className="ws-shell"><Navbar currentPath="/attendance" onNavigate={onNavigate}/><main className="ws-main reports"><div className="ws-heading"><h1>Absensi</h1><input aria-label="Tanggal absensi" type="date" value={day} onChange={e=>e.target.value&&setDay(e.target.value)}/></div>
 <p>Presensi dibuka mulai 08.00 WIB. Kehadiran mulai pukul 10.00 WIB dicatat sebagai Telat.</p>
 {!owner&&day===today&&rows.length>0&&!rows[0].status&&<form onSubmit={submit}><label>Kehadiran<select value={status} onChange={e=>setStatus(e.target.value)}>{['Hadir','Izin','Sakit'].map(v=><option key={v}>{v}</option>)}</select></label>
 {status==='Hadir'&&<label>Foto kehadiran<input type="file" accept="image/*" capture="user" disabled={busy} onChange={async e=>{setBusy(true);setPhoto('');try{setPhoto(await jpeg(e.target.files[0]))}catch{setMessage('Foto tidak dapat dibaca. Pilih foto lain.')}finally{setBusy(false)}}}/>{photo&&<img width="150" src={photo} alt="Pratinjau foto"/>}</label>}
 <button disabled={busy||(status==='Hadir'&&!photo)}>Kirim absensi</button></form>}
 {owner&&<section><h2>Rekap bulanan</h2><label>Bulan <input type="month" value={month} onChange={e=>e.target.value&&setMonth(e.target.value)}/></label>{monthly.length===0?<p>Belum ada presensi pada bulan ini.</p>:<div style={{overflowX:'auto'}}><table style={{width:'100%',textAlign:'left'}}><thead><tr><th>Nama</th><th>Tanggal</th><th>Status</th><th>Waktu WIB</th></tr></thead><tbody>{monthly.map(r=><tr key={r.username+r.day}><td>{r.name}</td><td>{r.day}</td><td>{r.status}</td><td>{r.recorded?new Date(r.recorded).toLocaleTimeString('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit'}):'—'}</td></tr>)}</tbody></table></div>}</section>}
 <section>{rows.map(r=><article key={r.username}><strong>{r.name}</strong><p><span style={r.status==='Telat'?{color:'#d32f2f'}:r.status==='Hadir'?{color:'#388e3c'}:{fontWeight:'600'}}>{r.status||'Belum absen'}</span> {r.recorded&&new Date(r.recorded).toLocaleTimeString('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit'})}</p>{r.photo&&<img width="180" src={r.photo} alt={'Foto kehadiran '+r.name}/>}</article>)}</section><p role="status">{message}</p></main></div>
}

