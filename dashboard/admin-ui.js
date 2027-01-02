// Password, two-step sign-in, employee account actions, activity log and GPS retention.
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const $=id=>document.getElementById(id);
const field=(label,name,type='password',extra='')=>'<label>'+esc(label)+'<input name="'+name+'" type="'+type+'" required '+extra+'></label>';
function download(name,value){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,1)],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);}
export function setupAdmin({api,notice,showTime}){
 const submit=(id,fn)=>{const f=$(id);if(f)f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('button.primary');b.disabled=true;try{await fn(Object.fromEntries(new FormData(f)),f);}catch(x){notice(x.message);}finally{b.disabled=false;}};};
 async function renderSecurity(box){
  const {enabled}=await api('/api/two-step');
  box.innerHTML='<h2>Password</h2><form id="passwordForm" class="formgrid">'+field('Current password','current','password','autocomplete="current-password"')+field('New password (12 or more characters)','next','password','minlength="12" autocomplete="new-password"')+field('New password again','again','password','minlength="12" autocomplete="new-password"')+'<button class="primary">Change password</button></form>'+
  '<h2>Two-step sign-in: '+(enabled?'on':'off')+'</h2><p class="small">'+(enabled?'You need your password and a code from your authenticator app to sign in.':'Adds a 6-digit code from an authenticator app (such as Google Authenticator) when you sign in. Recommended for administrators.')+'</p><form id="twoStepForm" class="formgrid">'+field('Your password','password','password','autocomplete="current-password"')+'<button class="primary">'+(enabled?'Turn off':'Set up')+'</button></form><div id="twoStepSetup"></div>';
  submit('passwordForm',async(b,f)=>{if(b.next!==b.again)throw Error('The two new passwords are different');await api('/api/password','POST',{current:b.current,next:b.next});f.reset();notice('Password changed. Other sign-ins have ended.');});
  submit('twoStepForm',async(b,f)=>{if(enabled){await api('/api/two-step','POST',{action:'off',password:b.password});notice('Two-step sign-in is off.');return renderSecurity(box);}
   const r=await api('/api/two-step','POST',{action:'begin',password:b.password});f.hidden=true;
   $('twoStepSetup').innerHTML='<p>1. In your authenticator app choose <b>Enter a setup key</b>, time-based.</p><p>Key: <code class="setupKey">'+esc(r.secret.replace(/(.{4})/g,'$1 ').trim())+'</code></p><p class="small"><a href="'+esc(r.link)+'">Open in the app</a> if you are on that phone.</p><form id="twoStepConfirm" class="formgrid">'+field('2. Enter the 6-digit code it shows','code','text','inputmode="numeric" pattern="[0-9]{6}" autocomplete="one-time-code"')+'<button class="primary">Turn on</button></form>';
   submit('twoStepConfirm',async c=>{await api('/api/two-step','POST',{action:'confirm',code:c.code});notice('Two-step sign-in is on.');await renderSecurity(box);});});
 }
 function employeeActions(box,p,changed){
  if(p.role==='admin'){box.innerHTML='<p class="small">Administrator passwords are changed in My profile.</p>';return;}
  const removed=p.phone.startsWith('removed-');
  box.innerHTML='<h2>Account</h2><div class="rowButtons">'+(p.enabled?'<button data-do="reset">'+(p.activated?'Reset password':'New invite code')+'</button><button data-do="off">Turn account off</button>':removed?'':'<button data-do="enable">Turn account on</button>')+'<button data-do="export">Download records</button>'+(!p.enabled&&!removed?'<button data-do="erase" class="danger">Remove personal data</button>':'')+'</div><div id="accountResult" class="notice" role="status"></div>';
  const show=r=>$('accountResult').textContent='Activation code for '+p.name+': '+r.code+'\nIt works once, for 24 hours. Give it only to this person. They choose a new password with "Activate" in the app or on the sign-in page.';
  box.onclick=async e=>{const b=e.target.closest('[data-do]');if(!b)return;const path='/api/users/'+encodeURIComponent(p.id);try{switch(b.dataset.do){
   case 'reset':if(p.activated&&!confirm('Reset the password of '+p.name+'? They are signed out until they use the new code.'))return;show(await api(path+'/reset','POST',{}));break;
   case 'enable':{const r=await api(path+'/enable','POST',{});await changed();show(r);break;}
   case 'off':if(!confirm('Turn off '+p.name+'? They are signed out and an open work shift ends.'))return;await api(path,'PATCH',{enabled:false});await changed();notice('Account turned off.');break;
   case 'export':download('FieldForce-DA-records-'+(p.employeeCode||p.id)+'.json',await api(path+'/export'));break;
   case 'erase':{const name=prompt('This deletes the name, phone number, profile and GPS history of this person. It cannot be undone. Sales records stay.\n\nType the full name to confirm: '+p.name);if(name===null)return;await api(path+'/erase','POST',{confirm:name});await changed();notice('Personal data removed.');}
  }}catch(x){notice(x.message);}};
 }
 async function renderCompany(box){
  const s=await api('/api/privacy-settings');
  box.innerHTML='<h2>GPS history</h2><form id="retentionForm" class="formgrid">'+field('Delete exact GPS positions after (days)','days','number','min="1" max="365" value="'+esc(s.retentionDays)+'"')+'<button class="primary">Save</button></form><p class="small">Distances, visits and orders stay in the reports. Route lines and stops of older shifts disappear.</p><h2>Activity log</h2><p class="small">Kept for one year.</p><div id="auditRows"></div><button id="auditMore">Show older</button>';
  submit('retentionForm',async b=>{await api('/api/privacy-settings','PATCH',{retentionDays:Number(b.days)});notice('Saved.');});
  let last=null;const more=async()=>{const rows=await api('/api/audit'+(last?'?before='+last:''));$('auditRows').insertAdjacentHTML('beforeend',rows.map(x=>'<div class="auditRow"><span>'+esc(showTime(x.t))+'</span><strong>'+esc(x.name)+'</strong><span>'+esc(x.event)+'</span></div>').join('')||'<p class="small">Nothing older.</p>');last=rows.at(-1)?.id??last;$('auditMore').hidden=rows.length<100;};
  $('auditMore').onclick=()=>more().catch(x=>notice(x.message));await more();
 }
 return{renderSecurity,employeeActions,renderCompany};
}
