import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const { connect } = await import('./db.js');
const db = connect();

const tables = [
  'users', 'sessions', 'rules', 'activities', 'ledger',
  'targets', 'levels', 'badges', 'user_badges', 'milestones',
  'audit', 'universities', 'activity_details',
  'incentive_payouts', 'incentive_payout_audit'
];

try {
  for (const table of tables) {
    const result = await db.prepare(`SELECT COUNT(*) AS total FROM "${table}"`).get();
    console.log(`${table}: ${result.total}`);
  }
} finally {
  await db.close();
}
