import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from '../server/app.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('public name is FieldForce DA in Android, dashboard, retailer, privacy and project documentation',async t=>{
  const manifest=read('android/app/src/main/AndroidManifest.xml');
  assert.match(manifest,/android:label="@string\/app_name"/);
  assert.match(read('android/app/src/main/res/values/strings.xml'),/<string name="app_name">FieldForce DA<\/string>/);
  const gradle=read('android/app/build.gradle');
  assert.match(gradle,/namespace 'org\.tutorda\.fieldforce'/);
  assert.match(gradle,/applicationId 'org\.tutorda\.fieldforce'/);
  assert.match(gradle,/applicationIdSuffix '\.debug'/);
  assert.match(read('android/settings.gradle'),/rootProject.name = "FieldForce DA"/);
  const main=read('android/app/src/main/java/org/tutorda/fieldforce/MainActivity.java');
  assert.match(main,/getString\(R\.string\.app_name\)/);
  const service=read('android/app/src/main/java/org/tutorda/fieldforce/TrackingService.java');
  assert.match(service,/setContentTitle\(getString\(org\.tutorda\.fieldforce\.R\.string\.app_name\)/);
  assert.match(service,/CHANNEL="fieldforce_tracking"/);
  assert.match(service,/\.addAction\(new Notification.Action.Builder\(null,"End Work",stop\)/);
  assert.match(read('android/app/src/main/java/org/tutorda/fieldforce/Vault.java'),/alias="fieldforce_work_v1"/);
  const pkg=JSON.parse(read('package.json'));
  assert.equal(pkg.name,'fieldforce');
  assert.equal(pkg.homepage,'https://github.com/Tutor-DA/fieldforce');
  assert.match(read('README.md'),/^# FieldForce DA\n/);
  assert.match(read('NOTICE'),/^FieldForce DA \(formerly FieldForce\)/);
  const {server}=createServer({dbPath:':memory:',demo:true,mapProvider:'schematic'});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(()=>new Promise(r=>server.close(r)));
  const base='http://127.0.0.1:'+server.address().port;
  for(const [url,title] of [['/','FieldForce DA | TutorDA'],['/shop','FieldForce DA Shop Portal'],['/privacy','FieldForce DA privacy notice']]){
    const r=await fetch(base+url);assert.equal(r.status,200);
    const body=await r.text();
    assert(body.includes('<title>'+title+'</title>'),url);
  }
  const h=await (await fetch(base+'/health')).json();assert.equal(h.version,'0.8.0');
});
