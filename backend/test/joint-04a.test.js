import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import { inspect } from 'node:util';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { startAuth04Server } from './fixtures/auth-04-server.js';

const password = randomBytes(24).toString('hex');
const email = 'student@example.test';
let fixture, student, admin, hash;

async function request(path, token, method = 'GET', body) {
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body) headers['Content-Type'] = 'application/json';
    return fetch(fixture.base + '/api/' + path, { method, headers, body: JSON.stringify(body) });
}

before(async () => {
    fixture = await startAuth04Server({ password });
    hash = await bcrypt.hash(password, 10);
    async function login(address) {
        const res = await request('auth/login', null, 'POST', { email: address, password });
        assert.equal(res.status, 200);
        return (await res.json()).token;
    }
    student = await login(email);
    admin = await login('admin@example.test');
});
after(() => fixture?.server.close());

test('JOINT-04A geweigerde versieclaims bereiken de database niet', async t => {
    const sessions = t.mock.method(fixture.pool, 'execute');
    assert.equal(jwt.decode(student).sessionVersion, 1);
    for (const sessionVersion of [undefined, null, 0, -1, 1.5, '1', true]) {
        const token = jwt.sign({ userId: 1, email, role: 'student', sessionVersion },
            process.env.JWT_SECRET, { expiresIn: 60 });
        assert.equal((await request('users/me', token)).status, 401);
    }
    assert.equal(sessions.mock.callCount(), 0);
});

test('JOINT-04A blokkering, deblokkering en verwijdering herstellen geen toegang', async t => {
    const account = { ...fixture.accounts[0], is_blocked: 1 };
    const rows = [account];
    t.mock.method(fixture.pool, 'execute', async () => [rows]);
    assert.equal((await request('users/me', student)).status, 401);
    Object.assign(account, { is_blocked: 0, session_version: 3 });
    assert.equal((await request('users/me', student)).status, 401);
    assert.equal((await request('flashcard-sets/1', student)).status, 401);
    const list = await request('community/sets', student);
    assert.equal(list.status, 200);
    assert.equal((await list.json())[0].is_liked, 0);
    rows.pop();
    assert.equal((await request('users/me', student)).status, 401);
});

test('JOINT-04A een admin trekt bij beide statuswijzigingen oude sessies in', async t => {
    const account = { ...fixture.accounts[0] };
    const read = fixture.pool.execute.bind(fixture.pool);
    t.mock.method(fixture.pool, 'execute', async (sql, params) =>
        params[0] === 1 ? [[account]] : read(sql, params));
    t.mock.method(fixture.pool, 'query', async (sql, params) => {
        if (sql.includes("role = 'admin'")) return [[fixture.accounts[1]]];
        if (sql.includes('INSERT INTO admin_audit')) {
            assert.deepEqual(params, [2, account.is_blocked ? 'account.block' : 'account.unblock', 'user', 1, null]);
            return [{ affectedRows: 1 }];
        }
        if (sql.includes('SELECT is_blocked')) return [[account]];
        assert.match(sql, /SET is_blocked = \?, session_version = session_version \+ 1 WHERE id = \?/);
        assert.equal(params[1], 1);
        account.is_blocked = params[0];
        account.session_version++;
        return [{ affectedRows: 1 }];
    });
    for (const blocked of [1, 0]) {
        assert.equal((await request('users/1/status', admin, 'PATCH')).status, 200);
        assert.equal(account.is_blocked, blocked);
        assert.equal((await request('users/me', student)).status, 401);
    }
    assert.equal(account.session_version, 3);
});

test('JOINT-04A de huidige rol bepaalt de rechten', async t => {
    t.mock.method(fixture.pool, 'execute', async () => [[{ ...fixture.accounts[1], role: 'student' }]]);
    assert.equal((await request('admin/dashboard', admin)).status, 403);
    assert.equal((await request('users/me', admin)).status, 200);
});

test('JOINT-04A bij een databasefout ontbreekt toegang en blijft de foutmelding generiek', async t => {
    t.mock.method(fixture.pool, 'execute', async () => { throw new Error('testdetails'); });
    const query = t.mock.method(fixture.pool, 'query');
    const res = await request('users/me', student);
    assert.equal(res.status, 500);
    assert.equal((await res.text()).includes('testdetails'), false);
    assert.equal(query.mock.callCount(), 0);
});

test('JOINT-04A een geslaagde wachtwoordwijziging trekt het gebruikte JWT in', async t => {
    const account = { ...fixture.accounts[0] };
    t.mock.method(fixture.pool, 'execute', async () => [[account]]);
    t.mock.method(fixture.pool, 'query', async (sql, params) => {
        if (sql.includes('SELECT password_hash')) return [[{ password_hash: hash }]];
        assert.match(sql, /SET password_hash = \?, session_version = session_version \+ 1/);
        assert.match(sql, /WHERE id = \? AND session_version = \? AND is_blocked = 0/);
        assert.deepEqual(params.slice(1), [1, 1]);
        account.session_version++;
        return [{ affectedRows: 1 }];
    });
    const next = randomBytes(24).toString('hex');
    const res = await request('change-password', student, 'PUT',
        { currentPassword: password, newPassword: next, confirmPassword: next });
    assert.equal(res.status, 200);
    assert.equal((await request('users/me', student)).status, 401);
});

test('JOINT-04A registratie, login en wachtwoordfouten loggen geen databasegegevens', async t => {
    const lines = [];
    for (const method of ['log', 'error', 'warn']) {
        t.mock.method(console, method, (...values) => lines.push(inspect(values)));
    }
    t.mock.method(fixture.pool, 'query', async sql => {
        if (sql.includes('SELECT id FROM users WHERE email')) return [[]];
        throw Object.assign(new Error('interne-testdetails'), { sql, values: [email, password, hash] });
    });
    const registration = { firstName: 'Test', lastName: 'Student', username: 'test', email, password };
    const next = randomBytes(24).toString('hex');
    for (const [path, token, method, body] of [
        ['auth/register', null, 'POST', registration],
        ['auth/login', null, 'POST', { email, password }],
        ['change-password', student, 'PUT', { currentPassword: password, newPassword: next, confirmPassword: next }],
    ]) {
        const res = await request(path, token, method, body);
        assert.equal(res.status, 500);
        const output = lines.join('') + await res.text();
        assert.ok(!['interne-testdetails', 'SELECT ', 'INSERT ', email, password, hash, student]
            .some(value => output.includes(value)));
    }
    for (const operation of ['registration', 'login']) {
        assert.ok(lines.some(line => line.includes('api_error') && line.includes(operation) && line.includes('requestId')));
    }
});

for (const [label, expected, steps] of [
    ['succes', 200, 'begin lock delete commit release'],
    ['schrijffout', 500, 'begin lock delete rollback release'],
    ['rollbackfout', 500, 'begin lock delete rollback destroy'],
    ['intussen ingetrokken', 401, 'begin lock rollback release'],
]) {
    test('JOINT-04A accounttransactie bij ' + label, async t => {
        const calls = [];
        const connection = {
            async beginTransaction() { calls.push('begin'); },
            async execute(sql, params) {
                if (sql.startsWith('SELECT')) {
                    calls.push('lock');
                    assert.match(sql, /session_version = \? AND is_blocked = 0 FOR UPDATE/);
                    assert.deepEqual(params, [1, 1]);
                    return [label === 'intussen ingetrokken' ? [] : [{ password_hash: hash }]];
                }
                assert.match(sql, /^DELETE /);
                assert.ok(params.every(id => id === 1));
                if (sql.startsWith('DELETE FROM users')) {
                    calls.push('delete');
                    if (label !== 'succes') throw new Error('testfout');
                }
                return [{ affectedRows: 1 }];
            },
            async commit() { calls.push('commit'); },
            async rollback() {
                calls.push('rollback');
                if (label === 'rollbackfout') throw new Error('testfout');
            },
            release() { calls.push('release'); },
            destroy() { calls.push('destroy'); },
        };
        const checkout = t.mock.method(fixture.pool, 'getConnection', async () => connection);
        const query = t.mock.method(fixture.pool, 'query');
        const res = await request('users/me', student, 'DELETE', { password });
        assert.equal(res.status, expected);
        assert.equal(checkout.mock.callCount(), 1);
        assert.equal(query.mock.callCount(), 0);
        assert.equal(calls.join(' '), steps);
    });
}

test('JOINT-04A PDF en AI controleren de sessie vóór de limiter en verwerking', async t => {
    t.mock.method(fixture.pool, 'execute', async () => [[]]);
    for (const path of ['ai/pdf-to-text', 'ai/generate-flashcards']) {
        for (const token of [null, 'ongeldig', student]) {
            const res = await request(path, token, 'POST', { text: 'VRAAG: Welke kleur? ANTWOORD: Groen.' });
            assert.equal(res.status, 401);
            assert.match(res.headers.get('www-authenticate'), /^Bearer /);
            assert.equal(res.headers.has('ratelimit'), false);
        }
    }
});

test('JOINT-04A ingelogde gebruiker kan voorbereide vraag-antwoordparen verwerken', async () => {
    const res = await request('ai/generate-flashcards', student, 'POST',
        { text: 'VRAAG: Welke kleur? ANTWOORD: Groen.' });
    assert.equal(res.status, 200);
    assert.ok(res.headers.has('ratelimit'));
    assert.deepEqual((await res.json()).flashcards, [{ question: 'Welke kleur?', answer: 'Groen.' }]);
});

for (const partial of [false, true]) {
    test('JOINT-04A Ollama-time-out ' + (partial ? 'tijdens de inhoud' : 'vóór de headers'), async t => {
        let received = false;
        const service = createServer((req, res) => {
            received = true;
            req.resume();
            if (partial) res.write('{"response":"onvolledig');
            // Laat de verbinding open tot de client zijn deadline bereikt.
        });
        // Ook bij een regressie zonder deadline mag de test niet blijven hangen.
        service.setTimeout(5000, socket => socket.destroy());
        service.listen(0, '127.0.0.1');
        await once(service, 'listening');
        t.after(() => {
            service.closeAllConnections();
            service.close();
        });
        const original = globalThis.fetch;
        const timeout = AbortSignal.timeout.bind(AbortSignal);
        let deadline;
        t.mock.method(AbortSignal, 'timeout', ms => {
            deadline = ms;
            return timeout(350);
        });
        t.mock.method(globalThis, 'fetch', (url, options) => {
            if (url.startsWith(fixture.base + '/')) return original(url, options);
            assert.equal(url, 'http://localhost:11434/api/generate');
            return original('http://127.0.0.1:' + service.address().port, options);
        });
        const res = await request('ai/generate-flashcards', student, 'POST',
            { text: 'De planeet Luma heeft twee manen en een groene atmosfeer.' });
        assert.equal(received, true);
        assert.equal(deadline, 30_000);
        assert.equal(res.status, 504);
        assert.deepEqual(await res.json(), { error: 'Genereren duurde te lang. Probeer opnieuw.' });
    });
}
