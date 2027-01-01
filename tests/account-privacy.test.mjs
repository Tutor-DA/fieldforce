import test from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync,rmSync,readFileSync,readdirSync} from 'node:fs';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {createServer} from '../server/app.mjs';import {totp,base32} from '../server/account.mjs';import {cleanUp} from '../server/shifts.mjs';import {backup,restore} from '../server/backup.mjs';import {openDb} from '../server/db.mjs';
const PASS='FieldForceDemo!2026',NEXT='A-new-password-2027',DAY=86400000,device='account-test-device-001';
async function start(t,options={}){
 const {server,db}=createServer({demo:true,dbPath:':memory:',...options});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));const base='http://127.0.0.1:'+server.address().port;
 const req=async(p,tok=null,m='GET',b=null,headers={})=>{const r=await fetch(base+p,{method:m,headers:{...headers,...(tok?{Authorization:'Bearer '+tok}:{}),...(b?{'Content-Type':'application/json'}:{})},...(b?{body:JSON.stringify(b)}:{})});return{status:r.status,data:r.headers.get('content-type').includes('json')?await r.json():await r.text()}};
 const sign=(phone,password=PASS,extra={},headers={})=>req('/api/login',null,'POST',{company:'demo',phone,password,deviceId:device,...extra},headers),login=async(...a)=>(await sign(...a)).data.token;
 return {db,req,sign,login};
}
const EXEC='+919000000108',MANAGER='+919000000001',ADMIN='+919000000000';
test('RFC 6238 codes match the published example',()=>{const s=base32(Buffer.from('12345678901234567890'));assert.equal(totp(s,1),'287082');assert.equal(totp(s,37037036),'081804');});
test('people can change their password; other sign-ins end',async t=>{
 const {req,sign,login}=await start(t),a=await login(MANAGER),b=await login(MANAGER);
 assert.equal((await req('/api/password',a,'POST',{current:'wrong-password-1',next:NEXT})).status,403);assert.equal((await req('/api/password',a,'POST',{current:PASS,next:'short'})).status,400);
 assert.equal((await req('/api/password',a,'POST',{current:PASS,next:NEXT})).status,200);assert.equal((await req('/api/me',a)).status,200);assert.equal((await req('/api/me',b)).status,401);
 assert.equal((await sign(MANAGER)).status,401);assert.equal((await sign(MANAGER,NEXT)).status,200);
 for(let i=0;i<5;i++)await req('/api/password',a,'POST',{current:'wrong-password-1',next:PASS});assert.equal((await req('/api/password',a,'POST',{current:NEXT,next:PASS})).status,429);
});
test('administrator resets a password, turns accounts off and on, within the seat limit',async t=>{
 const {db,req,sign,login}=await start(t),admin=await login(ADMIN),exec=await login(EXEC);
 assert.equal((await req('/api/users/exec8/reset',await login(MANAGER),'POST',{})).status,403);assert.equal((await req('/api/users/admin/reset',admin,'POST',{})).status,400);
 const r=await req('/api/users/exec8/reset',admin,'POST',{});assert.equal(r.status,200);assert.equal((await req('/api/me',exec)).status,401);assert.equal((await sign(EXEC)).status,401);
 const go={company:'demo',phone:EXEC,code:r.data.code,password:NEXT};assert.equal((await req('/api/activate',null,'POST',go)).status,200);assert.equal((await req('/api/activate',null,'POST',go)).status,400,'code works once');
 const tok=await login(EXEC,NEXT),s=(await req('/api/shifts/start',tok,'POST',{consent:true,version:'work-location-v1'})).data.shift;
 assert.equal((await req('/api/users/exec8',admin,'PATCH',{enabled:false})).status,200);assert.equal((await req('/api/me',tok)).status,401);assert.ok(db.prepare('SELECT finish FROM shifts WHERE id=?').get(s.id).finish);
 db.prepare('INSERT INTO tenant_entitlements VALUES(?,?,?,?)').run('demo',9,'Test',1);assert.equal((await req('/api/users/exec8/enable',admin,'POST',{})).status,409);
 db.prepare('UPDATE tenant_entitlements SET seat_limit=10').run();assert.equal((await req('/api/users/exec8/enable',admin,'POST',{})).status,200);
});
test('two-step sign-in: needed after setup, each code works once, can be turned off',async t=>{
 const {req,sign,login}=await start(t),tok=await login(MANAGER);assert.equal((await req('/api/two-step',await login(EXEC))).status,403);
 assert.equal((await req('/api/two-step',tok,'POST',{action:'begin',password:'wrong-password-1'})).status,403);
 const {secret}=(await req('/api/two-step',tok,'POST',{action:'begin',password:PASS})).data,step=Math.floor(Date.now()/30000);assert.equal((await sign(MANAGER)).status,200,'not needed before it is confirmed');
 assert.equal((await req('/api/two-step',tok,'POST',{action:'confirm',code:totp(secret,step)})).status,200);
 const ask=await sign(MANAGER);assert.equal(ask.status,401);assert.equal(ask.data.twoStep,true);assert.equal((await sign(MANAGER,PASS,{otp:totp(secret,step)})).status,401,'used code');
 assert.equal((await sign(MANAGER,PASS,{otp:totp(secret,step+1)})).status,200);
 assert.equal((await req('/api/two-step',tok,'POST',{action:'off',password:PASS})).status,200);assert.equal((await sign(MANAGER)).status,200);
});
test('a break stops the record: no GPS, not counted as duty, replay is safe',async t=>{
 const {db,req,login}=await start(t),tok=await login(EXEC),manager=await login(MANAGER),s=(await req('/api/shifts/start',tok,'POST',{consent:true,version:'work-location-v1'})).data.shift,now=Date.now(),from=now-60*60000;
 db.prepare('UPDATE shifts SET start=? WHERE id=?').run(from,s.id);const at=(id,m)=>({id,t:from+m*60000,lat:11,lon:77+m/1000,accuracy:10}),ev=(id,kind,m,payload={})=>({id,kind,t:from+m*60000,payload}),send=events=>req('/api/shifts/'+s.id+'/events',tok,'POST',{events});
 await req('/api/shifts/'+s.id+'/points',tok,'POST',{points:[at('p1',9),at('p2',15)]});
 const batch=[ev('b1','pause',10),ev('b2','resume',40)];assert.equal((await send(batch)).status,200);assert.equal((await send(batch)).status,200);assert.equal(db.prepare('SELECT count(*) n FROM shift_breaks').get().n,1);
 const p=await req('/api/shifts/'+s.id+'/points',tok,'POST',{points:[at('p3',20),at('p4',41)]});assert.equal(p.data.skipped,1);assert.deepEqual(new Set(p.data.accepted),new Set(['p3','p4']));
 let h=(await req('/api/history/'+s.id,manager)).data;assert.deepEqual(h.points.map(x=>x.id),['p1','p4']);assert.equal(h.breakMinutes,30);assert.ok(Math.abs(h.elapsedMinutes-30)<=1);assert.equal(h.distanceKm,0,'route is not joined across a break');
 await send([ev('b3','pause',50)]);h=(await req('/api/history/'+s.id,manager)).data;assert.equal(h.status,'On break');assert.equal((await req('/api/shifts/current',tok)).data.shift.onBreak,true);
 await send([ev('v1','arrive',55,{customerId:'c0'})]);assert.equal((await req('/api/shifts/current',tok)).data.shift.onBreak,false,'a visit ends the break');
 await send([ev('b4','pause',58)]);await req('/api/shifts/'+s.id+'/end',tok,'POST',{time:Date.now()});assert.equal(db.prepare('SELECT count(*) n FROM shift_breaks WHERE finish IS NULL').get().n,0);
});
test('leads and expenses recorded without internet arrive once',async t=>{
 const {db,req,login}=await start(t),tok=await login(EXEC),s=(await req('/api/shifts/start',tok,'POST',{consent:true,version:'work-location-v1'})).data.shift,events=[{id:'l1',kind:'lead',t:Date.now(),payload:{name:'New shop',note:''}},{id:'x1',kind:'expense',t:Date.now(),payload:{category:'fuel',amountMinor:5000,note:'Petrol'}}];
 for(let i=0;i<2;i++)assert.equal((await req('/api/shifts/'+s.id+'/events',tok,'POST',{events})).status,200);
 assert.equal(db.prepare("SELECT count(*) n FROM leads WHERE user_id='exec8'").get().n,1);assert.equal(db.prepare("SELECT state FROM expense_claims WHERE user_id='exec8'").get().state,'submitted');
});
test('old GPS is deleted, reports and check-in warnings stay',async t=>{
 const {db,req,login}=await start(t),admin=await login(ADMIN),before=(await req('/api/history/demo-shift-7',admin)).data;assert.ok(before.points.length&&before.distanceKm>0);
 assert.equal(cleanUp(db),0,'recent GPS stays');assert.equal((await req('/api/privacy-settings',admin,'PATCH',{retentionDays:0})).status,400);assert.equal((await req('/api/privacy-settings',admin,'PATCH',{retentionDays:7})).status,200);
 const removed=cleanUp(db,Date.now()+8*DAY);assert.ok(removed>0);const again=await login(ADMIN),after=(await req('/api/history/demo-shift-7',again)).data;
 assert.equal(after.points.length,0);assert.equal(after.distanceKm,before.distanceKm);assert.equal(after.visits[0].location,before.visits[0].location);assert.equal(after.gpsDeleted,true);
 assert.equal(db.prepare('SELECT count(*) n FROM sessions').get().n,1,'expired sign-ins are removed too');
});
test('activity log, export and removal of one employee',async t=>{
 const {db,req,login}=await start(t),admin=await login(ADMIN),manager=await login(MANAGER),exec=await login(EXEC);
 assert.equal((await req('/api/audit',manager)).status,403);assert.ok((await req('/api/audit',admin)).data.some(x=>x.event==='login'&&x.name==='Executive 9'));
 assert.equal((await req('/api/users/exec0/export',exec)).status,403);assert.equal((await req('/api/users/exec8/export',exec)).status,200);const e=(await req('/api/users/exec0/export',admin)).data;assert.equal(e.gps.length,40);assert.equal(JSON.stringify(e).includes('scrypt')||'password' in e.profile,false);
 assert.equal((await req('/api/users/exec0/erase',admin,'POST',{confirm:'Executive 1'})).status,409,'must be turned off first');await req('/api/users/exec0',admin,'PATCH',{enabled:false});
 assert.equal((await req('/api/users/exec0/erase',admin,'POST',{confirm:'executive'})).status,400);assert.equal((await req('/api/users/exec0/erase',admin,'POST',{confirm:'Executive 1'})).status,200);
 const u=db.prepare("SELECT * FROM users WHERE id='exec0'").get();assert.equal(u.name,'Former employee');assert.equal(u.password,null);assert.ok(!u.phone.includes('9190'));assert.equal(db.prepare("SELECT count(*) n FROM points WHERE shift_id='demo-shift-0'").get().n,0);
 assert.equal(db.prepare("SELECT count(*) n FROM orders WHERE shift_id='demo-shift-0'").get().n,1,'sales records stay');assert.equal(db.prepare("SELECT count(*) n FROM audit WHERE event LIKE '%: Executive 1'").get().n,0);
});
test('behind the web server, one visitor cannot lock out another',async t=>{
 const {sign}=await start(t,{trustProxy:true});for(let i=0;i<5;i++)await sign(MANAGER,'wrong-password-1',{},{'X-Real-IP':'203.0.113.5'});
 assert.equal((await sign(MANAGER,PASS,{},{'X-Real-IP':'203.0.113.5'})).status,429);assert.equal((await sign(MANAGER,PASS,{},{'X-Real-IP':'203.0.113.6'})).status,200);
});
test('encrypted backup can be restored, only with the key, never over a file',t=>{
 const dir=mkdtempSync(join(tmpdir(),'ff-backup-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));const path=join(dir,'live.db'),secret='test-only-key-1234567890',folder=join(dir,'b');
 const {server,db}=createServer({demo:true,dbPath:path});const file=backup({dbPath:path,folder,secret});db.close();server.removeAllListeners('close');
 assert.equal(readFileSync(file).includes('Demo Marketing Head'),false);assert.deepEqual(readdirSync(folder).length,1);
 assert.throws(()=>backup({dbPath:path,folder,secret:'short'}),/20/);assert.throws(()=>restore({file,target:join(dir,'x.db'),secret:'another-wrong-key-123456'}),/Wrong key/);
 const target=join(dir,'back.db');assert.equal(restore({file,target,secret}),12);assert.throws(()=>restore({file,target,secret}),/already exists/);const r=openDb(target);assert.equal(r.prepare('SELECT count(*) n FROM users').get().n,12);r.close();
 for(let i=1;i<=3;i++)backup({dbPath:path,folder,secret,keep:2,now:new Date(Date.now()+i*1000)});assert.equal(readdirSync(folder).length,2);
});

test('activation codes are short, forgiving to type, and limited to ten tries',async t=>{
 const {req,sign,login}=await start(t),admin=await login(ADMIN),r=await req('/api/users/exec8/reset',admin,'POST',{}),code=r.data.code;
 assert.match(code,/^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){2}$/);const go={company:'demo',phone:EXEC,password:NEXT};
 const typed=' '+code.toLowerCase().replaceAll('-',' ').replaceAll('0','o').replaceAll('1','l');assert.equal((await req('/api/activate',null,'POST',{...go,code:typed})).status,200);assert.equal((await sign(EXEC,NEXT)).status,200);
 const again=(await req('/api/users/exec8/reset',admin,'POST',{})).data.code;assert.notEqual(again,code);for(let i=0;i<10;i++)assert.equal((await req('/api/activate',null,'POST',{...go,code:'0000-0000-0000'})).status,400);
 assert.equal((await req('/api/activate',null,'POST',{...go,code:again})).status,429);
});
