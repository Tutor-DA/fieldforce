// For an administrator who lost the password or the authenticator phone. Run on the server itself.
import {existsSync} from 'node:fs';import {openDb,token,passwordHash} from './db.mjs';import {installOperations} from './operations.mjs';
const [slug,phone]=process.argv.slice(2),path=process.env.FF_DB||'data/fieldforce.db';if(!slug||!phone){console.error('Usage: node server/reset-admin.mjs company-code +countryphone');process.exit(2);}
if(!existsSync(path)){console.error('Database not found: '+path);process.exit(1);}
const db=openDb(path);installOperations(db);try{const u=db.prepare("SELECT u.* FROM users u JOIN tenants t ON t.id=u.tenant WHERE t.slug=? AND u.phone=? AND u.role='admin'").get(slug,phone);if(!u){console.error('Administrator not found');process.exitCode=1;}else{
 const password=token();db.exec('BEGIN IMMEDIATE');db.prepare('UPDATE users SET password=?,enabled=1 WHERE id=?').run(passwordHash(password),u.id);db.prepare('DELETE FROM sessions WHERE user_id=?').run(u.id);db.prepare('DELETE FROM user_security WHERE user_id=?').run(u.id);db.prepare('INSERT INTO audit(tenant,user_id,event,t) VALUES(?,?,?,?)').run(u.tenant,u.id,'administrator reset on the server',Date.now());db.exec('COMMIT');
 console.log('New password (shown once, change it after sign-in): '+password);}}finally{db.close();}
