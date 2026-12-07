import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const { connect } = await import('./db.js');
const db = connect();

try {
  const tables = await db.prepare(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name"
  ).all();

  console.log('Tables in PostgreSQL:');
  console.log(tables);
} finally {
  await db.close();
}
