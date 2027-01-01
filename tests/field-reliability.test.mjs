import test from 'node:test';import assert from 'node:assert/strict';import {createServer} from '../server/app.mjs';import {checkInLocation} from '../server/metrics.mjs';
async function start(t){
 const {server,db}=createServer({demo:true,dbPath:':memory:'});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));const base='http://127.0.0.1:'+server.address().port;
 const req=async(p,tok=null,m='GET',b=null)=>{const r=await fetch(base+p,{method:m,headers:{...(tok?{Authorization:'Bearer '+tok}:{}),...(b?{'Content-Type':'application/json'}:{})},...(b?{body:JSON.stringify(b)}:{})});return{status:r.status,data:await r.json()}};
 const login=async phone=>(await req('/api/login',null,'POST',{company:'demo',phone,password:'FieldForceDemo!2026',deviceId:'reliability-device-0001'})).data.token;
 const shift=async tok=>(await req('/api/shifts/start',tok,'POST',{consent:true,version:'work-location-v1',vehicle:'car'})).data;
 return {db,req,login,shift};
}
const near={lat:11.018,lon:76.958,accuracy:10},delhi={lat:28.6,lon:77.2,accuracy:10};
for(const [name,skew] of [['fast',120000],['slow',-120000],['one day fast',86400000]])test('a phone clock that is '+name+' never blocks visits, GPS or End Work',async t=>{
 const {req,login,shift}=await start(t),tok=await login('+919000000108'),began=await shift(tok),s=began.shift;assert.ok(Math.abs(began.now-Date.now())<5000);
 const pts=[{id:'good',t:Date.now(),...near},{id:'bad',t:Date.now()+skew,...near}],p=await req('/api/shifts/'+s.id+'/points',tok,'POST',{points:pts});
 assert.equal(p.status,200);assert.deepEqual(new Set(p.data.accepted),new Set(['good','bad']));assert.equal(p.data.skipped,1);
 const ev=(id,kind,d=0)=>({id,kind,t:Date.now()+skew+d,payload:{customerId:'c0'}}),batch=[ev('a','arrive'),ev('d','depart',5)];
 assert.equal((await req('/api/shifts/'+s.id+'/events',tok,'POST',{events:batch})).status,200);
 assert.equal((await req('/api/shifts/'+s.id+'/events',tok,'POST',{events:batch})).status,200,'replay is safe');
 const end=await req('/api/shifts/'+s.id+'/end',tok,'POST',{time:Date.now()+skew});assert.equal(end.status,200);assert.ok(end.data.finish>=s.start&&end.data.finish<=Date.now()+30000);
 const h=(await req('/api/history/'+s.id,await login('+919000000001'))).data;assert.equal(h.visits.length,1);assert.ok(h.visits[0].arrive>=s.start&&h.visits[0].arrive<=Date.now());
 assert.notEqual((await shift(tok)).shift.id,s.id);
});
test('check-ins are compared with the shop position and shown to the manager',async t=>{
 const now=1e12;assert.equal(checkInLocation([{t:now,...near}],now,near).location,'near');
 assert.equal(checkInLocation([{t:now,...delhi}],now,near).location,'far');
 assert.equal(checkInLocation([],now,near).location,'unknown');
 assert.equal(checkInLocation([{t:now,...delhi,accuracy:900}],now,near).location,'unknown','poor GPS accuses nobody');
 assert.equal(checkInLocation([{t:now-1200000,...near}],now,near).location,'near','standing still sends no new samples');
 assert.equal(checkInLocation([{t:now-3600000,...delhi}],now,near).location,'unknown','an old position proves nothing');
 assert.equal(checkInLocation([{t:now-60000,...delhi},{t:now+60000,...near}],now,near).location,'near');
 const {req,login,shift}=await start(t),tok=await login('+919000000108'),manager=await login('+919000000001'),s=(await shift(tok)).shift;
 await req('/api/shifts/'+s.id+'/points',tok,'POST',{points:[{id:'p',t:Date.now(),...delhi}]});
 assert.equal((await req('/api/shifts/'+s.id+'/events',tok,'POST',{events:[{id:'a',kind:'arrive',t:Date.now(),payload:{customerId:'c0'}}]})).status,200,'flagged, not blocked');
 const v=(await req('/api/history/'+s.id,manager)).data.visits[0];assert.equal(v.location,'far');assert.ok(v.shopMeters>1000000);assert.equal('shop_lat' in v,false);
 assert.equal((await req('/api/team',manager)).data.find(x=>x.id==='exec8').farCheckIns,1);
 assert.equal((await req('/api/field/timeline?userId=exec8',manager)).data.events.find(x=>x.kind==='Shop check-in').location,'far');
});
test('sign-in lasts for the whole shift and is not renewed without one',async t=>{
 const {db,req,login,shift}=await start(t),tok=await login('+919000000108'),left=()=>db.prepare("SELECT expires FROM sessions WHERE user_id='exec8'").get().expires-Date.now(),old=()=>db.prepare("UPDATE sessions SET expires=? WHERE user_id='exec8'").run(Date.now()+60000);
 old();await req('/api/me',tok);assert.ok(left()<61000,'no shift, no renewal');
 const s=(await shift(tok)).shift;assert.ok(left()>23*3600000);
 old();await req('/api/me',tok);assert.ok(left()>23*3600000,'renewed during the shift');
 await req('/api/shifts/'+s.id+'/end',tok,'POST',{time:Date.now()});old();await req('/api/me',tok);assert.ok(left()<61000);
 db.prepare("UPDATE sessions SET expires=? WHERE user_id='exec8'").run(Date.now()-1);assert.equal((await req('/api/me',tok)).status,401,'an expired sign-in stays expired');
});
