import {openDb} from './db.mjs';import {installOperations} from './operations.mjs';
const [slug,seats,plan]=process.argv.slice(2);const n=Number(seats);
if(!slug||!Number.isInteger(n)||n<1||n>10000||!plan){console.error('Usage: node server/license.mjs company-code seat-limit "Plan label"');process.exit(2)}
const db=openDb(process.env.FF_DB||'data/fieldforce.db');installOperations(db);
try{const t=db.prepare('SELECT id FROM tenants WHERE slug=?').get(slug);if(!t)throw Error('Company code not found');const current=db.prepare("SELECT count(*) n FROM users WHERE tenant=? AND role='executive' AND enabled=1").get(t.id).n;if(n<current)throw Error('Cannot set lower than active seats');db.prepare('INSERT INTO tenant_entitlements VALUES(?,?,?,?) ON CONFLICT(tenant) DO UPDATE SET seat_limit=excluded.seat_limit,plan=excluded.plan,updated=excluded.updated').run(t.id,n,plan,Date.now());console.log('Seat allocation updated for '+slug+': '+n+' ('+plan+')');}finally{db.close()}
