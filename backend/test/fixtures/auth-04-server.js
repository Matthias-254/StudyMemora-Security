import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mock } from 'node:test';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import express from 'express';
import mysql from 'mysql2/promise';
import { testDatabaseEnv } from './database-env.js';

// Alleen in een apart testproces. Gebruik de echte app en routes, zonder .env of MariaDB.
export async function startAuth04Server({ password, port = 0, duration = '1h' }) {
    if (!password) throw new Error('Kies een tijdelijk testwachtwoord.');
    const hash = await bcrypt.hash(password, 10);
    const accounts = [
        { id: 1, name: 'Test Student', email: 'student@example.test', role: 'student', is_blocked: 0, session_version: 1 },
        { id: 2, name: 'Test Admin', email: 'admin@example.test', role: 'admin', is_blocked: 0, session_version: 1 },
    ];
    const pool = {
        async getConnection() {
            return {
                async beginTransaction() {},
                async commit() {},
                execute: pool.query.bind(pool),
                async rollback() {},
                release() {},
            };
        },
        async execute(sql, [id]) {
            if (!sql.includes('session_version FROM users')) throw new Error('Onverwachte sessiequery');
            return [accounts.filter(account => account.id === id)];
        },
        async query(sql, params = []) {
            if (sql.includes('SELECT id, name, email, password_hash')) {
                const user = accounts.find(account => account.email === params[0]);
                return [user ? [{ ...user, password_hash: hash }] : []];
            }
            if (sql.includes('UPDATE users SET last_login_at')) return [{ affectedRows: 1 }];
            if (sql.includes('FROM users u')) {
                const user = accounts.find(account => account.id === params[0]);
                return [user ? [{ id: user.id, name: user.name, email: user.email }] : []];
            }
            if (sql.includes('SELECT id, name, email, role FROM users')) {
                return [accounts.filter(account => account.id === params[0])];
            }
            if (sql.includes('AS totalUsers')) return [[{ totalUsers: accounts.length }]];
            if (sql.includes('AS adminCount')) return [[{ adminCount: 1 }]];
            if (sql.includes('WHERE fs.owner_id = ?')) return [[]];
            if (sql.includes('WHERE fs.id = ?')) {
                const id = Number(params[0]);
                if (id !== 1 && id !== 2) return [[]];
                if (sql.includes('fs.is_public = true') && id !== 2) return [[]];
                return [[{ id, owner_id: 1, is_public: id === 2, title: id === 1 ? 'Privé' : 'Publiek' }]];
            }
            if (sql.includes('FROM flashcards')) return [[]];
            if (sql.includes('AS is_liked')) return [[{ id: 2, is_liked: params[0] === 1 ? 1 : 0 }]];
            if (sql.includes('FROM schools ORDER BY name')) return [[]];
            throw new Error('Onverwachte query in de AUTH-04-testomgeving.');
        },
    };

    Object.assign(process.env, testDatabaseEnv());
    process.env.JWT_SECRET = randomBytes(32).toString('hex');
    process.env.JWT_EXPIRES_IN = duration;
    const config = mock.method(dotenv, 'config', () => ({}));
    const createPool = mock.method(mysql, 'createPool', () => pool);
    const listen = express.application.listen;
    let server;
    // Bind uitsluitend aan loopback, ook als de normale app op alle interfaces luistert.
    const binding = mock.method(express.application, 'listen', function () {
        server = listen.call(this, port, '127.0.0.1');
        return server;
    });
    try {
        const { default: app } = await import('../../app.js');
        if (!server.listening) await once(server, 'listening');
        const base = `http://127.0.0.1:${server.address().port}`;
        console.log(`AUTH-04 zonder MariaDB op ${base}`);
        return { app, server, base, pool, accounts };
    } finally {
        binding.mock.restore();
        createPool.mock.restore();
        config.mock.restore();
    }
}
