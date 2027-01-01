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
 await send('Emulation.setDeviceMetricsOverride',{width:430,height:932,deviceScaleFactor:1,mobile:true});await evaluate("document.querySelector('[data-tab=overview]').click()");await until("document.querySelector('#overview').hidden===false");const mobile=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(out,'FieldForce-manager-mobile.png'),Buffer.from(mobile.data,'base64'));
 assert.equal(errs.length,0,errs.join('\n'));console.log('PASS: real browser login, dashboard map and route replay, assigning visit, performance report and responsive view. Screenshots docs/qa.');
}finally{if(ws)ws.close();child.kill();await new Promise(r=>server.close(r));}
