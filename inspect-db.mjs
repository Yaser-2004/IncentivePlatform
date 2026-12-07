import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync('./data/learningshala.sqlite', {
  readOnly: true
});

const tables = db.prepare(`
  SELECT name, sql
  FROM sqlite_master
  WHERE type = 'table'
  AND name NOT LIKE 'sqlite_%'
  ORDER BY name
`).all();

for (const table of tables) {
  console.log('\n========== ' + table.name + ' ==========');
  console.log(table.sql);

  const count = db.prepare(
    `SELECT COUNT(*) AS total FROM "${table.name}"`
  ).get();

  console.log('ROWS:', count.total);
}

db.close();
