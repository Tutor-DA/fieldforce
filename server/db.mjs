import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {randomBytes,randomUUID,scryptSync,timingSafeEqual,createHash} from 'node:crypto';
export const uuid=()=>randomUUID(), token=()=>randomBytes(32).toString('base64url'), digest=(s)=>createHash('sha256').update(s).digest('hex');
// Activation codes are typed on phones: 12 letters and digits (60 random bits), no look-alikes, any case, dashes optional.
const CODE_SET='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const newInviteCode=()=>[...randomBytes(12)].map(x=>CODE_SET[x&31]).join('').replace(/(.{4})(.{4})/,'$1-$2-');
export function inviteDigest(code){const typed=String(code).trim(),plain=typed.toUpperCase().replace(/[\s-]/g,'').replace(/O/g,'0').replace(/[IL]/g,'1');return digest(plain.length===12?plain:typed);} // longer codes come from 0.7 and earlier
export function passwordHash(p){if(typeof p!=='string'||p.length<12||p.length>256)throw new Error('Password must contain 12–256 characters');const salt=randomBytes(16).toString('hex');return salt+':'+scryptSync(p,salt,64).toString('hex');}
export function passwordOk(p,hash){if(typeof p!=='string'||p.length>256||!hash)return false;const [salt,x]=hash.split(':');try{return timingSafeEqual(Buffer.from(x,'hex'),scryptSync(p,salt,64));}catch{return false;}}
export function openDb(path){if(path!==':memory:')mkdirSync(dirname(path),{recursive:true});const db=new DatabaseSync(path);db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));return db;}
export function seedDemo(db){if(db.prepare('SELECT count(*) n FROM tenants').get().n)return false;
 const t='demo',team='Coimbatore';db.prepare('INSERT INTO tenants(id,slug,name) VALUES(?,?,?)').run(t,'demo','FieldForce DA Demo Company');
 const pwd=passwordHash('FieldForceDemo!2026'),ins=db.prepare('INSERT INTO users(id,tenant,team,phone,name,role,password) VALUES(?,?,?,?,?,?,?)');
 ins.run('admin',t,team,'+919000000000','Demo Administrator','admin',pwd);ins.run('manager',t,team,'+919000000001','Demo Marketing Head','manager',pwd);
 const locations=[[11.018,76.958],[11.024,76.966],[11.005,76.975],[11.03,76.981],[11.011,76.944],[11.045,76.95],[11.009,76.961],[11.021,76.988],[11.034,76.964],[11.016,76.98]];
 for(let i=0;i<locations.length;i++){const id='exec'+i;ins.run(id,t,team,'+9190000001'+String(i).padStart(2,'0'),'Executive '+(i+1),'executive',pwd);const [lat,lon]=locations[i];
  db.prepare('INSERT INTO customers VALUES(?,?,?,?,?,?,?)').run('c'+i,t,team,'Demo customer '+(i+1),'Synthetic location',lat,lon);
  if(i<8){const now=Date.now(),shift='demo-shift-'+i,start=now-45*60000;db.prepare('INSERT INTO shifts VALUES(?,?,?,?,?,?)').run(shift,id,start,start+12*3600000,i===7?now-8*60000:null,'demo-synthetic');
  const way=j=>i===3?1:j<13?j/13-1:j<27?0:(j-27)/13; // stands at the shop during the visit; executive 4 shows the 'far from shop' warning
  for(let j=0;j<40;j++){const stamp=start+j*60000+(i<5?Math.round(j/39*5*60000):0);db.prepare('INSERT INTO points VALUES(?,?,?,?,?,?)').run('demo-'+i+'-'+j,shift,stamp,lat+way(j)*.005,lon+way(j)*.006,12);}
  db.prepare('INSERT INTO visits VALUES(?,?,?,?,?)').run('visit'+i,shift,'c'+i,start+15*60000,start+25*60000);
  db.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?,?,?)').run('order'+i,shift,'c'+i,'Sample item',i+1,10000,start+30*60000,i%3===0?'delivered':'ordered');}
 }
 return true;
}
