import {useRef} from 'react';
import {MarkdownText} from './MarkdownText.jsx';

const metrics={reach:'Jangkauan',likes:'Suka',comments:'Komentar',shares:'Bagikan',saves:'Simpan'};
const colors=['#a52333','#256374','#9a7129','#626285'];
export function Engagement({values={}}){
 const segments=Object.keys(metrics).slice(1),total=segments.reduce((n,k)=>n+(values[k]||0),0);
 if(!Object.keys(values).length)return null;
 let offset=0;
 const stops=segments.map((key,i)=>{const start=offset;offset+=(values[key]||0)*100/(total||1);return colors[i]+' '+start+'% '+offset+'%'}).join(',');
 return <div className="engagement"><div className="report-pie" aria-hidden="true" style={{background:total?'conic-gradient('+stops+')':'#ddd'}}/><div><strong>{total} interaksi</strong><p>Jangkauan {values.reach||0} · Rasio interaksi {values.reach?(100*total/values.reach).toLocaleString('id-ID',{maximumFractionDigits:2})+'%':'—'}</p><ul>{segments.map((k,i)=><li key={k}><i style={{background:colors[i]}}/>{metrics[k]} {values[k]||0}</li>)}</ul></div></div>
}
export function ReportEditor({text,setText,values,setValues,disabled}){
 const ref=useRef(null);
 function insert(prefix,suffix,example){
  const el=ref.current,a=el.selectionStart,b=el.selectionEnd;
  const selected=text.slice(a,b)||example;
  const leading=prefix!=='**'&&a>0&&text[a-1]!=='\n'?'\n':'';
  const value=text.slice(0,a)+leading+prefix+selected+suffix+text.slice(b);
  if(value.length>8000)return;
  setText(value);requestAnimationFrame(()=>{el.focus();el.setSelectionRange(a+leading.length+prefix.length,a+leading.length+prefix.length+selected.length)});
 }
 return <fieldset disabled={disabled}><div className="format-tools">{[['Judul','## ','','Judul'],['Tebal','**','**','teks'],['Daftar','- ','','Kegiatan']].map(([name,p,s,h])=><button key={name} type="button" onClick={()=>insert(p,s,h)}>{name}</button>)}</div><label>Kegiatan, hasil, dan kendala<textarea ref={ref} rows="7" required maxLength={8000} value={text} onChange={e=>setText(e.target.value)}/></label>
 {text&&<details><summary>Pratinjau laporan</summary><div className="report-markdown"><MarkdownText content={text}/></div></details>}
 <details open={Object.keys(values).length>0||undefined}><summary>Engagement feed & diagram</summary><div className="metric-fields">{Object.entries(metrics).map(([key,name])=><label key={key}>{name}<input type="number" min="0" max="1000000000" step="1" value={values[key]??''} onChange={e=>{const next={...values};if(e.target.value==='')delete next[key];else next[key]=Number(e.target.value);setValues(next)}}/></label>)}</div><Engagement values={values}/></details></fieldset>
}
