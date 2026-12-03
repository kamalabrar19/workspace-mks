import test from 'node:test';
import assert from 'node:assert/strict';
import {startTestServer,createClient} from './helpers.js';
test('stage progress and one Gemini entry per card, user and day',async t=>{
 const mock=t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify({candidates:[{content:{parts:[{text:'Desain selesai ditinjau.'}]}}]})));
 const old=process.env.GEMINI_API_KEY;process.env.GEMINI_API_KEY='fixture';
 const srv=await startTestServer();
 try{
 const api=createClient(srv.app);
 await api('/api/auth/setup',{method:'POST',body:{username:'xangabe',displayName:'Admin',password:'password123'}});
 const {board,lists}=(await api('/api/boards',{method:'POST',body:{title:'Progress'}})).data;
 const {card}=(await api('/api/lists/'+lists[0].id+'/cards',{method:'POST',body:{title:'Desain'}})).data;
 for(const [index,expected] of [[1,50],[2,100],[3,100],[2,100],[3,100]]){
 assert.equal((await api('/api/cards/'+card.id+'/move',{method:'PATCH',body:{targetListId:lists[index].id,targetIndex:0}})).status,200);
 assert.equal((await api('/api/boards')).data.boards.find(b=>b.id===board.id).progress,expected);
 }
 await new Promise(resolve=>setImmediate(resolve));
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta'}).format(new Date());
 const [row]=(await api('/api/reports?day='+day)).data.rows;
 assert.equal(row.entries.length,1);assert.equal(row.entries[0].source,'Gemini');assert.equal(mock.mock.callCount(),1);
 }finally{if(old===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=old;await srv.close()}
});
