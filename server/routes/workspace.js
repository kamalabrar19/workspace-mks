import {teamFeatures,validMetrics} from './team.js';
import {Router} from 'express';
import {getUserFromRequest,requireAuth} from '../auth.js';

export function workspaceControls(app,db,eventBus,now){
 db.exec(`CREATE TABLE IF NOT EXISTS workspace_state(id INTEGER PRIMARY KEY CHECK(id=1),paused INTEGER NOT NULL DEFAULT 0);
 INSERT OR IGNORE INTO workspace_state(id) VALUES(1);
 CREATE TABLE IF NOT EXISTS daily_reports(user_id TEXT NOT NULL REFERENCES users(id), day TEXT NOT NULL, body TEXT NOT NULL, updated_at TEXT NOT NULL,PRIMARY KEY(user_id,day))`);
 const paused=()=>Boolean(db.prepare('SELECT paused FROM workspace_state WHERE id=1').get().paused);
 const system=Router();
 system.use(requireAuth(db));
 system.get('/',(_req,res)=>res.json({paused:paused()}));
 system.put('/',(req,res)=>{
   if(req.user.username!=='xangabe'||req.user.role!=='admin')return res.sendStatus(403);
   if(typeof req.body?.paused!=='boolean')return res.sendStatus(400);
   db.prepare('UPDATE workspace_state SET paused=? WHERE id=1').run(Number(req.body.paused));
   if(req.body.paused)eventBus.closeAll();
   res.json({paused:paused()});
 });
 app.use('/api/system',system);
 app.use('/api',(req,res,next)=>{
   const user=getUserFromRequest(db,req);
   if(user?.username==='xangabe'&&user.role==='admin')return next();
   if(paused())return res.status(503).json({error:'Workspace sedang dinonaktifkan oleh super admin.'});
   if(user?.username==='owner'&&!req.path.startsWith('/company/')&&!['GET','HEAD','OPTIONS'].includes(req.method))return res.status(403).json({error:'Owner hanya dapat memantau.'});
   next();
 });
 teamFeatures(app,db,eventBus,now);
 const reports=Router();
 reports.use(requireAuth(db));
 const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 reports.get('/',(req,res)=>{
   if(!validDay(req.query.day))return res.sendStatus(400);
   const monitor=req.user.username==='owner'||(req.user.username==='xangabe'&&req.user.role==='admin');
   const rows=db.prepare(`SELECT u.id,u.display_name AS name,r.body,r.updated_at,r.metrics,(SELECT roles FROM staff_profiles WHERE user_id=u.id) AS roles FROM users u LEFT JOIN daily_reports r ON r.user_id=u.id AND r.day=? WHERE u.username!='owner' AND (u.is_active=1 OR r.body IS NOT NULL) AND (? OR u.id=?) ORDER BY u.display_name`).all(req.query.day,Number(monitor),req.user.id);
   res.set('Cache-Control','no-store').json({rows:rows.map(r=>({...r,metrics:JSON.parse(r.metrics||'{}'),entries:db.prepare('SELECT id,title,summary,source FROM card_report_entries WHERE user_id=? AND day=? ORDER BY rowid').all(r.id,req.query.day)}))});
 });
 reports.put('/',(req,res)=>{
   const {day,body}=req.body||{};
   if(!validDay(day)||typeof body!=='string'||!body.trim()||body.length>8000)return res.status(400).json({error:'Periksa tanggal dan isi laporan (maksimal 8.000 karakter).'});
   const target=req.user.username==='xangabe'&&req.user.role==='admin'?(req.body.userId||req.user.id):req.user.id;
   if(!db.prepare("SELECT id FROM users WHERE id=? AND username!='owner'").get(target))return res.sendStatus(400);
   const metrics=req.body.metrics??{};
   if(!validMetrics(metrics))return res.status(400).json({error:'Metrik harus berupa bilangan bulat nonnegatif.'});
   db.prepare('INSERT INTO daily_reports(user_id,day,body,updated_at,metrics) VALUES(?,?,?,?,?) ON CONFLICT(user_id,day) DO UPDATE SET body=excluded.body,updated_at=excluded.updated_at,metrics=excluded.metrics').run(target,day,body.trim(),new Date().toISOString(),JSON.stringify(metrics));
   eventBus.broadcastBoardUpdate('workspace', { type: 'invalidate' });
   res.json({ok:true});
 });
 app.use('/api/reports',reports);
}
