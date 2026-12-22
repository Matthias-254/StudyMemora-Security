import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { testDatabaseEnv } from './fixtures/database-env.js';

test('Nieuw schema maakt sets standaard privé', () => {
    const sql = readFileSync(new URL('../src/database/migrations/001_initial_schema.sql', import.meta.url), 'utf8');
    assert.match(sql, /is_public BOOLEAN NOT NULL DEFAULT FALSE,/);
});

test('Gerichte productiemigratie wijzigt uitsluitend de standaardwaarde', async () => {
    dotenv.config = () => ({});
    Object.assign(process.env, testDatabaseEnv(), { NODE_ENV: 'production' });
    const queries = [];
    mysql.createConnection = async () => ({
        query: async sql => queries.push(sql.replace(/^--.*$/gm, '').trim()),
        end: async () => {},
    });
    process.argv = [...process.argv.slice(0, 2), '--visibility-only'];
    await import('../src/database/init.js');
    assert.deepEqual(queries, ['ALTER TABLE studymemora.flashcard_sets ALTER COLUMN is_public SET DEFAULT 0;']);
});
