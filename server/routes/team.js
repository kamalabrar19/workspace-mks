import {Router} from 'express';
import {requireAuth} from '../auth.js';

export const staff=['christina','xangabe','ipeh','lita'];
export const metricKeys=['reach','likes','comments','shares','saves'];
export function validMetrics(value){
 return value && typeof value==='object' && !Array.isArray(value) && Object.keys(value).every(k=>metricKeys.includes(k)&&Number.isSafeInteger(value[k])&&value[k]>=0&&value[k]<=1e9);
}
export function attendanceMinute(now = new Date()) {
 const parts = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now);
 const minute = Number(parts.find(p=>p.type==='hour').value)*60 + Number(parts.find(p=>p.type==='minute').value);
 return minute;
}
export function teamFeatures(app,db,eventBus,now=()=>new Date()){

 db.exec(`CREATE TABLE IF NOT EXISTS staff_profiles(user_id TEXT PRIMARY KEY REFERENCES users(id),roles TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS attendance(user_id TEXT REFERENCES users(id),day TEXT NOT NULL,status TEXT NOT NULL,photo BLOB,recorded TEXT NOT NULL,PRIMARY KEY(user_id,day));
 INSERT OR IGNORE INTO staff_profiles SELECT id,'Therapist, Content Creator' FROM users WHERE username='lita'`);
 if(!db.prepare('PRAGMA table_info(daily_reports)').all().some(c=>c.name==='metrics'))db.exec("ALTER TABLE daily_reports ADD COLUMN metrics TEXT NOT NULL DEFAULT '{}'");
 const team=Router();team.use(requireAuth(db));
 team.put('/profiles/:id',(req,res)=>{
  if(req.user.username!=='xangabe'||req.user.role!=='admin')return res.sendStatus(403);
  const roles=req.body?.roles;
  if(typeof roles!=='string'||roles.length>180||!db.prepare('SELECT id FROM users WHERE id=?').get(req.params.id))return res.sendStatus(400);
  db.prepare('INSERT OR REPLACE INTO staff_profiles VALUES(?,?)').run(req.params.id,roles.trim());res.json({ok:true});
 });
 team.get('/attendance',(req,res)=>{
  const day=req.query.day;
  if(typeof day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(day))return res.sendStatus(400);
  const owner=req.user.username==='owner';
  const rows=db.prepare(`SELECT u.display_name AS name,u.username,a.status,a.photo,a.recorded FROM users u LEFT JOIN attendance a ON a.user_id=u.id AND a.day=? WHERE u.username IN (?,?,?,?) AND (? OR u.id=?) ORDER BY name`).all(day,...staff,Number(owner),req.user.id);
  res.set('Cache-Control','no-store').json({rows:rows.map(r=>({...r,photo:r.photo?'data:image/jpeg;base64,'+Buffer.from(r.photo).toString('base64'):null}))});
 });
 team.get('/attendance/monthly',(req,res)=>{
  const month=req.query.month;
  if(typeof month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return res.status(400).json({error:'Format bulan harus YYYY-MM.'});
  const owner=req.user.username==='owner';
  if(!owner)return res.status(403).json({error:'Rekap bulanan hanya tersedia untuk owner.'});
  const rows=db.prepare(`SELECT u.username,u.display_name AS name,a.day,a.status,a.recorded FROM users u JOIN attendance a ON a.user_id=u.id WHERE u.username IN (?,?,?,?) AND (? OR u.id=?) AND a.day>=? AND a.day<? ORDER BY u.display_name,a.day`).all(...staff,Number(owner),req.user.id,month+'-01',month+'-32');
  res.set('Cache-Control','no-store').json({month,rows});
 });
 team.put('/attendance',(req,res)=>{
  if(!staff.includes(req.user.username))return res.sendStatus(403);
  const current=now();
  if(attendanceMinute(current)<480)return res.status(403).json({error:'Presensi dibuka mulai pukul 08.00 WIB.'});
  const {status,photo}=req.body||{};
  if(!['Hadir','Izin','Sakit'].includes(status))return res.sendStatus(400);
  let bytes=null;
  if(status==='Hadir'){
   if(typeof photo!=='string'||photo.length>800000||!photo.startsWith('data:image/jpeg;base64,'))return res.status(400).json({error:'Foto JPEG diperlukan.'});
   bytes=Buffer.from(photo.slice(23),'base64');
   if(bytes.length<4||bytes.readUInt16BE(0)!==0xffd8||bytes.readUInt16BE(bytes.length-2)!==0xffd9)return res.sendStatus(400);
  }
  const recordedStatus=status==='Hadir' && attendanceMinute(current)>=600?'Telat':status;
  const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta'}).format(current);
  const result=db.prepare('INSERT OR IGNORE INTO attendance VALUES(?,?,?,?,?)').run(req.user.id,day,recordedStatus,bytes,current.toISOString());
  if(!result.changes)return res.status(409).json({error:'Absensi hari ini sudah tercatat.'});
  eventBus?.broadcastBoardUpdate('workspace',{type:'invalidate'});
  res.json({day,status:recordedStatus});
 });
 app.use('/api/team',team);
}
