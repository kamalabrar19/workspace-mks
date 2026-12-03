import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, createClient } from './helpers.js';
test('report ownership, monitoring, account controls and shutdown recovery',async()=>{
 const srv=await startTestServer();
 try{
 const root=createClient(srv.app),owner=createClient(srv.app),member=createClient(srv.app);
 const credentials=username=>({username,displayName:username,password:'test-password'});
 await root('/api/auth/setup',{method:'POST',body:credentials('xangabe')});
 for(const [username,role,client] of [['owner','admin',owner],['example','member',member]]){
 await root('/api/users',{method:'POST',body:{...credentials(username),role}});
 await client('/api/auth/login',{method:'POST',body:credentials(username)});
 }
 const day='2026-12-02',write={method:'PUT',body:{day,body:'Selesai',userId:'another'}};
 assert.equal((await member('/api/reports',write)).status,200);
 assert.equal((await owner('/api/reports',write)).status,403);
 assert.equal((await member('/api/reports?day='+day)).data.rows.length,1);
 assert.equal((await owner('/api/reports?day='+day)).data.rows.find(r=>r.name==='example').body,'Selesai');
 assert.equal((await owner('/api/users/anything',{method:'PATCH',body:{password:'password123'}})).status,403);
 for(const paused of [true,false]){
 assert.equal((await root('/api/system',{method:'PUT',body:{paused}})).status,200);
 assert.equal((await member('/api/calendar')).status,paused?503:200);
 }
 }finally{await srv.close()}
});
