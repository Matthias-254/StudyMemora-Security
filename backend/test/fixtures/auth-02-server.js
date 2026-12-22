import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mock } from 'node:test';
import dotenv from 'dotenv';
import express from 'express';
import mysql from 'mysql2/promise';
import { testDatabaseEnv } from './database-env.js';

// Alleen voor een apart testproces. Gebruik de echte routes met één tijdelijke student.
export async function startAuthTestServer(duration, port = 0) {
    mock.method(dotenv, 'config', () => ({}));
    Object.assign(process.env, testDatabaseEnv());
    process.env.JWT_SECRET = randomBytes(32).toString('hex');
    if (duration === undefined) delete process.env.JWT_EXPIRES_IN;
    else process.env.JWT_EXPIRES_IN = duration;

    let student;
    mock.method(mysql, 'createPool', () => ({
        async execute(sql, [id]) {
            if (!sql.includes('session_version FROM users')) throw new Error('Onverwachte sessiequery');
            return [student?.id === id ? [student] : []];
        },
        async query(sql, params) {
            if (sql.includes('SELECT id FROM users')) return [student ? [{ id: 1 }] : []];
            if (sql.includes('INSERT INTO users')) {
                student = { id: 1, name: params[0], email: params[1], password_hash: params[2], role: 'student', is_blocked: 0, session_version: 1 };
                return [{ insertId: 1 }];
            }
            if (sql.includes('SELECT id, name, email')) return [student?.email === params[0] ? [student] : []];
            if (sql.includes('UPDATE users SET last_login_at')) return [{}];
            if (sql.includes('FROM users u')) return [[{ id: student.id, name: student.name }]];
            if (sql.includes('WHERE fs.owner_id = ?')) return [[]];
            if (sql.includes('WHERE fs.id = ?')) return [[{ id: 1, owner_id: 1, is_public: false }]];
            if (sql.includes('FROM flashcards')) return [[]];
            throw new Error('Onverwachte databasequery in AUTH-02');
        },
    }));

    const app = express();
    app.use(express.json());
    app.use('/api/auth', (await import('../../src/routes/auth.js')).default);
    app.use('/api/users', (await import('../../src/routes/users.js')).default);
    app.use('/api/flashcard-sets', (await import('../../src/routes/flashcardSets.js')).default);
    const server = app.listen(port, '127.0.0.1');
    await once(server, 'listening');
    console.log(`AUTH-02 zonder MariaDB op http://127.0.0.1:${server.address().port}`);
    return server;
}
