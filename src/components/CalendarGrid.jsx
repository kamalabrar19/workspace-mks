import { useState } from 'react';
import { DndContext, DragOverlay, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { GripVertical } from 'lucide-react';

const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const weekdays=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];

function Details({event}){
 return <><time>{event.start}–{event.end}</time><strong>{event.name}</strong><small>{event.mode || 'Moda belum ditentukan'}</small></>;
}
function Session({event,busy,edit,remove}){
 const {attributes,listeners,setNodeRef,setActivatorNodeRef,isDragging}=useDraggable({id:event.id,data:{event},disabled:busy});
 return <article ref={setNodeRef} className={'session movable '+(isDragging?'moving':'')}>
 <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners} className="session-grip" aria-label={'Geser '+event.name+' atau tekan Enter untuk edit'} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();edit(event)}}}><GripVertical size={16}/></button>
 <button className="session-details" onClick={()=>edit(event)}><Details event={event}/></button>
 <div className="session-actions"><button disabled={busy} onClick={()=>edit(event)}>Edit</button><button disabled={busy} onClick={()=>remove(event)}>Hapus</button></div></article>;
}
function Day({date,adjacent,index,events,add,...actions}){
 const key=dateKey(date);
 const {setNodeRef,isOver}=useDroppable({id:key});
 return <section ref={setNodeRef} className={(adjacent?'adjacent ':'')+(isOver?'drop-target':'')}>
 <button className="day-number" title={'Tambah jadwal '+key} onClick={()=>add(key)}>{date.getDate()}</button>
 {index%7===0&&<small>Minggu ke-{1+index/7}</small>}
 {events.map(e=><Session key={e.id} event={e} {...actions}/>)}</section>;
}
function TimeCell({date,time,events,...actions}){
 const {setNodeRef,isOver}=useDroppable({id:date+'T'+time});
 return <section ref={setNodeRef} className={isOver?'drop-target':''}>
 <time className="slot-time">{time}</time>
 {events.map(event=><Session key={event.id} event={event} {...actions}/>)}
 </section>;
}
function Week({days,events,...actions}){
 const times=Array.from({length:96},(_,i)=>String(Math.floor(i/4)).padStart(2,'0')+':'+String(i%4*15).padStart(2,'0'));
 return <div className="calendar-scroll week-scroll" ref={useWeekScroll}><div className="calendar-grid week-grid">
 {days.map(d=><strong key={dateKey(d)}>{weekdays[d.getDay()]} {d.getDate()}</strong>)}
 {times.map(time=>days.map(day=>{
   const date=dateKey(day);
   const sessions=(events[date]||[]).filter(e=>e.start.slice(0,2)===time.slice(0,2)&&Math.floor(Number(e.start.slice(3))/15)===Number(time.slice(3))/15);
   return <TimeCell key={date+time} date={date} time={time} events={sessions} {...actions}/>;
 }))}
 </div></div>;
}
function useWeekScroll(node){
 if(node){const morning=node.querySelectorAll('section')[32*7];if(morning)node.scrollTop=morning.offsetTop-node.offsetTop-32}
}
export function CalendarGrid({month,events,move,...actions}){
 const [active,setActive]=useState(null);
 const [weekly,setWeekly]=useState(true),[week,setWeek]=useState(0);
 const days=Array.from({length:7},(_,i)=>new Date(month.getFullYear(),month.getMonth(),1-month.getDay()+week*7+i));
 const sensors=useSensors(useSensor(PointerSensor,{activationConstraint:{distance:5}}));
 const y=month.getFullYear(),m=month.getMonth(),offset=month.getDay();
 const count=Math.ceil((offset+new Date(y,m+1,0).getDate())/7)*7;
 return <><div className="week-tools"><button aria-pressed={weekly} onClick={()=>setWeekly(true)}>Minggu · jam</button><button aria-pressed={!weekly} onClick={()=>setWeekly(false)}>Bulan</button>{weekly&&<><button disabled={!week} onClick={()=>setWeek(week-1)} aria-label="Minggu sebelumnya">‹</button><span>{days[0].toLocaleDateString('id-ID',{day:'numeric',month:'short'})} – {days[6].toLocaleDateString('id-ID',{day:'numeric',month:'short'})}</span><button disabled={week+1>=count/7} onClick={()=>setWeek(week+1)} aria-label="Minggu berikutnya">›</button></>}</div><DndContext sensors={sensors} collisionDetection={pointerWithin}
 onDragStart={e=>setActive(e.active.data.current.event)} onDragCancel={()=>setActive(null)}
 onDragEnd={({active,over})=>{setActive(null);const event=active.data.current.event;if(!over)return;const [date,start=event.start]=String(over.id).split("T");if(date!==event.date||start!==event.start)move(event,date,start)}}>
 {weekly?<Week days={days} events={events} {...actions}/>:<div className="calendar-scroll"><div className="calendar-grid">{weekdays.map(w=><strong key={w}>{w}</strong>)}
 {Array.from({length:count},(_,i)=>{const d=new Date(y,m,i-offset+1),key=dateKey(d);return <Day key={key} date={d} adjacent={d.getMonth()!==m} index={i} events={events[key]||[]} {...actions}/>})}</div></div>}
 <DragOverlay dropAnimation={{duration:170,easing:'ease-out'}}>{active&&<div className="session drag-preview"><Details event={active}/></div>}</DragOverlay></DndContext></>;
}
