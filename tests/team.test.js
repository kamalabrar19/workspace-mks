import test from 'node:test';
import assert from 'node:assert/strict';
import {startTestServer,createClient} from './helpers.js';
test('attendance roster privacy and daily engagement',async()=>{
 const srv=await startTestServer({now:()=>new Date(new Date().toISOString().slice(0,10)+'T02:00:00Z')});try{
 const root=createClient(srv.app),owner=createClient(srv.app),lita=createClient(srv.app);
 const creds=username=>({username,displayName:username,password:'test-password'});
 await root('/api/auth/setup',{method:'POST',body:creds('xangabe')});
 for(const [name,api] of [['owner',owner],['lita',lita]]){
 await root('/api/users',{method:'POST',body:creds(name)});
 await api('/api/auth/login',{method:'POST',body:creds(name)});
 }
 const day=new Date().toISOString().slice(0,10);
 assert.equal((await lita('/api/team/attendance',{method:'PUT',body:{status:'Hadir'}})).status,400);
 assert.equal((await lita('/api/team/attendance',{method:'PUT',body:{status:'Izin'}})).status,200);
 const roster='/api/team/attendance?day='+day;
 assert.equal((await root(roster)).data.rows.length,1);
 assert.equal((await owner(roster)).data.rows.find(r=>r.username==='lita').status,'Izin');
 await lita('/api/reports',{method:'PUT',body:{day,body:'## Feed',metrics:{reach:100,likes:8}}});
 assert.equal((await owner('/api/reports?day='+day)).data.rows.find(r=>r.name==='lita').metrics.likes,8);
 }finally{await srv.close()}
});

test('attendance enforces WIB window and monthly recap respects privacy',async t=>{
 let current=new Date('2026-12-04T00:59:59Z');
 const srv=await startTestServer({now:()=>current});t.after(()=>srv.close());
 const admin=createClient(srv.app),owner=createClient(srv.app),lita=createClient(srv.app),ipeh=createClient(srv.app);
 const creds=username=>({username,displayName:username,password:'test-password'});
 await admin('/api/auth/setup',{method:'POST',body:creds('xangabe')});
 for(const [name,api] of [['owner',owner],['lita',lita],['ipeh',ipeh]]){await admin('/api/users',{method:'POST',body:creds(name)});await api('/api/auth/login',{method:'POST',body:creds(name)});}
 const put=api=>api('/api/team/attendance',{method:'PUT',body:{status:'Izin'}});
 assert.equal((await put(lita)).status,403);
 current=new Date('2026-12-04T01:00:00Z');assert.equal((await put(lita)).status,200);
 current=new Date('2026-12-04T02:59:59Z');assert.equal((await put(ipeh)).status,200);
 current=new Date('2026-12-04T03:00:00Z');const late=await admin('/api/team/attendance',{method:'PUT',body:{status:'Hadir',photo:'data:image/jpeg;base64,/9j/2Q=='}});assert.equal(late.status,200);assert.equal(late.data.status,'Telat');
 assert.equal((await owner('/api/team/attendance/monthly?month=2026-12')).data.rows.length,3);
 assert.equal((await lita('/api/team/attendance/monthly?month=2026-12')).status,403);
 assert.equal((await owner('/api/team/attendance?day=2026-12-04')).data.rows.find(r=>r.username==='xangabe').status,'Telat');
 assert.equal((await owner('/api/team/attendance/monthly?month=2026-13')).status,400);
 assert.equal((await owner('/api/team/attendance/monthly?month=2026-11')).data.rows.length,0);
});

test('calendar events appear on today’s shared daily view and edits and deletion synchronize',async t=>{
 const srv=await startTestServer();t.after(()=>srv.close());const admin=createClient(srv.app),member=createClient(srv.app);
 const creds=username=>({username,displayName:username,password:'test-password'});
 await admin('/api/auth/setup',{method:'POST',body:creds('xangabe')});
 await admin('/api/users',{method:'POST',body:creds('member')});await member('/api/auth/login',{method:'POST',body:creds('member')});
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta'}).format(new Date());
 const event={date:today,start:'09:00',end:'10:00',name:'Client Example',mode:'Remote'};
 const events=[];t.mock.method(srv.eventBus,'broadcastBoardUpdate',(...args)=>events.push(args));
 assert.equal((await admin('/api/calendar',{method:'POST',body:event})).status,201);
 const id=(await admin('/api/calendar')).data.find(e=>e.name===event.name).id;
 assert.ok((await member('/api/home')).data.calendarEvents.some(e=>e.id===id&&e.start==='09:00'));
 assert.equal((await admin('/api/calendar/'+id,{method:'PUT',body:{...event,name:'Client Updated'}})).status,200);
 assert.ok((await member('/api/home')).data.calendarEvents.some(e=>e.id===id&&e.title==='Client Updated'));
 assert.equal((await admin('/api/calendar/'+id,{method:'DELETE'})).status,204);
 assert.ok(!(await member('/api/home')).data.calendarEvents.some(e=>e.id===id));assert.equal(events.length,3);
});
