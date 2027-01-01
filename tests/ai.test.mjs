import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from '../server/app.mjs';
import {passwordHash} from '../server/db.mjs';
import {companySettings,localDate} from '../server/international.mjs';

const testMaster='ab'.repeat(32),fakeKey='synthetic-ai-key-NOT-REAL-123';
async function fixture(t,{configured=true,customEndpoint=''}={}){
 const calls=[];let behavior='ok';
 const mock=async(url,options)=>{
  calls.push({url,headers:options.headers,body:JSON.parse(options.body),redirect:options.redirect});
  if(behavior==='fail')return new Response(JSON.stringify({error:fakeKey}),{status:401});
  if(behavior==='timeout')throw Error('synthetic timeout '+fakeKey);
  if(behavior==='huge')return new Response('x'.repeat(140000));
  const txt='<img src=x onerror=alert(1)> Mock summary '+fakeKey;
  const result=url.includes('anthropic.com')?{content:[{type:'text',text:txt}]}:url.includes('googleapis.com')?{candidates:[{content:{parts:[{text:txt}]}}]}:{choices:[{message:{content:txt}}]};
  return new Response(JSON.stringify(result),{headers:{'Content-Type':'application/json'}});
 };
 const {db,server}=createServer({demo:true,dbPath:':memory:',aiMasterKey:configured?testMaster:'',aiFetch:mock,aiCustomEndpoint:customEndpoint});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 const base='http://127.0.0.1:'+server.address().port;
 const req=async(path,tok,method='GET',body)=>{const r=await fetch(base+path,{method,headers:{...(tok?{Authorization:'Bearer '+tok}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json()}};
 const login=async (phone,company='demo')=>(await req('/api/login',null,'POST',{company,phone,password:'FieldForceDemo!2026'})).data.token;
 const admin=await login('+919000000000'),manager=await login('+919000000001'),exec=await login('+919000000108');
 const date=localDate(Date.now(),companySettings(db,'demo').timezone);
 return {db,server,base,req,login,admin,manager,exec,date,calls,setBehavior:v=>behavior=v};
}
const set=(f,tok,provider='openai',model='mock-model',apiKey=fakeKey)=>f.req('/api/ai/settings',tok,'PATCH',{provider,model,apiKey});
const enable=(f,tok,enabled=true)=>f.req('/api/ai/policy',tok,'PATCH',{enabled,acknowledged:true});
const report=(f,type='overview')=>({type,from:f.date,to:f.date,question:'Summarize totals and suggest next steps'});
test('AI is disabled by default, key not configured, existing functionality intact',async t=>{
 const f=await fixture(t,{configured:false});
 assert.equal((await f.req('/api/ai/settings',null)).status,401);
 assert.equal((await f.req('/api/ai/settings',f.exec)).status,403);
 const r=await f.req('/api/ai/settings',f.admin);assert.equal(r.status,200);assert.equal(r.data.serverReady,false);assert.equal(r.data.companyEnabled,false);
 assert.equal((await enable(f,f.admin)).status,400);assert.equal((await set(f,f.admin)).status,409);
 assert.equal((await f.req('/api/team',f.manager)).status,200);assert.equal(f.calls.length,0);
});
test('company policy, personal encrypted credentials, validation and safe provider adapters',async t=>{
 const f=await fixture(t,{customEndpoint:'http://127.0.0.1:11434/v1/chat/completions'});
 assert.equal((await enable(f,f.manager)).status,403);
 assert.equal((await set(f,f.manager)).status,403);
 assert.equal((await f.req('/api/ai/policy',f.admin,'PATCH',{enabled:true})).status,400);
 assert.equal((await enable(f,f.admin)).status,200);
 assert.equal((await set(f,f.admin,'constructor')).status,400);
 assert.equal((await set(f,f.admin,'gemini','../../evil')).status,400);
 assert.equal((await set(f,f.admin,'openai','mock-model','bad\nheader')).status,400);
 assert.equal((await set(f,f.admin)).status,200);
 const row=f.db.prepare('SELECT * FROM ai_user_settings WHERE user_id=?').get('admin');
 assert(row.secret&&!row.secret.includes(fakeKey));assert.equal(row.secret.split('.').length,3);
 const info=await f.req('/api/ai/settings',f.admin);assert.equal(info.data.hasKey,true);assert(!JSON.stringify(info).includes(fakeKey));assert(!JSON.stringify(info).includes(row.secret));
 assert.equal((await f.req('/api/ai/settings',f.manager)).data.hasKey,false);
 assert.equal((await f.req('/api/ai/test',f.admin,'POST',{consent:false})).status,400);assert.equal(f.calls.length,0);
 const cases=[['openai','mock-model','https://api.openai.com/v1/chat/completions','Authorization'],['anthropic','mock-claude','https://api.anthropic.com/v1/messages','x-api-key'],['gemini','mock-gemini','https://generativelanguage.googleapis.com/v1beta/models/mock-gemini:generateContent','x-goog-api-key'],['openrouter','vendor/mock','https://openrouter.ai/api/v1/chat/completions','Authorization'],['compatible','mock-local','http://127.0.0.1:11434/v1/chat/completions','Authorization']];
 for(const [provider,model,url,header] of cases){
  assert.equal((await set(f,f.admin,provider,model)).status,200);
  assert.equal((await f.req('/api/ai/test',f.admin,'POST',{consent:true})).status,200);
  const call=f.calls.at(-1);assert.equal(call.url,url);assert.equal(call.redirect,'error');assert.equal(call.headers[header],header==='Authorization'?'Bearer '+fakeKey:fakeKey);
  assert(!JSON.stringify(call.body).includes(fakeKey));assert(!JSON.stringify(call.body).includes('Demo customer'));assert(!JSON.stringify(call.body).includes('tools'));
 }
 assert.equal((await f.req('/api/ai/test',f.admin,'POST',{consent:true})).status,429);
 assert.equal((await f.req('/api/ai/settings',f.admin,'DELETE')).status,200);
 assert.equal((await f.req('/api/ai/settings',f.admin)).data.hasKey,false);
 assert.equal(f.db.prepare('SELECT count(*) n FROM ai_user_settings').get().n,0);
});
test('preview is scoped, aggregate-only, consent-bound and rejects changed data',async t=>{
 const f=await fixture(t);await enable(f,f.admin);await set(f,f.admin);await set(f,f.manager);
 const {db}=f,now=Date.now();
 db.prepare("INSERT INTO tenants VALUES('other','other','OTHER SECRET COMPANY',30)").run();const pw=passwordHash('FieldForceDemo!2026');
 for(const [id,tenant,team,phone,name,role] of [['anotherManager','other','Coimbatore','+919888888888','OTHER MANAGER','manager'],['otherExec','other','Coimbatore','+919888888887','OTHER SECRET EMPLOYEE','executive'],['differentTeam','demo','Another team','+919888888886','OTHER TEAM EMPLOYEE','executive']])db.prepare('INSERT INTO users(id,tenant,team,phone,name,role,password) VALUES(?,?,?,?,?,?,?)').run(id,tenant,team,phone,name,role,pw);
 for(const [id,tenant,team] of [['otherShop','other','Coimbatore'],['differentShop','demo','Another team']])db.prepare('INSERT INTO customers VALUES(?,?,?,?,?,?,?)').run(id,tenant,team,'SECRET CUSTOMER NAME','SECRET STREET 499',12.123456,77.123456);
 for(const [id,user,shop] of [['foreignShift','otherExec','otherShop'],['teamShift','differentTeam','differentShop']]){
  db.prepare('INSERT INTO shifts VALUES(?,?,?,?,?,?)').run(id,user,now-10000,now+3600000,now,'synthetic');
  db.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?,?,?)').run(id+'order',id,shop,'CONFIDENTIAL PRODUCT',111,99999,now,'ordered');
  db.prepare('INSERT INTO visits VALUES(?,?,?,?,?)').run(id+'visit',id,shop,now-1000,now);
 }
 const b=report(f),pr=await f.req('/api/ai/preview',f.manager,'POST',b);assert.equal(pr.status,200);assert.equal(f.calls.length,0);
 assert.equal(pr.data.snapshot.scope,'your assigned team');assert.equal(pr.data.snapshot.actualVisits.count,8);
 for(const secret of ['OTHER SECRET','OTHER TEAM','SECRET CUSTOMER','SECRET STREET','CONFIDENTIAL PRODUCT','12.123456','77.123456','+919','exec0','demo-shift'])assert(!JSON.stringify(pr.data.snapshot).includes(secret),secret);
 const company=await f.req('/api/ai/preview',f.admin,'POST',b);assert.equal(company.data.snapshot.actualVisits.count,9);
 const other=await f.login('+919888888888','other');assert(other);assert.equal((await f.req('/api/ai/settings',other)).data.companyEnabled,false);
 assert.equal((await f.req('/api/ai/preview',f.manager,'POST',{...b,type:'inventory'})).status,403);
 assert.equal((await f.req('/api/ai/generate',f.manager,'POST',{...b,previewHash:pr.data.previewHash})).status,400);
 assert.equal((await f.req('/api/ai/generate',f.manager,'POST',{...b,question:'changed',previewHash:pr.data.previewHash,consent:true})).status,409);
 assert.equal((await f.req('/api/ai/generate',f.admin,'POST',{...b,previewHash:pr.data.previewHash,consent:true})).status,409);
 db.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?,?,?)').run('new-order','demo-shift-0','c0','NEW ITEM',1,1234,now,'ordered');
 assert.equal((await f.req('/api/ai/generate',f.manager,'POST',{...b,previewHash:pr.data.previewHash,consent:true})).status,409);assert.equal(f.calls.length,0);
 const fresh=await f.req('/api/ai/preview',f.manager,'POST',b);
 const out=await f.req('/api/ai/generate',f.manager,'POST',{...b,previewHash:fresh.data.previewHash,consent:true});
 assert.equal(out.status,200);assert.equal(out.data.snapshot.scope,'your assigned team');assert(out.data.text.includes('[credential removed]'));assert(!JSON.stringify(out).includes(fakeKey));
 const sent=JSON.parse(f.calls[0].body.messages[1].content);assert.deepEqual(sent.snapshot,fresh.data.snapshot);assert.equal(sent.question,b.question);assert.equal(f.calls.length,1);
 assert.equal(db.prepare("SELECT count(*) n FROM orders WHERE id='new-order'").get().n,1);
 const audit=db.prepare("SELECT event FROM audit WHERE event LIKE 'AI %'").all();assert(!JSON.stringify(audit).includes(fakeKey));assert(!JSON.stringify(audit).includes(b.question));
 await enable(f,f.admin,false);assert.equal((await f.req('/api/ai/generate',f.manager,'POST',{...b,previewHash:fresh.data.previewHash,consent:true})).status,403);assert.equal(f.calls.length,1);
});
test('invoice balances, currencies, stock signals and errors are reliable; no live calls',async t=>{
 const f=await fixture(t);await enable(f,f.admin);await set(f,f.admin);await set(f,f.manager);
 const {db}=f,now=Date.now();
 db.prepare('INSERT INTO products VALUES(?,?,?,?,?,?)').run('p-test','demo','sku-test','PRIVATE PRODUCT',450,1);
 db.prepare('INSERT INTO inventory VALUES(?,?,?)').run('demo','p-test',8);
 db.prepare('INSERT INTO reorder_policy VALUES(?,?,?)').run('demo','p-test',10);
 db.prepare('INSERT INTO suppliers VALUES(?,?,?,?,?)').run('supplier-test','demo','s-test','PRIVATE SUPPLIER','not sent');
 db.prepare('INSERT INTO supplier_pos VALUES(?,?,?,?,?,?,?,?,?,?)').run('po-test','demo','supplier-test','p-test',1,0,20,f.date,now,'open');
 const stock=await f.req('/api/ai/preview',f.admin,'POST',report(f,'inventory'));assert.equal(stock.status,200);assert.equal(stock.data.snapshot.inventory.productsWithReplenishmentSuggestion,1);assert.equal(stock.data.snapshot.inventory.suggestedReplenishmentUnits,1);assert(!JSON.stringify(stock).includes('PRIVATE'));
 const invoiceSql='INSERT INTO dist_invoices VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)';
 for(const [id,n,team,currency,minor] of [['bill1',1,'Coimbatore','INR',2],['bill2',2,'Coimbatore','OMR',3],['bill3',3,'Different team','INR',2]]){
  db.prepare(invoiceSql).run(id,'demo',n,'basket','synthetic-'+id,'c0',team,'PRIVATE SELLER','PRIVATE BUYER','PRIVATE ADDRESS',currency,minor,'2020-01-01',now);
  db.prepare('INSERT INTO invoice_items VALUES(?,?,?,?,?,?,?)').run(id+'item',id,'line','p-test','PRIVATE PRODUCT',2,500);
 }
 db.prepare('INSERT INTO invoice_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?)').run('rec1','demo','bill1','r1',250,'cash','PRIVATE REF','manager','approved',now,now);
 db.prepare('INSERT INTO invoice_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?)').run('rec2','demo','bill1','r2',100,'cash','PRIVATE REF 2','manager','pending',now,null);
 const inv=await f.req('/api/ai/preview',f.manager,'POST',report(f,'collections'));assert.equal(inv.status,200);let rows=inv.data.snapshot.invoiceBalances;
 assert.equal(rows.length,2);assert.equal(rows[0].currency,'INR');assert.equal(rows[0].issuedMinor,1000);assert.equal(rows[0].paidMinor,250);assert.equal(rows[0].dueMinor,750);assert.equal(rows[0].pendingMinor,100);assert.equal(rows[0].overdueInvoices,1);assert(!JSON.stringify(inv).includes('PRIVATE'));
 assert.equal((await f.req('/api/ai/preview',f.admin,'POST',{...report(f),from:'2026-01-01'})).status,400);
 f.setBehavior('fail');let r=await f.req('/api/ai/test',f.admin,'POST',{consent:true});assert.equal(r.status,502);assert(!JSON.stringify(r).includes(fakeKey));
 f.setBehavior('timeout');r=await f.req('/api/ai/test',f.admin,'POST',{consent:true});assert.equal(r.status,502);assert(!JSON.stringify(r).includes(fakeKey));
 f.setBehavior('huge');r=await f.req('/api/ai/test',f.admin,'POST',{consent:true});assert.equal(r.status,502);
 // Admin reset invalidates the employee's sessions and stored provider credential.
 assert.equal((await f.req('/api/users/manager/reset',f.admin,'POST',{})).status,200);
 assert(!db.prepare("SELECT 1 FROM ai_user_settings WHERE user_id='manager'").get());
 assert.equal((await f.req('/api/ai/settings',f.manager)).status,401);
});
test('invalid compatible endpoint is ignored and the existing app remains available',async t=>{
 const f=await fixture(t,{customEndpoint:'http://169.254.169.254/latest/chat/completions'});
 const r=await f.req('/api/ai/settings',f.admin);assert.equal(r.status,200);assert.equal(r.data.customEndpointIgnored,true);assert(!r.data.providers.some(p=>p.id==='compatible'));assert.equal((await f.req('/api/team',f.manager)).status,200);
 await enable(f,f.admin);assert.equal((await set(f,f.admin,'compatible','model')).status,400);assert.equal(f.calls.length,0);
});
