import { CalendarGrid } from '../components/CalendarGrid.jsx';
import { useEffect, useState } from 'react';
import { Navbar } from '../components/Navbar.jsx';
import './workspace.css';

const weekdays=['Minggu','Senin','Selasa','Rabu','Kamis',"Jumat",'Sabtu'];
const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const money=n=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n);

function Calendar(){
 const [month,setMonth]=useState(new Date()),[events,setEvents]=useState({}),[status,setStatus]=useState('Memuat jadwal…');
 const [draft,setDraft]=useState(null),[busy,setBusy]=useState(false);
 async function refresh(){const r=await fetch('/api/calendar');if(!r.ok)throw Error('Jadwal gagal dimuat.');const grouped={};for(const e of await r.json())(grouped[e.date]??=[]).push(e);setEvents(grouped);setStatus('')}
 useEffect(()=>{refresh().catch(e=>setStatus(e.message));const stream=new EventSource('/api/home/events');stream.addEventListener('board_update',()=>refresh().catch(e=>setStatus(e.message)));return()=>stream.close()},[]);
 function add(date){setDraft({date,start:'09:00',end:'10:00',name:'',mode:''})}
 async function submit(remove=false, target=draft){
   if(busy || (remove && !window.confirm('Hapus jadwal '+target.name+' pada '+target.date+' pukul '+target.start+'?')))return;
   setBusy(true);
   try{
     const r=await fetch('/api/calendar'+(target.id?'/'+target.id:''),{method:remove?'DELETE':target.id?'PUT':'POST',headers:{'Content-Type':'application/json'},body:remove?undefined:JSON.stringify(target)});
     if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Jadwal gagal diubah.');
     setMonth(new Date(target.date.slice(0,7)+'-01T12:00:00'));setDraft(null);await refresh();
   }catch(e){setStatus(e.message)}finally{setBusy(false)}
 }
 async function move(event,date,start){
   if(busy)return;
   const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
   const finish=minutes(start)+minutes(event.end)-minutes(event.start);
   if(finish>=1440){setStatus('Pilih jam lebih awal agar sesi selesai pada hari yang sama.');return}
   const end=String(Math.floor(finish/60)).padStart(2,'0')+':'+String(finish%60).padStart(2,'0');
   const previous=events;
   setBusy(true);
   setStatus('Jadwal sedang disimpan…');
   setEvents({...events,[event.date]:events[event.date].filter(e=>e.id!==event.id),[date]:[...(events[date]||[]).filter(e=>e.id!==event.id),{...event,date,start,end}].sort((a,b)=>a.start.localeCompare(b.start))});
   try {
     const response=await fetch('/api/calendar/'+event.id+'/date',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({date,start,end,from:event.date,fromStart:event.start,fromEnd:event.end})});
     if(!response.ok)throw Error('Perpindahan gagal. Periksa kembali jadwal.');
     setStatus(event.name+' dipindahkan ke '+new Date(date+'T12:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'long'})+' · '+start+'–'+end);
   }catch(err){setEvents(previous);try{await refresh()}catch{}setStatus(err.message)}finally{setBusy(false)}
 }
 return <><div className="ws-heading"><h1>Kalender</h1><button onClick={()=>add(dateKey(month))}>+ Tambah jadwal</button><input aria-label="Pilih bulan" type="month" value={dateKey(month).slice(0,7)} onChange={e=>{if(e.target.value)setMonth(new Date(e.target.value+'-01T12:00:00'))}}/></div>
 <h2>{month.toLocaleDateString('id-ID',{month:'long',year:'numeric'})}</h2>{status&&<p role="status">{status}</p>}
 {draft&&<form className="schedule-editor" onSubmit={e=>{e.preventDefault();submit()}}><h2>{draft.id?'Edit jadwal':'Jadwal baru'}</h2>{[['name','Nama','text'],['date','Tanggal','date'],['start','Mulai','time'],['end','Selesai','time']].map(([key,label,type])=><label key={key}>{label}<input required autoFocus={key==='name'} maxLength={120} type={type} value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/></label>)}<label>Moda<select value={draft.mode} onChange={e=>setDraft({...draft,mode:e.target.value})}><option value="">Belum ditentukan</option><option>Onsite</option><option>Remote</option></select></label><button disabled={busy}>Simpan</button><button type="button" disabled={busy} onClick={()=>setDraft(null)}>Batal</button>{draft.id&&<button type="button" disabled={busy} onClick={()=>submit(true)}>Hapus</button>}</form>}
 <CalendarGrid key={dateKey(month)} month={month} events={events} busy={busy||!!draft} add={add} edit={setDraft} remove={event=>submit(true,event)} move={move}/></>
}

function Documents({invoice,mou}){
 const [fields,setFields]=useState({number:'',date:dateKey(new Date()),recipient:'',subject:'',body:'',signer:'Christina',attachment:'',due:'',scope:'',period:'',partnerSigner:'',responsibility:''}),[rows,setRows]=useState([{name:'',qty:1,price:0}]),[logo,setLogo]=useState('/mks-logo.png');
 const set=(key,value)=>setFields(old=>({...old,[key]:value}));
 const field=(key,label,type='text')=><label>{label}<input required value={fields[key]} type={type} onChange={e=>set(key,e.target.value)}/></label>;
 const edit=(i,key,value)=>setRows(rows.map((row,k)=>k===i?{...row,[key]:value}:row));
 return <><div className="ws-heading"><h1>{invoice?'Invoice':mou?'Nota Kesepahaman':'Surat berkop MKS'}</h1></div><div className="doc-layout"><form onSubmit={e=>{e.preventDefault();window.print()}}>
 {field('number',invoice?'Nomor invoice':mou?'Nomor MoU':'Nomor surat')}{field('date','Tanggal','date')}{field('recipient',mou?'Organisasi pihak kedua':invoice?'Ditagihkan kepada':'Penerima surat')}{!invoice&&field('subject',mou?'Judul kerja sama':'Perihal')}{invoice&&field('due','Jatuh tempo','date')}{!invoice&&!mou&&<label>Lampiran (opsional)<input value={fields.attachment} onChange={e=>set('attachment',e.target.value)}/></label>}{mou&&<>{field('scope','Ruang lingkup')}{field('responsibility','Tanggung jawab masing-masing pihak')}{field('period','Masa berlaku')}{field('partnerSigner','Penanda tangan pihak kedua')}</>}
 {invoice&&<fieldset><legend>Rincian tagihan</legend>{rows.map((r,i)=><div className="line-item" key={i}><label>Layanan<input required value={r.name} onChange={e=>edit(i,'name',e.target.value)}/></label><label>Jumlah<input required type="number" min="1" value={r.qty} onChange={e=>edit(i,'qty',e.target.value)}/></label><label>Harga satuan (Rp)<input required type="number" min="0" value={r.price} onChange={e=>edit(i,'price',e.target.value)}/></label>{rows.length>1&&<button type="button" onClick={()=>setRows(rows.filter((_,k)=>k!==i))}>Hapus baris</button>}</div>)}<button type="button" onClick={()=>setRows([...rows,{name:'',qty:1,price:0}])}>+ Tambah layanan</button></fieldset>}
 <label>{invoice?'Petunjuk pembayaran':mou?'Tujuan dan ketentuan kerja sama':'Isi surat'}<textarea required={!invoice} rows="5" value={fields.body} onChange={e=>set('body',e.target.value)}/></label>{field('signer','Penanda tangan')}
 <label>Ganti logo<input type="file" accept="image/png,image/jpeg" onChange={e=>{const file=e.target.files[0];if(file){const reader=new FileReader();reader.onload=()=>setLogo(reader.result);reader.readAsDataURL(file)}}}/></label>
 <button className="print-button">Cetak / Simpan PDF</button></form>
 <article className="paper"><header><img src={logo} alt="MKS"/><div><strong>Training &amp; Business</strong><div>Christina · <a href="https://wa.me/6282245583646?text=Halo%20Christina%2C%20saya%20ingin%20bertanya%20mengenai%20program%20MKS%20Learning.">+62 822-4558-3646</a></div><a href="mailto:christina@mkslearning.co.id">christina@mkslearning.co.id</a><div>Jl. Bintaro Utama 3 No.Sektor 3A, Tangerang Selatan, 15225, Banten, ID</div></div></header>
 <p>{fields.date && new Date(fields.date+'T12:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'})}</p><h2>{invoice?'Invoice':mou?'Nota Kesepahaman':fields.subject||'Perihal surat'}</h2><p>Nomor · {fields.number||'—'}</p> {fields.attachment&&<p>Lampiran · {fields.attachment}</p>}{invoice&&<p>Jatuh tempo · {fields.due&&new Date(fields.due+'T12:00:00').toLocaleDateString('id-ID')}</p>}{mou&&<><h3>{fields.subject}</h3><p>Pihak pertama · MKS Training &amp; Business</p></>}<p>{invoice?'Ditagihkan kepada':mou?'Pihak kedua':'Yth.'}<br/>{fields.recipient||'—'}</p>
 {invoice&&<><table><thead><tr>{['Layanan','Jumlah','Harga satuan','Subtotal'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}><td>{r.name||'—'}</td><td>{r.qty}</td><td>{money(r.price)}</td><td>{money(r.qty*r.price)}</td></tr>)}</tbody></table><p><b>Total tagihan · {money(rows.reduce((sum,r)=>sum+r.qty*r.price,0))}</b></p></>}
 <p className="body-copy">{fields.body}</p> {mou?<><h3>Ruang lingkup</h3><p>{fields.scope}</p><h3>Tanggung jawab para pihak</h3><p>{fields.responsibility}</p><h3>Masa berlaku</h3><p>{fields.period}</p><div className="signatures">{[['Pihak pertama',fields.signer],['Pihak kedua',fields.partnerSigner]].map(([role,name])=><section key={role}>{role}<p className="signature">{name}</p></section>)}</div></>:<><p>Hormat kami,</p><p className="signature">{fields.signer}</p></>}</article></div></>
}

export function WorkspaceTools({path,onNavigate}){
 return <div className="ws-shell"><Navbar currentPath={path} onNavigate={onNavigate}/><main className="ws-main">{path==='/calendar'?<Calendar/>:<Documents mou={path==='/mou'} invoice={path==='/invoice'}/>}</main></div>
}
