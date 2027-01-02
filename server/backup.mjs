// Encrypted backup: node server/backup.mjs [folder]     Restore: node server/backup.mjs --restore file new.db
// FF_DB = database, FF_BACKUP_KEY = secret of 20+ characters. Without the key a backup cannot be opened: keep it somewhere else.
import {DatabaseSync} from 'node:sqlite';import {createCipheriv,createDecipheriv,randomBytes,scryptSync} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,readdirSync,renameSync,rmSync,writeFileSync} from 'node:fs';import {join} from 'node:path';import {fileURLToPath} from 'node:url';
const MAGIC=Buffer.from('FFB1'),NAME=/^fieldforce-\d{8}T\d{9}\.ffb$/;
const keyOf=(secret,salt)=>{if(typeof secret!=='string'||secret.length<20)throw Error('Set FF_BACKUP_KEY to a secret of at least 20 characters');return scryptSync(secret,salt,32);};
function check(path){const db=new DatabaseSync(path,{readOnly:true});try{const r=db.prepare('PRAGMA integrity_check').get().integrity_check;if(r!=='ok')throw Error('Database check failed: '+r);return db.prepare('SELECT count(*) n FROM users').get().n;}finally{db.close();}}
export function backup({dbPath,folder,secret,keep=14,now=new Date()}){
 const salt=randomBytes(16),iv=randomBytes(12),key=keyOf(secret,salt);if(!existsSync(dbPath))throw Error('Database not found: '+dbPath);mkdirSync(folder,{recursive:true,mode:0o700});
 const plain=join(folder,'.copy-'+randomBytes(6).toString('hex')+'.db'),file=join(folder,'fieldforce-'+now.toISOString().replace(/[-:.Z]/g,'')+'.ffb');
 try{const db=new DatabaseSync(dbPath);try{db.exec('PRAGMA busy_timeout=10000');db.prepare('VACUUM INTO ?').run(plain);}finally{db.close();}check(plain);
  const c=createCipheriv('aes-256-gcm',key,iv),data=Buffer.concat([c.update(readFileSync(plain)),c.final()]);writeFileSync(file+'.part',Buffer.concat([MAGIC,salt,iv,c.getAuthTag(),data]),{mode:0o600});renameSync(file+'.part',file);
 }finally{rmSync(plain,{force:true});}
 for(const old of readdirSync(folder).filter(f=>NAME.test(f)).sort().slice(0,-keep))rmSync(join(folder,old));return file;
}
export function restore({file,target,secret}){
 if(existsSync(target))throw Error('Target already exists; restore never overwrites: '+target);const x=readFileSync(file);if(!x.subarray(0,4).equals(MAGIC))throw Error('Not a FieldForce DA backup');
 const d=createDecipheriv('aes-256-gcm',keyOf(secret,x.subarray(4,20)),x.subarray(20,32));d.setAuthTag(x.subarray(32,48));let plain;try{plain=Buffer.concat([d.update(x.subarray(48)),d.final()]);}catch{throw Error('Wrong key or damaged backup');}
 writeFileSync(target,plain,{mode:0o600});return check(target);
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){const a=process.argv.slice(2),secret=process.env.FF_BACKUP_KEY;try{
 if(a[0]==='--restore'){if(!a[2])throw Error('Usage: node server/backup.mjs --restore backup-file new-database-file');console.log('Restored and checked. Users: '+restore({file:a[1],target:a[2],secret}));}
 else console.log('Backup written: '+backup({dbPath:process.env.FF_DB||'data/fieldforce.db',folder:a[0]||'backups',secret}));}catch(e){console.error(e.message);process.exit(1);}}
