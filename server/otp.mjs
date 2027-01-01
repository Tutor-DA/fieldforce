// Optional SMS verification adapter. Disabled unless deployment config explicitly enables it.
// No phone or credentials are logged; no SMS is sent by tests or demo.
export function twilioVerifyFromEnv(env=process.env,fetcher=fetch){
 if(env.FF_OTP_ENABLED!=='1')return null;
 const sid=env.FF_TWILIO_VERIFY_SERVICE, user=env.FF_TWILIO_API_KEY,secret=env.FF_TWILIO_API_SECRET;
 if(!/^VA[0-9a-fA-F]{32}$/.test(sid||'')||!user||!secret)throw Error('OTP enabled but server-side Verify service/API credentials missing');
 async function send(path,form){const r=await fetcher('https://verify.twilio.com/v2/Services/'+sid+'/'+path,{method:'POST',headers:{Authorization:'Basic '+Buffer.from(user+':'+secret).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(form),signal:AbortSignal.timeout(10000)});if(!r.ok){const e=Error('SMS verification provider unavailable or code expired');e.status=503;throw e;}return await r.json();}
 return {request:async phone=>{const x=await send('Verifications',{To:phone,Channel:'sms'});return x.status==='pending';},check:async(phone,code)=>{const x=await send('VerificationCheck',{To:phone,Code:code});return x.status==='approved';}};
}
