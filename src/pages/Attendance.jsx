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
 const [day,setDay]=useState(today),[rows,setRows]=useState([]),[status,setStatus]=useState('Hadir'),[photo,setPhoto]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[revision,reload]=useState(0);
 useEffect(()=>{let live=true;setRows([]);fetch('/api/team/attendance?day='+day).then(async r=>{if(!r.ok)throw Error();const data=await r.json();if(live)setRows(data.rows)}).catch(()=>{if(live)setMessage('Absensi gagal dimuat.')});return()=>{live=false}},[day,revision]);
 async function submit(e){e.preventDefault();setBusy(true);try{const r=await fetch('/api/team/attendance',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({status,photo:status==='Hadir'?photo:null})});const data=await r.json();if(!r.ok)throw Error(data.error);setPhoto('');setDay(data.day);reload(n=>n+1);setMessage('Absensi tersimpan.')}catch(e){setMessage(e.message||'Absensi gagal disimpan.')}finally{setBusy(false)}}
 return <div className="ws-shell"><Navbar currentPath="/attendance" onNavigate={onNavigate}/><main className="ws-main reports"><div className="ws-heading"><h1>Absensi</h1><input aria-label="Tanggal absensi" type="date" value={day} onChange={e=>e.target.value&&setDay(e.target.value)}/></div>
 {!owner&&day===today&&rows.length>0&&!rows[0].status&&<form onSubmit={submit}><label>Kehadiran<select value={status} onChange={e=>setStatus(e.target.value)}>{['Hadir','Izin','Sakit'].map(v=><option key={v}>{v}</option>)}</select></label>
 {status==='Hadir'&&<label>Foto kehadiran<input type="file" accept="image/*" capture="user" disabled={busy} onChange={async e=>{setBusy(true);setPhoto('');try{setPhoto(await jpeg(e.target.files[0]))}catch{setMessage('Foto tidak dapat dibaca. Pilih foto lain.')}finally{setBusy(false)}}}/>{photo&&<img width="150" src={photo} alt="Pratinjau foto"/>}</label>}
 <button disabled={busy||(status==='Hadir'&&!photo)}>Kirim absensi</button></form>}
 <section>{rows.map(r=><article key={r.username}><strong>{r.name}</strong><p>{r.status||'Belum absen'} {r.recorded&&new Date(r.recorded).toLocaleTimeString('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit'})}</p>{r.photo&&<img width="180" src={r.photo} alt={'Foto kehadiran '+r.name}/>}</article>)}</section><p role="status">{message}</p></main></div>
}

