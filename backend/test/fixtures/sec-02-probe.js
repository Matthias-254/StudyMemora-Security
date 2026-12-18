import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { testDatabaseEnv } from './database-env.js';

const root = fileURLToPath(new URL('../../../', import.meta.url));

// Elk proces krijgt alleen fictieve configuratie. Blokkeer echte verbindingen en listen().
export function probe(overrides = {}, target = 'app') {
    const env = {
        ...testDatabaseEnv(), JWT_SECRET: randomBytes(32).toString('hex'), ...overrides,
    };
    if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot;
    for (const key of Object.keys(env)) if (env[key] === undefined) delete env[key];
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', `
        import dotenv from 'dotenv';
        import express from 'express';
        import mysql from 'mysql2/promise';
        dotenv.config = () => ({});
        let pool, connection, port;
        mysql.createPool = options => { pool = options; return {}; };
        mysql.createConnection = async options => { connection = options; return {}; };
        express.application.listen = value => { port = value; };
        // Houd stdout machineleesbaar en controleer ook gewone logmeldingen op lekken.
        console.log = console.error;
        if (process.argv[1] === 'app') {
            await import('./app.js');
        } else {
            const { connectForScripts } = await import('./src/database/connection.js');
            await connectForScripts();
        }
        const options = pool || connection;
        process.stdout.write(JSON.stringify({
            pool: Boolean(pool), connection: Boolean(connection), port,
            dbPort: options.port, loopback: options.host === '127.0.0.1',
            hostCorrect: options.host === (process.env.DB_HOST ?? '127.0.0.1'),
            userCorrect: options.user === process.env.DB_USER,
            passwordCorrect: options.password === process.env.DB_PASS,
            databaseCorrect: pool ? pool.database === process.env.DB_NAME : !options.database,
            multipleStatements: Boolean(options.multipleStatements),
        }));
    `, target], {
        cwd: new URL('../../', import.meta.url), env, encoding: 'utf8', timeout: 10000,
    });
    const output = result.stdout + result.stderr;
    const leaked = [env.JWT_SECRET, env.DB_PASS, ...Object.values(overrides)]
        .some(value => value?.trim().length >= 8 && output.includes(value));
    // Geef nooit de ruwe procesuitvoer door aan assertions of het bewijsscript.
    return {
        status: result.status,
        leaked,
        rejected: name => result.status === 1 && !leaked && !result.stdout &&
            result.stderr.includes(name),
        settings: result.status === 0 && !leaked ? JSON.parse(result.stdout) : null,
    };
}

// Beperk de Git-vertrouwensinstelling tot dit proces en deze werkmap.
export function gitCheck(...args) {
    const result = spawnSync('git', [
        '-c', 'safe.directory=' + root.replaceAll('\\', '/').replace(/\/$/, ''),
        '--no-optional-locks', ...args,
    ], { cwd: root, encoding: 'utf8' });
    if (result.error || ![0, 1].includes(result.status)) throw new Error('Git-controle mislukt.');
    return result;
}
