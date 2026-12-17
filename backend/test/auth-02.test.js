import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import jwt from 'jsonwebtoken';
import { startAuthTestServer } from './fixtures/auth-02-server.js';

// Test iedere opstart met een schone modulecache en zonder de lokale .env.
function checkStartup(duration, entry) {
    const env = { ...process.env, JWT_SECRET: randomBytes(32).toString('hex'), PORT: '0' };
    if (duration === undefined) delete env.JWT_EXPIRES_IN;
    else env.JWT_EXPIRES_IN = duration;
    return spawnSync(process.execPath, ['--input-type=module', '-e', `
        import dotenv from 'dotenv';
        dotenv.config = () => ({});
        const { JWT_EXPIRES_IN_SECONDS } = await import(process.argv[1]);
        // Schrijf het getal als JSON zonder terminalkleuren of consoleopmaak.
        process.stdout.write(JSON.stringify(JWT_EXPIRES_IN_SECONDS));
    `, entry], { env, cwd: new URL('../', import.meta.url), encoding: 'utf8', timeout: 5000 });
}

for (const [value, seconds] of [[undefined, 3600], ['1h', 3600], ['60m', 3600], ['3600s', 3600], ['15m', 900], ['1s', 1]]) {
    test(`JWT_EXPIRES_IN (${value ?? 'standaard'}) = ${seconds} s`, () => {
        const result = checkStartup(value, './src/config/jwt.js');
        assert.equal(result.status, 0);
        assert.equal(JSON.parse(result.stdout), seconds);
    });
}

for (const value of ['', '   ', 'abc', '60', '1.5m', '1m30s', '0s', '-5m', '3601s', '61m', '2h', '7d']) {
    test(`JWT_EXPIRES_IN=${JSON.stringify(value)} wordt geweigerd`, () => {
        const result = checkStartup(value, './app.js');
        assert.equal(result.status, 1);
        assert.match(result.stderr, /Ongeldige JWT_EXPIRES_IN/);
        assert.doesNotMatch(result.stdout, /Backend running/);
    });
}

test('Registratie en login gebruiken 30s en alle controles respecteren de exacte vervaltijd', async t => {
    const server = await startAuthTestServer('30s');
    t.after(() => server.close());
    const base = `http://127.0.0.1:${server.address().port}/api`;
    const email = 'student@example.test';
    const password = randomBytes(16).toString('hex');
    const now = Math.floor(Date.now() / 1000);
    let clock = now;
    t.mock.method(Date, 'now', () => clock * 1000);

    for (const [action, status] of [['register', 201], ['login', 200]]) {
        clock = now;
        const response = await fetch(`${base}/auth/${action}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ firstName: 'Test', lastName: 'Student', username: 'test', email, password }),
        });
        assert.equal(response.status, status);
        const { token } = await response.json();
        const { iat, exp } = jwt.verify(token, process.env.JWT_SECRET);
        assert.equal(iat, now);
        assert.equal(exp - iat, 30);

        // Dezelfde JWT één seconde vóór en precies op de vervaltijd aanbieden.
        const headers = { Authorization: `Bearer ${token}` };
        for (const [path, expiredStatus] of [['/flashcard-sets/my', 401], ['/users/me', 403], ['/flashcard-sets/1', 403]]) {
            clock = exp - 1;
            const valid = await fetch(base + path, { headers });
            assert.equal(valid.status, 200, `${action} ${path} vóór exp`);
            clock = exp;
            const expired = await fetch(base + path, { headers });
            assert.equal(expired.status, expiredStatus, `${action} ${path} op exp`);
        }
    }
});
