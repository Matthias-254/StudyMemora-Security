import test from 'node:test';
import assert from 'node:assert/strict';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { testDatabaseEnv } from './fixtures/database-env.js';
import { assertProductionAccounts, isDevelopmentAccount } from '../src/database/productionAccounts.js';

dotenv.config = () => ({});
Object.assign(process.env, testDatabaseEnv(), { DB_HOST: '127.0.0.1' });
let connections = 0;
mysql.createConnection = () => { connections++; throw new Error('Geen echte verbinding'); };
const { assertLocalDevelopment } = await import('../src/database/connection.js');

test('Seed en reset stoppen voor de verbinding in productie', async () => {
    process.env.NODE_ENV = 'production';
    for (const script of ['reset', 'seed']) {
        await assert.rejects(import(`../src/database/${script}.js`), /Seed en reset/);
    }
    assert.equal(connections, 0);
});

test('Ontbrekende of onbekende omgeving wordt geweigerd, expliciet lokaal gebruik mag', () => {
    delete process.env.NODE_ENV;
    assert.throws(assertLocalDevelopment);
    for (const env of ['', 'staging', 'Production', 'production']) {
        process.env.NODE_ENV = env;
        assert.throws(assertLocalDevelopment);
    }
    for (const env of ['test', 'development']) {
        process.env.NODE_ENV = env;
        assert.doesNotThrow(assertLocalDevelopment);
    }
});

test('Productie weigert een seedmatch of controlefout en aanvaardt een schone database', async () => {
    process.env.NODE_ENV = 'production';
    const execute = async (sql, params) => {
        assert.match(sql, /BINARY LOWER\(TRIM\(email\)\) IN .* OR BINARY password_hash IN/);
        assert.equal(params.length, 14);
        assert.ok(params.slice(0, 7).every(address => isDevelopmentAccount(' ' + address.toUpperCase())));
        assert.ok(params.slice(7).every(hash => isDevelopmentAccount('new@example.test', hash)));
        assert.equal(isDevelopmentAccount('new@example.test'), false);
        return [[]];
    };
    await assertProductionAccounts({ execute });
    await assert.rejects(assertProductionAccounts({ execute: async () => [[{}]] }), /Ontwikkelaccounts/);
    await assert.rejects(assertProductionAccounts({ execute: async () => { throw new Error(); } }));
});
