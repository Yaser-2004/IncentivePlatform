import {connect,hashPassword} from './db.js';
import {verifyActivity} from './services.js';
export function seed(db,password){
 if(db.prepare('SELECT COUNT(*) n FROM users').get().n)return;
 if(!password||password.length<12)throw new Error('Set DEMO_PASSWORD to at least 12 characters before seeding.');
 const pw=hashPassword(password);for(const [id,name,role] of [[1,'Rahul Sharma','counsellor'],[2,'Priya Mehta','counsellor'],[3,'Amit Singh','counsellor'],[4,'Neha Gupta','counsellor'],[5,'Team Admin','admin']])db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(id,id===1?'rahul@learningshala.test':id===5?'admin@learningshala.test':`user${id}@learningshala.test`,name,'Team Alpha',role,pw);
 for(const [kind,xp,paise] of [['call',0,0],['connected',0,0],['lead',20,0],['followup',0,0],['application',30,5000],['admission',500,200000]])db.prepare('INSERT INTO rules VALUES(?,?,?)').run(kind,xp,paise);
 for(const [name,min] of [['Bronze',0],['Silver',1000],['Gold',2000],['Platinum',3000]])db.prepare('INSERT INTO levels VALUES(?,?)').run(name,min);
 for(const row of [['call-master','Call Master','Complete 1,000 verified calls','call',1000],['first-admission','First Admission','Celebrate your first verified admission','admission',1],['consistency','Consistency','Record verified activity on 6 consecutive days','streak',6]])db.prepare('INSERT INTO badges VALUES(?,?,?,?,?)').run(...row);
 db.prepare('INSERT INTO milestones VALUES(1,5,300000,?)').run('Silver slab bonus');db.prepare('INSERT INTO milestones VALUES(2,10,600000,?)').run('Gold slab bonus');
 for(const [kind,n] of [['call',1500],['connected',900],['lead',45],['followup',180],['application',12],['admission',5]])db.prepare('INSERT INTO targets VALUES(?,?,?,?)').run(1,'2026-12',kind,n);
 const add=db.prepare('INSERT INTO activities(source_id,user_id,kind,status,occurred_at,description) VALUES(?,?,?,?,?,?)');
 for(const [kind,n] of [['call',1240],['connected',702],['lead',31],['followup',164],['application',9],['admission',3]])for(let i=0;i<n;i++){const day=String(1+i%28).padStart(2,'0');const result=add.run(`demo-1-${kind}-${i}`,1,kind,'pending',`2026-12-${day}T10:00:00.000Z`,`${kind[0].toUpperCase()+kind.slice(1)} confirmed`);verifyActivity(db,Number(result.lastInsertRowid),5,'verified');}
 for(const [id,n] of [[2,7],[3,5],[4,4]])for(let i=0;i<n;i++){const r=add.run(`demo-${id}-${i}`,id,'admission','pending','2026-12-06T09:00:00.000Z','Admission confirmed');verifyActivity(db,Number(r.lastInsertRowid),5,'verified');}
 add.run('demo-pending',1,'admission','pending','2026-12-07T11:00:00.000Z','Admission awaiting verification');
}
if(process.argv[1]?.endsWith('seed.js')){const db=connect();seed(db,process.env.DEMO_PASSWORD);db.close();console.log('Development fixtures seeded.');}
