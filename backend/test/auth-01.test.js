import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import dotenv from 'dotenv';
import express from 'express';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';
import { testDatabaseEnv } from './fixtures/database-env.js';

// Elk proces laadt de configuratie opnieuw, zonder de echte .env te gebruiken.
for (const [naam, waarde] of [['ontbreekt', undefined], ['leeg is', ''], ['alleen witruimte bevat', ' \t ']]) {
    test(`Backend weigert te starten als JWT_SECRET ${naam}`, () => {
        const env = { ...process.env, PORT: '0' };
        if (waarde === undefined) delete env.JWT_SECRET;
        else env.JWT_SECRET = waarde;
        const result = spawnSync(process.execPath, ['--input-type=module', '-e', `
            import dotenv from 'dotenv';
            dotenv.config = () => ({});
            await import('./app.js');
        `], {
            env,
            cwd: new URL('../', import.meta.url),
            encoding: 'utf8',
            timeout: 5000,
        });
        assert.equal(result.status, 1);
        assert.match(result.stderr, /JWT_SECRET ontbreekt of is leeg/);
        assert.doesNotMatch(result.stdout, /Backend running/);
    });
}

test('Registratie, login en alle JWT-controles gebruiken dezelfde geconfigureerde sleutel', async t => {
    const secret = randomBytes(32).toString('hex');
    const password = randomBytes(16).toString('hex');
    const email = 'student@example.test';
    t.mock.method(dotenv, 'config', () => ({}));
    Object.assign(process.env, testDatabaseEnv());
    process.env.JWT_SECRET = secret;
    delete process.env.JWT_EXPIRES_IN;

    // Simuleer uitsluitend de database. De routes, bcrypt en JWT-verwerking zijn echt.
    let user;
    t.mock.method(mysql, 'createPool', () => ({
        async execute(sql, [id]) {
            if (!sql.includes('session_version FROM users')) throw new Error('Onverwachte sessiequery');
            return [user?.id === id ? [user] : []];
        },
        async query(sql, params) {
            if (sql.includes('SELECT id FROM users')) return [[]];
            if (sql.includes('INSERT INTO users')) {
                user = { id: 1, name: params[0], email, password_hash: params[2], role: 'student', is_blocked: 0, session_version: 1 };
                return [{ insertId: user.id }];
            }
            if (sql.includes('SELECT id, name, email')) return [[user]];
            if (sql.includes('UPDATE users SET last_login_at')) return [{}];
            throw new Error('Onverwachte databasequery');
        },
    }));

    const { default: router, authenticateJWT } = await import('../src/routes/auth.js');
    const { default: auth, optionalAuth } = await import('../src/middleware/auth.js');
    const app = express();
    app.use(express.json(), router);
    const identity = (req, res) => res.json(req.user?.id ?? null);
    app.get('/required', auth, identity);
    app.get('/optional', optionalAuth, identity);
    app.get('/authenticated', authenticateJWT, identity);
    const server = app.listen(0, '127.0.0.1');
    t.after(() => server.close());
    await new Promise((resolve, reject) => server.once('listening', resolve).once('error', reject));
    const base = `http://127.0.0.1:${server.address().port}`;

    for (const [path, status] of [['/register', 201], ['/login', 200]]) {
        const response = await fetch(base + path, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ firstName: 'Test', lastName: 'Student', username: 'test', email, password }),
        });
        assert.equal(response.status, status);
        const { token } = await response.json();
        const claims = jwt.verify(token, secret);
        assert.equal(claims.exp - claims.iat, 3600);
        assert.equal(claims.role, 'student');
        for (const route of ['/required', '/optional', '/authenticated']) {
            const result = await fetch(base + route, { headers: { Authorization: `Bearer ${token}` } });
            assert.equal(result.status, 200);
            assert.equal(await result.json(), 1);
        }
    }

    const otherToken = jwt.sign({ userId: 1 }, randomBytes(32));
    for (const [route, status] of [['/required', 401], ['/optional', 200], ['/authenticated', 401]]) {
        const result = await fetch(base + route, { headers: { Authorization: `Bearer ${otherToken}` } });
        assert.equal(result.status, status);
        if (route === '/optional') assert.equal(await result.json(), null);
    }
});
