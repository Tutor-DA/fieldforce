import {digest,uuid} from './db.mjs';
import {closeBreaks} from './shifts.mjs';
import {shopAccess,completeMappedVisit} from './field-sales.mjs';
const reject=(status,msg)=>{const e=Error(msg);e.status=status;throw e;};
const text=(x,n)=>{if(typeof x!=='string'||!x.trim()||x.length>n)reject(400,'Invalid event text');return x.trim()};
const visitKinds=['arrive','depart','order'],categories=['travel','fuel','parking','meals','other'];
const integer=(x,min,max)=>{if(!Number.isInteger(x)||x<min||x>max)reject(400,'Invalid event number');return x};
function customer(db,u,id){return shopAccess(db,u,id);}
export function orderValues(db,u,payload){
 let name,price;
 const catalog=db.prepare('SELECT count(*) n FROM products WHERE tenant=? AND active=1').get(u.tenant).n;
 if(payload.productId){const p=db.prepare('SELECT sku,name,unit_cents FROM products WHERE tenant=? AND id=? AND active=1').get(u.tenant,text(payload.productId,100));if(!p)reject(400,'Select an available catalogue product');name=p.sku+' — '+p.name;price=p.unit_cents;}
 else{if(catalog)reject(400,'Select a registered catalogue product');name=text(payload.item,150);price=integer(payload.unitCents,0,100000000);}
 const qty=integer(payload.quantity,1,100000);
 return {name,price,qty,productId:payload.productId||null};
}
export function ingestEvents(db,u,shift,events,now=Date.now()){
 if(!Array.isArray(events)||events.length<1||events.length>100)reject(400,'Supply 1–100 work events');
 const ceiling=Math.min(shift.finish??shift.deadline,shift.deadline,now+30000);
 const normalized=events.map(e=>{if(!e||typeof e!=='object'||!e.payload||typeof e.payload!=='object'||Array.isArray(e.payload))reject(400,'Invalid event');const id=text(e.id,80),raw=integer(e.t,0,Number.MAX_SAFE_INTEGER),t=shift.finish!==null?integer(Math.max(raw,shift.start),shift.start,ceiling):raw>ceiling?Math.min(now,shift.deadline):Math.max(raw,shift.start),kind=text(e.kind,20);if(![...visitKinds,'pause','resume','lead','expense'].includes(kind))reject(400,'Unsupported event type');return {id,t,kind,payload:visitKinds.includes(kind)?{...e.payload,customerId:text(e.payload.customerId,100)}:e.payload,hash:digest(JSON.stringify([raw,kind,e.payload]))};});
 db.exec('BEGIN IMMEDIATE');
 try{
 const acknowledgments=[];
 for(const ev of normalized){
  const old=db.prepare('SELECT shift_id,hash FROM work_events WHERE id=?').get(ev.id);
  if(old){if(old.shift_id!==shift.id||old.hash!==ev.hash)reject(409,'Event identifier conflict');acknowledgments.push(ev.id);continue;}
  const last=db.prepare('SELECT max(t) last FROM work_events WHERE shift_id=?').get(shift.id).last;if(last!=null&&ev.t<last)reject(409,'Work events must be uploaded chronologically');
  if(!visitKinds.includes(ev.kind)){
   if(ev.kind==='pause'&&!db.prepare('SELECT 1 FROM shift_breaks WHERE shift_id=? AND finish IS NULL').get(shift.id)){db.prepare('INSERT INTO shift_breaks VALUES(?,?,?,?)').run(uuid(),shift.id,ev.t,shift.finish);db.prepare('DELETE FROM points WHERE shift_id=? AND t>=?').run(shift.id,ev.t);}
   if(ev.kind==='resume')db.prepare('UPDATE shift_breaks SET finish=MAX(start,?) WHERE id=(SELECT id FROM shift_breaks WHERE shift_id=? ORDER BY start DESC LIMIT 1) AND (finish IS NULL OR finish>?)').run(ev.t,shift.id,ev.t);
   if(ev.kind==='lead')db.prepare('INSERT INTO leads VALUES(?,?,?,NULL,?,?,NULL,?,?)').run(uuid(),u.tenant,u.id,text(ev.payload.name,150),'new',typeof ev.payload.note==='string'?ev.payload.note.trim().slice(0,700):'',ev.t);
   if(ev.kind==='expense'){if(!categories.includes(ev.payload.category))reject(400,'Invalid category');db.prepare('INSERT INTO expense_claims VALUES(?,?,?,?,?,?,?,?,?,NULL)').run(uuid(),u.tenant,u.id,shift.id,ev.payload.category,integer(ev.payload.amountMinor,1,100000000),text(ev.payload.note,500),ev.t,'submitted');}
   db.prepare('INSERT INTO work_events VALUES(?,?,?,?,?)').run(ev.id,shift.id,ev.t,ev.kind,ev.hash);acknowledgments.push(ev.id);continue;
  }
  if(ev.kind==='arrive')closeBreaks(db,shift.id,ev.t);
  const c=customer(db,u,ev.payload.customerId),open=db.prepare('SELECT * FROM visits WHERE shift_id=? AND depart IS NULL').get(shift.id);
  if(ev.kind==='arrive'){if(open)reject(409,'Check out of existing customer visit');db.prepare('INSERT INTO visits VALUES(?,?,?,?,NULL)').run(ev.id,shift.id,c.id,ev.t);}
  if(ev.kind==='depart'){if(!open||open.customer_id!==c.id||ev.t<open.arrive)reject(409,'No matching open customer visit');db.prepare('UPDATE visits SET depart=? WHERE id=?').run(ev.t,open.id);completeMappedVisit(db,u,c.id,open.arrive);}
  if(ev.kind==='order'){if(c.owner)reject(409,'Use the stock-backed shop purchase cart');const o=orderValues(db,u,ev.payload);db.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?,?,?)').run(ev.id,shift.id,c.id,o.name,o.qty,o.price,ev.t,'ordered');if(o.productId)db.prepare('INSERT INTO order_catalogue VALUES(?,?)').run(ev.id,o.productId);}
  db.prepare('INSERT INTO work_events VALUES(?,?,?,?,?)').run(ev.id,shift.id,ev.t,ev.kind,ev.hash);
  acknowledgments.push(ev.id);
 }
 db.exec('COMMIT');return acknowledgments;
 }catch(e){db.exec('ROLLBACK');throw e;}
}
