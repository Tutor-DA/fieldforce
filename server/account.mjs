// Passwords, two-step sign-in, employee records and the activity log.
import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {digest,token,newInviteCode,inviteDigest,passwordHash,passwordOk} from './db.mjs';
import {profileView} from './profiles.mjs';
import {deleteGps} from './shifts.mjs';
const fail=(status,message,extra)=>{throw Object.assign(Error(message),{status,extra});};
const ok=(data,status=200)=>({status,data});
const admin=u=>{if(u.role!=='admin')fail(403,'Administrator only');};
const tx=(db,f)=>{db.exec('BEGIN IMMEDIATE');try{const v=f();db.exec('COMMIT');return v;}catch(e){db.exec('ROLLBACK');throw e;}};
// --- Two-step sign-in (RFC 6238, the standard used by authenticator apps) ---
const ALPHABET='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(bytes){let bits=0,value=0,out='';for(const b of bytes){value=(value<<8)|b;bits+=8;while(bits>=5){out+=ALPHABET[(value>>>(bits-5))&31];bits-=5;}value&=(1<<bits)-1;}if(bits)out+=ALPHABET[(value<<(5-bits))&31];return out;}
function fromBase32(s){let bits=0,value=0;const out=[];for(const c of s){value=(value<<5)|ALPHABET.indexOf(c);bits+=5;if(bits>=8){out.push((value>>>(bits-8))&255);bits-=8;}value&=(1<<bits)-1;}return Buffer.from(out);}
export function totp(secret,step){const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(step));const h=createHmac('sha1',fromBase32(secret)).update(counter).digest(),o=h[19]&15;return String((h.readUInt32BE(o)&0x7fffffff)%1000000).padStart(6,'0');}
function matchStep(secret,code,after,now=Date.now()){
 if(typeof code!=='string'||!/^\d{6}$/.test(code))return null;const current=Math.floor(now/30000);
 for(const step of [current,current-1,current+1])if(step>after&&timingSafeEqual(Buffer.from(totp(secret,step)),Buffer.from(code)))return step;
 return null;
}
const security=(db,id)=>db.prepare('SELECT * FROM user_security WHERE user_id=?').get(id);
// Called after the password was correct. Each code works once.
export function checkTwoStep(db,user,code){
 const s=security(db,user.id);if(!s?.enabled)return;
 if(code===undefined||code==='')fail(401,'Enter the 6-digit code from your authenticator app',{twoStep:true});
 const step=matchStep(s.secret,code,s.last_step);if(step===null)fail(401,'Wrong or already used code. Wait for the next one.',{twoStep:true,wrongCode:true});
 db.prepare('UPDATE user_security SET last_step=? WHERE user_id=?').run(step,user.id);
}
function newCode(db,userId){const code=newInviteCode();db.prepare('DELETE FROM invites WHERE user_id=?').run(userId);db.prepare('INSERT INTO invites VALUES(?,?,?)').run(inviteDigest(code),userId,Date.now()+24*3600000);return code;}
export function seatsLeft(db,tenant){const limit=db.prepare('SELECT seat_limit FROM tenant_entitlements WHERE tenant=?').get(tenant)?.seat_limit??500;return limit-db.prepare("SELECT count(*) n FROM users WHERE tenant=? AND role='executive' AND enabled=1").get(tenant).n;}
function exportRecords(db,u){
 const all=(sql,...a)=>db.prepare(sql).all(...a),shifts=all('SELECT id,start,finish,deadline,consent FROM shifts WHERE user_id=? ORDER BY start',u.id);
 const each=sql=>shifts.flatMap(s=>all(sql,s.id));
 return {exported:new Date().toISOString(),note:'Times are UTC milliseconds. Money is in the smallest unit of the company currency.',profile:profileView(db,u),shifts,
  breaks:each('SELECT shift_id,start,finish FROM shift_breaks WHERE shift_id=?'),gps:each('SELECT shift_id,t,lat,lon,accuracy FROM points WHERE shift_id=? ORDER BY t'),
  visits:each('SELECT v.shift_id,v.arrive,v.depart,c.name customer FROM visits v JOIN customers c ON c.id=v.customer_id WHERE v.shift_id=?'),
  orders:each('SELECT o.shift_id,o.item,o.qty,o.unit_cents,o.created,o.status,c.name customer FROM orders o JOIN customers c ON c.id=o.customer_id WHERE o.shift_id=?'),
  expenses:all('SELECT category,amount_minor,note,created,state,review_note FROM expense_claims WHERE user_id=?',u.id),leads:all('SELECT name,stage,note,updated FROM leads WHERE user_id=?',u.id),
  targets:all('SELECT month,visits,orders,revenue_minor FROM targets WHERE user_id=?',u.id),activity:all('SELECT event,t FROM audit WHERE user_id=? ORDER BY t',u.id)};
}
const wrongPasswords=new WeakMap();
function limited(db,id){let m=wrongPasswords.get(db);if(!m)wrongPasswords.set(db,m=new Map());let r=m.get(id);if(!r||r.until<Date.now())m.set(id,r={n:0,until:Date.now()+300000});if(r.n>=5)fail(429,'Too many tries. Wait 5 minutes.');return r;}
function confirmPassword(db,u,given){const r=limited(db,u.id),hash=db.prepare('SELECT password FROM users WHERE id=?').get(u.id).password;if(!passwordOk(given,hash)){r.n++;fail(403,'Current password is wrong');}r.n=0;}
export async function handleAccount({db,u,p,m,url,body,audit}){
 if(p==='/api/password'&&m==='POST'){const b=await body();confirmPassword(db,u,b.current);if(b.next===b.current)fail(400,'Choose a different password');let h;try{h=passwordHash(b.next);}catch(e){fail(400,e.message);}
  tx(db,()=>{db.prepare('UPDATE users SET password=? WHERE id=?').run(h,u.id);db.prepare('DELETE FROM sessions WHERE user_id=? AND hash<>?').run(u.id,u.session_hash);audit('password changed');});return ok({ok:true});}
 if(p==='/api/two-step'){
  if(u.role==='executive')fail(403,'Executives sign in on one registered phone instead');const s=security(db,u.id);
  if(m==='GET')return ok({enabled:!!s?.enabled});const b=await body();
  if(m==='POST'&&b.action==='begin'){confirmPassword(db,u,b.password);if(s?.enabled)fail(409,'Two-step sign-in is already on');const secret=base32(randomBytes(20));db.prepare('INSERT INTO user_security VALUES(?,?,0,0) ON CONFLICT(user_id) DO UPDATE SET secret=excluded.secret,enabled=0,last_step=0').run(u.id,secret);
   const slug=db.prepare('SELECT slug FROM tenants WHERE id=?').get(u.tenant).slug;return ok({secret,link:'otpauth://totp/'+encodeURIComponent('FieldForce:'+slug)+'?secret='+secret+'&issuer=FieldForce'});}
  if(m==='POST'&&b.action==='confirm'){if(!s||s.enabled)fail(409,'Start the setup again');const r=limited(db,u.id),step=matchStep(s.secret,b.code,0);if(step===null){r.n++;fail(400,'That code does not match. Check the time on your phone.');}tx(db,()=>{db.prepare('UPDATE user_security SET enabled=1,last_step=? WHERE user_id=?').run(step,u.id);audit('two-step sign-in turned on');});return ok({enabled:true});}
  if(m==='POST'&&b.action==='off'){confirmPassword(db,u,b.password);tx(db,()=>{db.prepare('DELETE FROM user_security WHERE user_id=?').run(u.id);audit('two-step sign-in turned off');});return ok({enabled:false});}
  fail(400,'Unknown action');
 }
 if(p==='/api/audit'&&m==='GET'){admin(u);const before=Number(url.searchParams.get('before'))||Number.MAX_SAFE_INTEGER;
  return ok(db.prepare("SELECT a.id,a.t,a.event,coalesce(x.name,'FieldForce DA') name,x.role FROM audit a LEFT JOIN users x ON x.id=a.user_id WHERE a.tenant=? AND a.id<? ORDER BY a.id DESC LIMIT 100").all(u.tenant,before));}
 if(p==='/api/privacy-settings'){admin(u);if(m==='GET')return ok({retentionDays:db.prepare('SELECT retention_days d FROM tenants WHERE id=?').get(u.tenant).d??30});
  if(m==='PATCH'){const b=await body();if(!Number.isInteger(b.retentionDays)||b.retentionDays<1||b.retentionDays>365)fail(400,'Choose 1 to 365 days');tx(db,()=>{db.prepare('UPDATE tenants SET retention_days=? WHERE id=?').run(b.retentionDays,u.tenant);audit('GPS kept for '+b.retentionDays+' days');});return ok({ok:true});}}
 const match=p.match(/^\/api\/users\/([A-Za-z0-9-]+)\/(export|reset|enable|erase)$/);if(!match)return null;
 const [,id,action]=match,person=db.prepare('SELECT * FROM users WHERE id=? AND tenant=?').get(id,u.tenant);
 if(action==='export'&&m==='GET'){if(!person||(u.role!=='admin'&&u.id!==id))fail(403,'Not authorized');audit('records exported: '+person.name);return ok(exportRecords(db,person));}
 if(m!=='POST')return null;admin(u);if(!person)fail(403,'Not authorized');if(id===u.id||person.role==='admin')fail(400,'Administrator accounts are managed on the server');
 if(action==='reset'){if(!person.enabled)fail(409,'Turn the account on first');return ok(tx(db,()=>{db.prepare('UPDATE users SET password=NULL WHERE id=?').run(id);db.prepare('DELETE FROM sessions WHERE user_id=?').run(id);db.prepare('DELETE FROM user_security WHERE user_id=?').run(id);db.prepare('DELETE FROM ai_user_settings WHERE tenant=? AND user_id=?').run(u.tenant,id);const code=newCode(db,id);audit('new activation code: '+person.name);return {code,expiresInHours:24};}));}
 if(action==='enable'){if(person.enabled)fail(409,'Account is already on');if(person.phone.startsWith('removed-'))fail(409,'Personal data was removed. Invite the person again.');if(person.role==='executive'&&seatsLeft(db,u.tenant)<1)fail(409,'Executive seat limit exceeded');
  return ok(tx(db,()=>{db.prepare('UPDATE users SET enabled=1,password=NULL WHERE id=?').run(id);const code=newCode(db,id);audit('account turned on: '+person.name);return {code,expiresInHours:24};}));}
 const b=await body();if(person.enabled)fail(409,'Turn the account off first');if(b.confirm!==person.name)fail(400,'Type the exact name to confirm');
 return ok(tx(db,()=>{const shifts=db.prepare('SELECT * FROM shifts WHERE user_id=?').all(id);for(const s of shifts)deleteGps(db,s);
  db.prepare('DELETE FROM ai_user_settings WHERE tenant=? AND user_id=?').run(u.tenant,id);db.prepare('DELETE FROM user_profiles WHERE user_id=?').run(id);db.prepare('DELETE FROM user_security WHERE user_id=?').run(id);db.prepare('DELETE FROM invites WHERE user_id=?').run(id);db.prepare('DELETE FROM sessions WHERE user_id=?').run(id);
  db.prepare("UPDATE users SET name='Former employee',phone=?,password=NULL WHERE id=?").run('removed-'+id,id);
  db.prepare('UPDATE audit SET event=? WHERE tenant=? AND event LIKE ?').run('employee record changed',u.tenant,'%: '+person.name.replace(/[%_]/g,'_'));
  audit('personal data removed for one former employee');return {ok:true};}));
}
