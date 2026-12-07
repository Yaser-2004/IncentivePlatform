import dotenv from 'dotenv';
import { DatabaseSync } from 'node:sqlite';
import { Pool } from 'pg';

dotenv.config({ path: '.env.local' });

const source = new DatabaseSync('data/learningshala.sqlite', {
  readOnly: true
});

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is missing.');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 1
});

const tables = [
  'users',
  'rules',
  'levels',
  'badges',
  'milestones',
  'universities',
  'sessions',
  'activities',
  'ledger',
  'targets',
  'user_badges',
  'audit',
  'activity_details',
  'incentive_payouts',
  'incentive_payout_audit'
];

const quote = (name) => `"${name.replaceAll('"', '""')}"`;

async function main() {
  const client = await pool.connect();

  try {
    // Verify that every destination table is empty.
    for (const table of tables) {
      const result = await client.query(
        `SELECT COUNT(*)::int AS count FROM public.${quote(table)}`
      );

      if (result.rows[0].count !== 0) {
        throw new Error(`Destination table ${table} is not empty. Aborting.`);
      }
    }

    console.log('All destination tables are empty.');
    await client.query('BEGIN');

    const report = [];

    for (const table of tables) {
      const rows = source.prepare(
        `SELECT * FROM ${quote(table)}`
      ).all();

      if (rows.length > 0) {
        const columns = Object.keys(rows[0]);
        const columnSQL = columns.map(quote).join(', ');

        for (const row of rows) {
          const placeholders = columns.map(
            (_, index) => `$${index + 1}`
          ).join(', ');

          const values = columns.map(column => row[column]);

          await client.query(
            `INSERT INTO public.${quote(table)} (${columnSQL}) VALUES (${placeholders})`,
            values
          );
        }
      }

      report.push({ table, source: rows.length });
    }

    // Synchronize PostgreSQL sequences for serial ID columns.
    for (const table of [
      'users',
      'activities',
      'milestones',
      'audit',
      'universities',
      'incentive_payout_audit'
    ]) {
      await client.query(
        `SELECT setval(
          pg_get_serial_sequence($1, 'id'),
          GREATEST(COALESCE(MAX(id), 1), 1),
          COUNT(*) > 0
        )
        FROM public.${quote(table)}`,
        [`public.${table}`]
      );
    }

    // Verify destination counts before committing.
    for (const item of report) {
      const result = await client.query(
        `SELECT COUNT(*)::int AS count FROM public.${quote(item.table)}`
      );

      item.destination = result.rows[0].count;

      if (item.source !== item.destination) {
        throw new Error(`Count mismatch in ${item.table}.`);
      }
    }

    await client.query('COMMIT');

    console.log('\nMigration completed successfully:');
    console.table(report);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('\nMigration failed. Transaction rolled back.');
    throw error;
  } finally {
    client.release();
    await pool.end();
    source.close();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
