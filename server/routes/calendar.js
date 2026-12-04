import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { schedule } from '../schedule.js';
import { withTransaction } from '../db.js';
import { requireAuth } from '../auth.js';

export function calendarRouter(db, eventBus) {
  withTransaction(db, () => {
    if (db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='calendar_events'").get()) return;
    db.exec('CREATE TABLE calendar_events(id TEXT PRIMARY KEY, date TEXT NOT NULL, start TEXT NOT NULL, end TEXT NOT NULL, name TEXT NOT NULL, mode TEXT NOT NULL)');
    const insert=db.prepare('INSERT INTO calendar_events VALUES(?,?,?,?,?,?)');
    for(const [date, entries] of Object.entries(schedule)) {
      for(const [start,end,name,mode] of entries) insert.run(randomUUID(),date,start.replace('.',':'),end.replace('.',':'),name,mode);
    }
  });
  const router=Router();
  router.use(requireAuth(db));
  router.get('/',(_req,res)=>res.set('Cache-Control','no-store').json(db.prepare('SELECT * FROM calendar_events ORDER BY date,start,name').all()));
  function save(req,res) {
    const {date,start,end,name,mode}=req.body||{};
    const time=/^([01]\d|2[0-3]):[0-5]\d$/;
    const parsed=new Date(date+'T12:00:00Z');
    if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(+parsed)||parsed.toISOString().slice(0,10)!==date||!time.test(start)||!time.test(end)||start>=end||typeof name!=='string'||!name.trim()||name.length>120||!['','Remote','Onsite'].includes(mode)) return res.status(400).json({error:'Periksa nama, tanggal, moda, dan waktu selesai sesudah waktu mulai.'});
    const values=[date,start,end,name.trim(),mode];
    if(req.params.id) {
      if(!db.prepare('UPDATE calendar_events SET date=?,start=?,end=?,name=?,mode=? WHERE id=?').run(...values,req.params.id).changes) return res.status(404).json({error:'Jadwal sudah dihapus.'});
    } else db.prepare('INSERT INTO calendar_events VALUES(?,?,?,?,?,?)').run(randomUUID(),...values);
    eventBus.broadcastBoardUpdate('workspace',{type:'invalidate'});
    res.status(req.params.id?200:201).json({ok:true});
  }
  router.patch('/:id/date',(req,res)=>{
    const {date,from}=req.body||{};
    const parsed=new Date(date+'T12:00:00Z');
    if(typeof from!=='string'||!Number.isFinite(+parsed)||parsed.toISOString().slice(0,10)!==date) return res.status(400).json({error:'Tanggal tidak valid.'});
    if(req.body.start!==undefined){
      const {start,end,fromStart,fromEnd}=req.body;
      const valid=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
      const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
      if(![start,end,fromStart,fromEnd].every(valid)||end<=start||minutes(end)-minutes(start)!==minutes(fromEnd)-minutes(fromStart))return res.status(400).json({error:'Rentang waktu tidak valid.'});
      const result=db.prepare('UPDATE calendar_events SET date=?,start=?,end=? WHERE id=? AND date=? AND start=? AND end=?').run(date,start,end,req.params.id,from,fromStart,fromEnd);
      if(result.changes)eventBus.broadcastBoardUpdate('workspace',{type:'invalidate'});
      return res.status(result.changes?200:409).json({ok:!!result.changes});
    }
    const changed=db.prepare('UPDATE calendar_events SET date=? WHERE id=? AND date=?').run(date,req.params.id,from).changes;
    if(changed)eventBus.broadcastBoardUpdate('workspace',{type:'invalidate'});
    res.status(changed?200:409).json({ok:Boolean(changed)});
  });
  router.post('/',save); router.put('/:id',save);
  router.delete('/:id',(req,res)=>{const changed=db.prepare('DELETE FROM calendar_events WHERE id=?').run(req.params.id).changes;if(changed)eventBus.broadcastBoardUpdate('workspace',{type:'invalidate'});res.sendStatus(changed?204:404)});
  return router;
}

