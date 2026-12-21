import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mock } from 'node:test';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import express from 'express';
import mysql from 'mysql2/promise';
import { testDatabaseEnv } from './database-env.js';

// Alleen in een apart testproces. Dit fictieve account bestond al vóór AUTH-05.
export async function startAuth05Server(legacyPassword, port = 0) {
    const users = [{
        id: 1, name: 'Test Student', email: 'legacy@example.test', role: 'student', is_blocked: 0, session_version: 1,
        password_hash: await bcrypt.hash(legacyPassword, 10),
    }];
    const pool = {
        queries: 0,
        async execute(sql, [id]) {
            if (!sql.includes('session_version FROM users')) throw new Error('Onverwachte sessiequery');
            return [users.filter(account => account.id === id)];
        },
        async query(sql, params) {
            this.queries++;
            if (sql.includes('SELECT id FROM users WHERE email')) {
                return [users.filter(user => user.email === params[0]).map(({ id }) => ({ id }))];
            }
            if (sql.includes('INSERT INTO users')) {
                const [name, email, password_hash] = params;
                const id = users.length + 1;
                users.push({ id, name, email, password_hash, role: 'student', is_blocked: 0, session_version: 1 });
                return [{ insertId: id }];
            }
            if (sql.includes('SELECT id, name, email, password_hash')) {
                return [users.filter(user => user.email === params[0])];
            }
            if (sql.includes('UPDATE users SET last_login_at')) return [{ affectedRows: 1 }];
            if (sql.includes('SELECT password_hash FROM users WHERE id')) {
                return [users.filter(user => user.id === params[0]).map(({ password_hash }) => ({ password_hash }))];
            }
            if (sql.includes('UPDATE users SET password_hash')) {
                const user = users.find(user => user.id === params[1]);
                user.password_hash = params[0];
                user.session_version++;
                return [{ affectedRows: 1 }];
            }
            throw new Error('Onverwachte query in de AUTH-05-testomgeving.');
        },
    };

    Object.assign(process.env, testDatabaseEnv());
    process.env.JWT_SECRET = randomBytes(32).toString('hex');
    delete process.env.JWT_EXPIRES_IN;
    const config = mock.method(dotenv, 'config', () => ({}));
    const createPool = mock.method(mysql, 'createPool', () => pool);
    const app = express();
    app.use(express.json());
    try {
        app.use('/api/auth', (await import('../../src/routes/auth.js')).default);
        app.use('/api/change-password', (await import('../../src/routes/change-password.js')).default);
    } finally {
        createPool.mock.restore();
        config.mock.restore();
    }

    const server = app.listen(port, '127.0.0.1');
    await once(server, 'listening');
    return { server, pool, base: `http://127.0.0.1:${server.address().port}/api` };
}
