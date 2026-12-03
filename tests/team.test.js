import test from 'node:test';
import assert from 'node:assert/strict';
import {startTestServer,createClient} from './helpers.js';
test('attendance roster privacy and daily engagement',async()=>{
 const srv=await startTestServer();try{
 const root=createClient(srv.app),owner=createClient(srv.app),lita=createClient(srv.app);
 const creds=username=>({username,displayName:username,password:'test-password'});
 await root('/api/auth/setup',{method:'POST',body:creds('xangabe')});
 for(const [name,api] of [['owner',owner],['lita',lita]]){
 await root('/api/users',{method:'POST',body:creds(name)});
 await api('/api/auth/login',{method:'POST',body:creds(name)});
 }
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta'}).format(new Date());
 assert.equal((await lita('/api/team/attendance',{method:'PUT',body:{status:'Hadir'}})).status,400);
 assert.equal((await lita('/api/team/attendance',{method:'PUT',body:{status:'Izin'}})).status,200);
 const roster='/api/team/attendance?day='+day;
 assert.equal((await root(roster)).data.rows.length,1);
 assert.equal((await owner(roster)).data.rows.find(r=>r.username==='lita').status,'Izin');
 await lita('/api/reports',{method:'PUT',body:{day,body:'## Feed',metrics:{reach:100,likes:8}}});
 assert.equal((await owner('/api/reports?day='+day)).data.rows.find(r=>r.name==='lita').metrics.likes,8);
 }finally{await srv.close()}
});
