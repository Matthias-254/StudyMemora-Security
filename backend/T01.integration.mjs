// Run from backend: node T01.integration.mjs
// Local MariaDB service tests. No HTTP, login, admin privileges or extra dependencies.
import { randomUUID } from 'node:crypto';
import { updateSet } from './src/services/updateSet.js';
import db from './src/config/db.js';

function check(ok, label) {
  if (!ok) throw new Error(label);
}

async function scenario(c, deny) {
  const title = 'T01-' + randomUUID();
  const [accounts] = await c.query("SELECT id FROM users WHERE role='student' ORDER BY id LIMIT 2");
  check(accounts.length === 2, 'Two local students required');
  // Create only synthetic rows inside an uncommitted transaction. Existing users are read only.
  await c.beginTransaction();
  const [set] = await c.execute(
    'INSERT INTO flashcard_sets (owner_id,title,is_public,cards_count) VALUES (?,?,0,1)',
    [accounts[0].id, title]);
  const id = set.insertId;
  await c.execute('INSERT INTO flashcards (set_id, question, answer, position) VALUES (?,?,?,1)',
    [id, 'Original', 'Fixture']);
  let began = false, rolledBack = false, released = false, commitAttempted = false;
  let writes = 0, rejected = false, firstInserted = false, deleted = false, updated = false;
  // Reuse the open transaction. A second START TRANSACTION would commit the fixture.
  const adapter = {
    beginTransaction() { check(!began, 'Repeated begin'); began = true; },
    async execute(sql, params) {
      if (/^SELECT/i.test(sql.trim())) return c.execute(sql, params);
      writes++;
      if (deny || rolledBack || !began) throw new Error('Unexpected write');
      if (sql.startsWith('UPDATE flashcard_sets') && params.at(-2) === id) {
        const result = await c.execute(sql, params);
        updated = result[0].affectedRows === 1;
        return result;
      }
      if (sql.startsWith('DELETE FROM flashcards') && params[0] === id) {
        const result = await c.execute(sql, params);
        deleted = result[0].affectedRows === 1;
        return result;
      }
      if (sql.startsWith('INSERT INTO flashcards') && params[0] === id) {
        if (params[3] === 2) {
          // Inject a NOT NULL violation only at the database boundary of this test.
          try { return await c.execute(sql, [id, null, params[2], 2]); }
          catch (err) { rejected = err.errno === 1048; throw err; }
        }
        const result = await c.execute(sql, params);
        firstInserted = result[0].affectedRows === 1;
        return result;
      }
      throw new Error('Unexpected SQL');
    },
    commit() { commitAttempted = true; throw new Error('Test forbids committing'); },
    async rollback() { await c.rollback(); rolledBack = true; },
    release() { released = true; }, // retain connection for verification
    destroy() { c.destroy(); }
  };
  const res = {
    code: 200, status(n) { this.code = n; return this; }, json(value) { this.value = value; }
  };
  await updateSet({ getConnection: async () => adapter }, {
    setId: String(id), userId: accounts[deny ? 1 : 0].id,
    body: { title, description: 'Changed', visibility: 'private',
      cards: [{question:'First', answer:'A'}, {question:'Second', answer:'B'}] }
  }, res);
  check(began && rolledBack && released && !commitAttempted, 'Transaction lifecycle');
  if (deny) check(res.code === 403 && writes === 0, 'Non-owner must be denied before writes');
  else {
    check(updated && deleted && firstInserted && rejected, 'Expected database error on second insert');
    check(res.code === 500 && res.value?.message === 'Kon set niet bijwerken.', 'Generic error response');
  }
  const [[state]] = await c.execute(
    'SELECT @@in_transaction AS active_tx, (SELECT COUNT(*) FROM flashcard_sets WHERE id=?) AS sets_left, (SELECT COUNT(*) FROM flashcards WHERE set_id=?) AS cards_left',
    [id, id]);
  check([state.active_tx, state.sets_left, state.cards_left].every(n => Number(n) === 0),
    'Transaction or fixture still present');
  console.log(deny ? 'PASS: non-owner returned 403 with zero service writes.'
    : 'PASS: second insert rejected (1048), service returned 500 and rolled back.');
  console.log('Verified: no active transaction, no test set or cards remaining.');
}

let c;
try {
  check(process.env.DB_HOST === '127.0.0.1' && process.env.DB_NAME === 'studymemora' &&
        process.env.DB_USER === 'studymemora_app', 'Requires local StudyMemora test configuration');
  c = await db.getConnection();
  const [[info]] = await c.query('SELECT DATABASE() AS dbname, CURRENT_USER() AS account_name');
  check(info.dbname === 'studymemora' && info.account_name === 'studymemora_app@127.0.0.1',
    'Unexpected database or account');
  const [tables] = await c.query("SELECT ENGINE AS engine FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('flashcards','flashcard_sets')");
  check(tables.length === 2 && tables.every(t => t.engine === 'InnoDB'), 'InnoDB required');
  await scenario(c, true);
  console.log('Expect one flashcard_set_update_failed log during the rollback test.');
  await scenario(c, false);
} catch (e) {
  console.error('FAIL:', e.code || (e.constructor === Error ? e.message : 'Unexpected test error'));
  process.exitCode = 1;
} finally {
  // Closing this dedicated connection also rolls back any uncommitted setup on failure.
  c?.destroy();
  await db.end();
}
