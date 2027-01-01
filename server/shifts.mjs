// Shift figures shared by the dashboard, reports and the clean-up job.
import {summarize,checkInLocation} from './metrics.mjs';
export const shiftBreaks=(db,id)=>db.prepare('SELECT start,finish FROM shift_breaks WHERE shift_id=? ORDER BY start').all(id);
export const inBreak=(breaks,t)=>breaks.some(b=>t>=b.start&&(b.finish===null||t<b.finish));
export function closeBreaks(db,shiftId,t){db.prepare('UPDATE shift_breaks SET finish=MAX(start,?) WHERE shift_id=? AND finish IS NULL').run(t,shiftId);}
export function shiftMetrics(db,shift,points=db.prepare('SELECT id,t,lat,lon,accuracy FROM points WHERE shift_id=? ORDER BY t,id').all(shift.id)){
 const result=summarize(points,shift,Date.now(),shiftBreaks(db,shift.id));
 // Once old GPS samples are deleted, the saved totals keep reports correct.
 const saved=db.prepare('SELECT distance_km,gaps FROM shift_summaries WHERE shift_id=?').get(shift.id);
 return saved?{...result,distanceKm:Math.max(saved.distance_km,result.distanceKm),gaps:Math.max(saved.gaps,result.gaps),gpsDeleted:!points.length}:{...result,gpsDeleted:false};
}
export function visitLocation(db,points,visit,shop){
 const saved=db.prepare('SELECT location,shop_meters shopMeters FROM visit_checks WHERE visit_id=?').get(visit.id);
 return saved?{...saved}:checkInLocation(points,visit.arrive,shop);
}
// Deletes the GPS samples of one closed shift after keeping its distance and check-in results.
export function deleteGps(db,shift){
 const points=db.prepare('SELECT id,t,lat,lon,accuracy FROM points WHERE shift_id=? ORDER BY t,id').all(shift.id);if(!points.length)return 0;
 const m=shiftMetrics(db,shift,points);
 db.prepare('INSERT INTO shift_summaries VALUES(?,?,?,?) ON CONFLICT(shift_id) DO UPDATE SET distance_km=excluded.distance_km,gaps=excluded.gaps').run(shift.id,m.distanceKm,m.gaps,Date.now());
 for(const v of db.prepare('SELECT v.*,c.lat,c.lon FROM visits v JOIN customers c ON c.id=v.customer_id WHERE v.shift_id=?').all(shift.id)){
  const r=visitLocation(db,points,v,v);db.prepare('INSERT OR IGNORE INTO visit_checks VALUES(?,?,?)').run(v.id,r.location,r.shopMeters);
 }
 db.prepare('DELETE FROM points WHERE shift_id=?').run(shift.id);return points.length;
}
const DAY=86400000;
// Keeps the promise in the privacy notice: raw GPS is deleted after the company's chosen number of days.
export function cleanUp(db,now=Date.now()){
 let removed=0;
 db.exec('BEGIN IMMEDIATE');
 try{
  for(const t of db.prepare('SELECT id,coalesce(retention_days,30) days FROM tenants').all()){
   const old=db.prepare('SELECT s.* FROM shifts s JOIN users u ON u.id=s.user_id WHERE u.tenant=? AND coalesce(s.finish,s.deadline)<? AND EXISTS(SELECT 1 FROM points p WHERE p.shift_id=s.id)').all(t.id,now-t.days*DAY);
   let n=0;for(const s of old)n+=deleteGps(db,s);removed+=n;
   if(n)db.prepare('INSERT INTO audit(tenant,user_id,event,t) VALUES(?,?,?,?)').run(t.id,'system','old GPS deleted automatically: '+n+' samples',now);
  }
  db.prepare('DELETE FROM sessions WHERE expires<?').run(now);
  db.prepare('DELETE FROM retailer_sessions WHERE expires<?').run(now);
  db.prepare('DELETE FROM invites WHERE expires<?').run(now-7*DAY);
  db.prepare('DELETE FROM audit WHERE t<?').run(now-365*DAY);
  db.exec('COMMIT');return removed;
 }catch(e){db.exec('ROLLBACK');throw e;}
}
