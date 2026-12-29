import { test } from 'vitest';
import { parseOne } from './src/index';
import { MySQL } from './src/dialects/mysql';

test('dpk tests', () => {
  const cases = [
    'ALTER TABLE t DROP PRIMARY KEY',
    'ALTER TABLE t DROP COLUMN c, DROP PRIMARY KEY, DROP INDEX `i`',
    'ALTER TABLE foo DROP PRIMARY KEY IF EXISTS',
  ];

  for (const sql of cases) {
    try {
      const result = parseOne(sql, { dialect: MySQL });
      console.log(`OK: ${sql.substring(0, 70)} => ${result.constructor.name}`);
    } catch (e: any) {
      console.log(`ERR: ${sql.substring(0, 70)} => ${e.message}`);
    }
  }
});
