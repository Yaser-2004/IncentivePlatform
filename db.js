import {PrismaClient} from '@prisma/client';
import {PrismaPg} from '@prisma/adapter-pg';
import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
export function connect(url=process.env.DATABASE_URL_POOLED||process.env.DATABASE_URL){
 if(!url)throw new Error('DATABASE_URL is required. Connect a PostgreSQL database before starting the app.');
 if(!/^postgres(ql)?:\/\//.test(url))throw new Error('Use a PostgreSQL TCP connection string for DATABASE_URL.');
 const client=new PrismaClient({adapter:new PrismaPg({connectionString:url,max:3,idleTimeoutMillis:10000,connectionTimeoutMillis:10000})});
 return repository(client);
}
// Reporting SQL stays explicit to preserve ledger calculations. SQL is application-owned;
// every user-supplied value is bound separately by Prisma, never interpolated.
export function repository(client){return {
 client,
 prepare(sql){
  let index=0;const query=sql.replace(/'(?:''|[^'])*'|\?/g,token=>token==='?'?`$${++index}`:token);
  const all=async(...params)=>normalize(await client.$queryRawUnsafe(query,...params));
  return {all,get:async(...params)=>(await all(...params))[0],run:async(...params)=>{
   if(/^\s*INSERT INTO (activities|audit|incentive_payout_audit)\b/i.test(query)){
    const rows=normalize(await client.$queryRawUnsafe(query+' RETURNING id',...params));
    return {lastInsertRowid:rows[0]?.id,changes:rows.length};
   }
   return {changes:await client.$executeRawUnsafe(query,...params)};
  }};
 },
 // Only for checked-in migration/fixture SQL, never request input.
 async exec(sql){for(const statement of sql.split(';').map(s=>s.trim()).filter(Boolean))await client.$executeRawUnsafe(statement);},
 close:()=>client.$disconnect(),
};}
function normalize(value){
 if(typeof value==='bigint'){const result=Number(value);if(!Number.isSafeInteger(result))throw new Error('Database integer exceeds the supported range');return result;}
 if(Array.isArray(value))return value.map(normalize);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,normalize(item)]));
 return value;
}
export function transaction(db,fn){return db.client.$transaction(tx=>fn(repository(tx)),{maxWait:10000,timeout:60000});}
export function hashPassword(password){const salt=randomBytes(16).toString('hex');return `${salt}:${scryptSync(password,salt,64).toString('hex')}`;}
export function checkPassword(password,stored){const [salt,hash]=stored.split(':');const candidate=scryptSync(password,salt,64),expected=Buffer.from(hash||'','hex');return candidate.length===expected.length&&timingSafeEqual(candidate,expected);}
