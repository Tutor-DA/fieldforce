// Automated UI smoke test in a fresh, headless Chrome profile against ONLY a synthetic local server.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {createServer} from '../server/app.mjs';
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile=await mkdtemp(join(tmpdir(),'fieldforce-ui-'));
const {server}=createServer({dbPath:':memory:',demo:true});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
const child=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
const pause=ms=>new Promise(r=>setTimeout(r,ms));let ws;
try{
 let port;for(let i=0;i<120;i++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);if(port)break;}catch{}await pause(250);}assert.ok(port,'Headless Chrome debugging port');
 const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();const tab=tabs.find(x=>x.type==='page');assert.ok(tab);
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true})});
 let id=0,pending=new Map(),errs=[];ws.addEventListener('message',e=>{const x=JSON.parse(e.data);if(x.id&&pending.has(x.id)){const [r,j]=pending.get(x.id);pending.delete(x.id);x.error?j(Error(x.error.message)):r(x.result);}else if(x.method==='Runtime.exceptionThrown')errs.push(x.params.exceptionDetails.text+' '+(x.params.exceptionDetails.exception?.description||''));});
 function send(method,params={}){const n=++id;return new Promise((r,j)=>{pending.set(n,[r,j]);ws.send(JSON.stringify({id:n,method,params}));setTimeout(()=>{if(pending.has(n)){pending.delete(n);j(Error('CDP timeout '+method));}},20000).unref();});}
 async function evaluate(expression){const x=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description||x.exceptionDetails.text);return x.result.value;}
 async function until(expression){for(let i=0;i<100;i++){try{if(await evaluate(expression))return;}catch{}await pause(200);}throw Error('UI condition not reached: '+expression+'; status='+JSON.stringify(await evaluate("document.querySelector('#retailNotice')?.textContent || document.querySelector('#notice')?.textContent || ''"))+'; client errors='+errs.join(', '));}
 await send('Runtime.enable');await send('Page.enable');
 const req=async(p,tok=null,m='GET',body=null)=>{const r=await fetch(url+p,{method:m,headers:{...(tok?{Authorization:'Bearer '+tok}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});const data=await r.json();if(!r.ok)throw Error(p+' '+JSON.stringify(data));return data};
 const login=async phone=>(await req('/api/login',null,'POST',{company:'demo',phone,password:'FieldForceDemo!2026'})).token,admin=await login('+919000000000'),manager=await login('+919000000001');
 const shop=(await req('/api/field/shops',admin,'POST',{shopCode:'DEMO-RETAIL',name:'Demo Sunrise Retail',address:'Synthetic test shop',lat:11.0168,lon:76.9558,userId:'exec8'})).id;
 const other=(await req('/api/field/shops',admin,'POST',{shopCode:'DEMO-SALES',name:'Demo Corner Store',address:'Synthetic test shop',lat:11.0394,lon:76.9713,userId:'exec8'})).id;
 const invite=await req('/api/dist/retailers',admin,'POST',{customerId:shop,shopCode:'RETAIL01'});await req('/api/retail/activate',null,'POST',{company:'demo',shopCode:'RETAIL01',code:invite.invite,password:'SyntheticRetail!2026'});
 const wh=(await req('/api/dist/locations',admin,'POST',{kind:'warehouse',code:'WH-EAST',name:'East Warehouse'})).id,van=(await req('/api/dist/locations',admin,'POST',{kind:'van',owner:'exec8',code:'VAN-09',name:'Executive 9 van'})).id;
 const seeds=[['RICE01','Premium rice pack',45000,100],['TEA01','Tea carton',25000,60],['SOAP01','Soap multipack',12000,75]];
 for(const [sku,name,price,qty] of seeds){const p=await req('/api/ops/products',admin,'POST',{sku,name,unitMinor:price});await req('/api/ops/inventory',admin,'POST',{productId:p.id,delta:qty,reason:'Synthetic receipt'});await req('/api/dist/transfer',admin,'POST',{productId:p.id,from:'main',to:wh,qty:10,reason:'Synthetic warehouse allocation'});await req('/api/dist/transfer',admin,'POST',{productId:p.id,from:'main',to:van,qty:5,reason:'Synthetic van load'})}
 await req('/api/dist/offer',admin,'POST',{discountBps:500,holdHours:6});
 const out=join(process.cwd(),'docs','qa');await mkdir(out,{recursive:true});
 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url:url+'/shop'});await until("typeof document.querySelector('#shopLogin')?.onsubmit==='function'");
 await evaluate("document.querySelector('#shopLogin [name=company]').value='demo';document.querySelector('#shopLogin [name=shopCode]').value='RETAIL01';document.querySelector('#shopLogin [name=password]').value='SyntheticRetail!2026';document.querySelector('#shopLogin button').click()");
 await until("document.querySelector('#retailStore')?.hidden===false && document.querySelectorAll('.retail-product').length===3");
 await evaluate("document.querySelectorAll('.retail-product button')[0].click();document.querySelectorAll('.retail-product button')[1].click();document.querySelector('#prepayChoice').checked=true;document.querySelector('#prepayChoice').dispatchEvent(new Event('change'))");
 await until("document.querySelector('#offerText').textContent.includes('5.00%')");
 let shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(out,'FieldForce-retailer-catalogue-offer.png'),Buffer.from(shot.data,'base64'));
 await evaluate("document.querySelector('#placePreorder').click()");await until("document.querySelector('#retailHistory').textContent.includes('Advance discount') && !document.querySelector('#advancePanel').hidden");
 await evaluate("document.querySelector('#advanceForm [name=reference]').value='SYNTHETIC-BROWSER-PAYMENT';document.querySelector('#advanceForm button').click()");await until("document.querySelector('#retailHistory').textContent.includes('Awaiting verification')");
 await send('Emulation.setDeviceMetricsOverride',{width:430,height:932,deviceScaleFactor:1,mobile:true});await evaluate("document.querySelector('#retailHistory').scrollIntoView({block:'start'})");await pause(250);shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(out,'FieldForce-retailer-mobile-order.png'),Buffer.from(shot.data,'base64'));
 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url});await until("document.querySelector('#phone')?.value === '+919000000001' && typeof document.querySelector('#loginForm')?.onsubmit==='function'");await evaluate("document.querySelector('#loginForm button').click()");await until("document.querySelector('#app')?.hidden===false");
 await evaluate("document.querySelector('[data-tab=operations]').click()");await until("document.querySelector('#opsMode')");await evaluate("document.querySelector('#opsMode').value='dist';document.querySelector('#opsMode').dispatchEvent(new Event('change'))");await until("document.querySelector('#verifyAdvance select[name=id]')?.options.length===1");
 shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(out,'FieldForce-distributor-prepayment.png'),Buffer.from(shot.data,'base64'));
 await evaluate("document.querySelector('#verifyAdvance button').click()");await until("document.querySelector('#distContent')?.textContent.includes('approved')");
 await evaluate("document.querySelector('[data-dmode=stock]').click()");await until("document.querySelector('#distContent')?.textContent.includes('Warehouse & van balances')");
 shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(out,'FieldForce-distributor-warehouse-van.png'),Buffer.from(shot.data,'base64'));
 const pre=(await req('/api/dist/preorders',manager))[0];assert.equal(pre.advance.paidMinor,pre.totalMinor);
 await req('/api/dist/preorders/'+pre.id,manager,'PATCH',{action:'dispatch',assignee:'exec8'});await req('/api/dist/preorders/'+pre.id,manager,'PATCH',{action:'deliver',note:'Synthetic browser test completed delivery'});await req('/api/dist/invoices',manager,'POST',{sourceKind:'preorder',sourceId:pre.id,dueDay:pre.requested_day});
 await evaluate("document.querySelector('[data-dmode=finance]').click()");await until("document.querySelector('#distContent').textContent.includes('INV-1')");await evaluate("document.querySelector('#invoiceShow button').click()");await until("document.querySelector('#invoicePrint')?.textContent.includes('Balance')");await evaluate("document.querySelector('#invoicePrint').scrollIntoView({block:'start'})");await pause(250);
 shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(out,'FieldForce-distributor-invoice.png'),Buffer.from(shot.data,'base64'));
 assert.equal(errs.length,0,errs.join('\n'));console.log('PASS: actual retailer portal purchase, advance reference submission, distributor approval, stock and invoice dashboard');

}finally{if(ws)ws.close();child.kill();await new Promise(r=>server.close(r));}
