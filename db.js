import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
export const root=process.cwd();
export function connect(path=process.env.DB_PATH||`${root}/data/learningshala.sqlite`){
 if(path!==':memory:')mkdirSync(dirname(path),{recursive:true});
 const db=new DatabaseSync(path); db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
 migrate(db); return db;
}
export function migrate(db){
 db.exec('CREATE TABLE IF NOT EXISTS schema_migrations(version TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
 for(const version of ['001_initial','002_incentives']){
  if(db.prepare('SELECT version FROM schema_migrations WHERE version=?').get(version))continue;
  transaction(db,()=>{db.exec(readFileSync(`${root}/migrations/${version}.sql`,'utf8'));db.prepare('INSERT INTO schema_migrations VALUES(?,?)').run(version,new Date().toISOString());});
 }
}
export function hashPassword(password){const salt=randomBytes(16).toString('hex');return `${salt}:${scryptSync(password,salt,64).toString('hex')}`;}
export function checkPassword(password,stored){const [salt,hash]=stored.split(':');const candidate=scryptSync(password,salt,64);return timingSafeEqual(candidate,Buffer.from(hash,'hex'));}
export function transaction(db,fn){db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}}
