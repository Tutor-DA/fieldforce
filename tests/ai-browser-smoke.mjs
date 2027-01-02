// Automated UI smoke test in a fresh, headless Chrome profile against ONLY a synthetic local server.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {createServer} from '../server/app.mjs';
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile=await mkdtemp(join(tmpdir(),'fieldforce-ui-'));
let calls=0;const {server}=createServer({dbPath:':memory:',demo:true,mapProvider:'schematic',aiMasterKey:'aa'.repeat(32),aiFetch:async(url,req)=>{calls++;assert.equal(url,'https://api.openai.com/v1/chat/completions');const message=JSON.parse(req.body).messages[1].content;assert(message.includes('snapshot'));return new Response(JSON.stringify({choices:[{message:{content:'<img src=x onerror=alert(1)> Synthetic operations report; follow up on backlog.'}}]}));}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
const child=spawn(chrome,['--headless=new',...(process.env.FF_CHROME_NO_SANDBOX==='1'?['--no-sandbox']:[]),'--disable-gpu','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
const pause=ms=>new Promise(r=>setTimeout(r,ms));let ws;
try{
 let port;for(let i=0;i<120;i++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);if(port)break;}catch{}await pause(250);}assert.ok(port,'Headless Chrome debugging port');
 const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();const tab=tabs.find(x=>x.type==='page');assert.ok(tab);
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true})});
 let id=0,pending=new Map(),errs=[];ws.addEventListener('message',e=>{const x=JSON.parse(e.data);if(x.id&&pending.has(x.id)){const [r,j]=pending.get(x.id);pending.delete(x.id);x.error?j(Error(x.error.message)):r(x.result);}else if(x.method==='Runtime.exceptionThrown')errs.push(x.params.exceptionDetails.text+' '+(x.params.exceptionDetails.exception?.description||''));});
 function send(method,params={}){const n=++id;return new Promise((r,j)=>{pending.set(n,[r,j]);ws.send(JSON.stringify({id:n,method,params}));setTimeout(()=>{if(pending.has(n)){pending.delete(n);j(Error('CDP timeout '+method));}},20000).unref();});}
 async function evaluate(expression){const x=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description||x.exceptionDetails.text);return x.result.value;}
 async function until(expression){for(let i=0;i<100;i++){try{if(await evaluate(expression))return;}catch{}await pause(200);}throw Error('UI condition not reached: '+expression);}

 await send('Runtime.enable');await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:1280,height:1000,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url});
 await until("document.querySelector('#phone')?.value === '+919000000001'");
 assert.equal(await evaluate("document.title"),'FieldForce DA | TutorDA');
 assert.equal(await evaluate("document.querySelector('#login .brand-name').textContent.trim()"),'FieldForce DA');
 await evaluate("document.querySelector('#phone').value='+919000000000';document.querySelector('#loginForm button').click()");
 await until("document.querySelector('#app')?.hidden===false && document.querySelectorAll('.member').length>=10");
 assert.equal(await evaluate("document.querySelector('aside .brand-name').textContent.trim()"),'FieldForce DA');
 await evaluate("document.querySelector('[data-tab=ai]').click()");await until("document.querySelector('#aiPolicy')!==null");
 assert.equal(await evaluate("document.querySelector('#aiSave').disabled"),true);
 await evaluate("document.querySelector('#aiPolicyAck').checked=true;document.querySelector('#aiPolicy').click()");
 await until("document.querySelector('#aiSave')&&!document.querySelector('#aiSave').disabled");
 await evaluate("document.querySelector('#aiModel').value='mock-model';document.querySelector('#aiKey').value='SYNTHETIC-KEY-ONLY';document.querySelector('#aiSave').click()");
 await until("document.querySelector('#aiPreviewButton')&&!document.querySelector('#aiPreviewButton').disabled");
 assert.equal(await evaluate("document.querySelector('#aiKey').value"),'');
 assert.equal(await evaluate("JSON.stringify({...localStorage,...sessionStorage}).includes('SYNTHETIC-KEY-ONLY')"),false);
 await evaluate("document.querySelector('#aiPreviewButton').click()");await until("document.querySelector('#aiPreview')?.hidden===false");
 assert.equal(calls,0);assert.equal(await evaluate("document.querySelector('#aiGenerate').disabled"),true);
 assert((await evaluate("document.querySelector('#aiPreviewData').textContent")).includes('actualVisits'));
 assert(!(await evaluate("document.querySelector('#aiPreviewData').textContent")).includes('Demo customer'));
 await evaluate("document.querySelector('#aiConsent').click();document.querySelector('#aiGenerate').click()");
 await until("document.querySelector('#aiResult')?.hidden===false");
 assert.equal(calls,1);assert((await evaluate("document.querySelector('#aiAnswer').textContent")).includes('Synthetic operations report'));
 assert.equal(await evaluate("document.querySelector('#aiAnswer img')===null"),true);
 const out=join(process.cwd(),'docs','qa');await mkdir(out,{recursive:true});const shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(out,'AI-Assistant-desktop.png'),Buffer.from(shot.data,'base64'));
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:900,deviceScaleFactor:1,mobile:true});await evaluate("document.querySelector('#aiResult').scrollIntoView()");const mob=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(out,'AI-Assistant-phone.png'),Buffer.from(mob.data,'base64'));
 assert.equal(await evaluate("document.documentElement.scrollWidth<=innerWidth"),true);
 assert.equal(await evaluate("document.querySelector('.mobile-brand').textContent"),'FieldForce DA');
 assert.equal(await evaluate("getComputedStyle(document.querySelector('.mobile-brand')).display"),'block');
 await evaluate("document.querySelector('#aiGoOps').click()");await until("document.querySelector('#operations').hidden===false");
 assert.equal(errs.length,0,errs.join('\n'));console.log('PASS: real browser admin sign-in, policy, provider settings, preview, explicit consent, safe report rendering, responsive layout and operations navigation; mock AI only.');
}finally{if(ws)ws.close();child.kill();await new Promise(r=>server.close(r));}
