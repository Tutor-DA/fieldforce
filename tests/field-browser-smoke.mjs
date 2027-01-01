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
 async function until(expression){for(let i=0;i<100;i++){try{if(await evaluate(expression))return;}catch{}await pause(200);}throw Error('UI condition not reached: '+expression);}
 await send('Runtime.enable');await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url});
 await until("document.querySelector('#phone')?.value === '+919000000001'");
 await evaluate("document.querySelector('#loginForm button').click()");await until("document.querySelector('#app')?.hidden===false && document.querySelectorAll('.member').length>=10");
 assert.equal(await evaluate("document.querySelectorAll('.metric').length"),4);
 await evaluate("document.querySelector('#members .member').click()");await until("document.querySelector('#detailTitle').textContent.includes('shift details') && !document.querySelector('#replayControls').hidden");
 await evaluate("document.querySelector('#replay').value=3;document.querySelector('#replay').dispatchEvent(new Event('input'))");
 await until("document.querySelector('#replayTime').textContent.includes('accuracy')");
 const out=join(process.cwd(),'docs','qa');await mkdir(out,{recursive:true});const desktop=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(out,'FieldForce-manager-desktop.png'),Buffer.from(desktop.data,'base64'));
 await evaluate("document.querySelector('[data-tab=operations]').click()");await until("document.querySelector('#planForm')!==null");
 await evaluate("document.querySelector('#planForm input[name=notes]').value='Synthetic QA visit';document.querySelector('#planForm button').click()");
 await until("document.querySelector('#opsContent table')?.innerText.includes('Synthetic QA visit')");
 await evaluate("document.querySelector('#opsMode').value='report';document.querySelector('#opsMode').dispatchEvent(new Event('change'))");await until("document.querySelector('#reportForm')!==null");
 await evaluate("document.querySelector('#reportForm button').click()");await until("document.querySelector('#reportResult table')!==null");
 assert.ok((await evaluate("document.querySelector('#reportResult').innerText")).includes('Sales performance'));
 await evaluate("document.querySelector('#opsMode').value='field';document.querySelector('#opsMode').dispatchEvent(new Event('change'))");await until("document.querySelector('#newShop')!==null");
 const req=async(p,tok=null,m='GET',body=null)=>{const r=await fetch(url+p,{method:m,headers:{...(tok?{Authorization:'Bearer '+tok}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});const data=await r.json();if(!r.ok)throw Error(JSON.stringify(data));return data};
 const login=async phone=>(await req('/api/login',null,'POST',{company:'demo',phone,password:'FieldForceDemo!2026'})).token,admin=await login('+919000000000'),emp=await login('+919000000108');
 const shop=await req('/api/field/shops',admin,'POST',{shopCode:'FF-101',name:'Demo Central Market',address:'Synthetic test location',lat:11.0168,lon:76.9558,userId:'exec8'});
 for(const [i,name,lat,lon] of [[102,'Demo South Retail',11.0084,76.9601],[103,'Demo East Store',11.021,76.981],[104,'Demo North Wholesale',11.042,76.968]])await req('/api/field/shops',admin,'POST',{shopCode:'FF-'+i,name,address:'Synthetic test location',lat,lon,userId:'exec8'});
 const product=await req('/api/ops/products',admin,'POST',{sku:'DEMO-1',name:'Demo Retail Pack',unitMinor:12500});await req('/api/ops/inventory',admin,'POST',{productId:product.id,delta:120,reason:'Synthetic demo stock'});
 const shift=(await req('/api/shifts/start',emp,'POST',{consent:true,version:'work-location-v1'})).shift.id;await req('/api/shifts/'+shift+'/visits',emp,'POST',{customerId:shop.id,action:'arrive'});await req('/api/field/baskets',emp,'POST',{requestId:'browser-demo-basket',shiftId:shift,customerId:shop.id,lines:[{productId:product.id,quantity:20,expectedUnitMinor:12500}]});await req('/api/shifts/'+shift+'/visits',emp,'POST',{customerId:shop.id,action:'depart'});
 await evaluate("document.querySelector('#opsMode').dispatchEvent(new Event('change'))");await until("document.querySelector('#shopRows')?.innerText.includes('Demo Central Market')");
 const directory=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(out,'FieldForce-shop-directory.png'),Buffer.from(directory.data,'base64'));
 await evaluate("document.querySelector('#routeBuild select[name=userId]').value='exec8';document.querySelector('#routeBuild [name=save]').checked=true;document.querySelector('#routeBuild [name=lat]').value='11.011';document.querySelector('#routeBuild [name=lon]').value='76.951';document.querySelector('#routeBuild button').click()");
 await until("document.querySelector('#fieldRoute')?.innerText.includes('Saved as executive daily route')");await evaluate("document.querySelector('#fieldRoute').scrollIntoView({block:'start'})");await pause(2500);
 const routeShot=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(out,'FieldForce-shop-route.png'),Buffer.from(routeShot.data,'base64'));
 await evaluate("document.querySelector('#dayTimeline select[name=userId]').value='exec8';document.querySelector('#dayTimeline button').click()");await until("document.querySelector('#fieldTimeline')?.innerText.includes('Shop check-in') && document.querySelector('#fieldTimeline').innerText.includes('Demo Retail Pack')");
 await evaluate("document.querySelector('#fieldTimeline').scrollIntoView({block:'start'})");await pause(300);
 const timelineShot=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(out,'FieldForce-shop-timeline-stock.png'),Buffer.from(timelineShot.data,'base64'));
 console.log('PASS: shop mapping, saved route and live stock-backed order visible in browser');
 await send('Emulation.setDeviceMetricsOverride',{width:430,height:932,deviceScaleFactor:1,mobile:true});await evaluate("document.querySelector('[data-tab=overview]').click()");await until("document.querySelector('#overview').hidden===false");const mobile=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(out,'FieldForce-manager-mobile.png'),Buffer.from(mobile.data,'base64'));
 assert.equal(errs.length,0,errs.join('\n'));console.log('PASS: real browser login, dashboard map and route replay, assigning visit, performance report and responsive view. Screenshots docs/qa.');
}finally{if(ws)ws.close();child.kill();await new Promise(r=>server.close(r));}
