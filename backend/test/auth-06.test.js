import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { loginRateLimit } from '../src/middleware/loginRateLimit.js';
import { apiFetch, apiError, readApiJson } from '../../frontend/src/utils/apiFetch.js';
import { startAuth04Server } from './fixtures/auth-04-server.js';

const password = randomBytes(24).toString('hex');
const email = 'student@example.test';
const challenge = 'Bearer realm="StudyMemora"';
let fixture, student, admin, expired;

async function request(path, token, method = 'GET', body) {
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body) headers['Content-Type'] = 'application/json';
    const res = await fetch(fixture.base + '/api/' + path, {
        method, headers, body: JSON.stringify(body), redirect: 'manual',
    });
    return { status: res.status, headers: res.headers, data: await res.json() };
}

function login(value, address = email) {
    return request('auth/login', null, 'POST', { email: address, password: value });
}

before(async () => {
    fixture = await startAuth04Server({ password });
    student = (await login(password)).data.token;
    admin = (await login(password, 'admin@example.test')).data.token;
    assert.ok(student && admin);
    expired = jwt.sign({ sessionVersion: 1, userId: 1, email, role: 'student' }, process.env.JWT_SECRET, { expiresIn: -1 });
});
beforeEach(() => loginRateLimit.resetKey('127.0.0.1'));
after(() => fixture?.server.close());

for (const [label, token] of [
    ['ontbrekende', () => null], ['ongeldige', () => 'ongeldig'], ['verlopen', () => expired],
]) {
    test('Een ' + label + ' JWT geeft 401 met Bearer-challenge vóór databasegebruik', async t => {
        const query = t.mock.method(fixture.pool, 'query');
        const sessions = t.mock.method(fixture.pool, 'execute');
        for (const path of ['users/me', 'admin/dashboard', 'flashcard-sets/my']) {
            const result = await request(path, token());
            assert.equal(result.status, 401, path);
            assert.equal(result.headers.get('www-authenticate'), challenge + (token() ? ', error="invalid_token"' : ''));
            assert.match(result.headers.get('access-control-expose-headers'), /WWW-Authenticate/i);
            assert.deepEqual(Object.keys(result.data), ['error']);
        }
        assert.equal(query.mock.callCount(), 0);
        assert.equal(sessions.mock.callCount(), 0);
    });
}

test('Geldige student krijgt 200 op het profiel en 403 op het admindashboard', async () => {
    const profile = await request('users/me', student);
    assert.equal(profile.status, 200);
    assert.equal(profile.data.id, 1);
    const denied = await request('admin/dashboard', student);
    assert.equal(denied.status, 403);
    assert.equal(denied.headers.has('www-authenticate'), false);
    assert.equal(denied.data.error, 'Admins only');
});

test('Admin krijgt 200 en de verwachte dashboardgegevens', async () => {
    const result = await request('admin/dashboard', admin);
    assert.equal(result.status, 200);
    assert.deepEqual(result.data.users, { total: 2, admins: 1 });
});

test('Optionele authenticatie laat publieke gegevens anoniem toegankelijk', async () => {
    for (const token of [null, 'ongeldig', expired]) {
        const result = await request('community/sets', token);
        assert.equal(result.status, 200);
        assert.equal(result.data[0].is_liked, 0);
        assert.equal(result.headers.has('www-authenticate'), false);
        const restricted = await request('flashcard-sets/1', token);
        assert.equal(restricted.status, 401);
        assert.ok(restricted.headers.has('www-authenticate'));
    }
    assert.equal((await request('flashcard-sets/1', admin)).status, 403);
    assert.equal((await request('flashcard-sets/1', student)).status, 200);
});

test('Ongeldige inloggegevens geven vijf keer 401 en daarna 429 met Retry-After', async () => {
    for (let i = 0; i < 5; i++) {
        const result = await login('fout');
        assert.equal(result.status, 401);
        assert.equal(result.data.error, 'Ongeldige inloggegevens.');
        assert.equal(result.headers.has('www-authenticate'), false);
    }
    const limited = await login(password);
    assert.equal(limited.status, 429);
    assert.ok(Number(limited.headers.get('retry-after')) > 0);
});

test('Blokkering geeft alleen na een correct wachtwoord 403 en nooit een token', async t => {
    const hash = await bcrypt.hash(password, 10);
    t.mock.method(fixture.pool, 'query', async () => [[{ is_blocked: true, password_hash: hash }]]);
    const invalid = await login('fout');
    assert.equal(invalid.status, 401);
    assert.equal(invalid.data.error, 'Ongeldige inloggegevens.');
    const blocked = await login(password);
    assert.equal(blocked.status, 403);
    assert.deepEqual(Object.keys(blocked.data), ['error']);
});

test('Onvolledige of verkeerd getypeerde invoer en korte wachtwoorden geven 400', async t => {
    const query = t.mock.method(fixture.pool, 'query');
    assert.equal((await login({})).status, 400);
    assert.equal((await login(password, [])).status, 400);
    assert.equal((await request('auth/login', null, 'POST')).status, 400);
    const registration = { firstName: 'Test', lastName: 'Student', username: 'test', email, password: 'kort' };
    assert.equal((await request('auth/register', null, 'POST', registration)).status, 400);
    const body = { currentPassword: password, newPassword: 'kort', confirmPassword: 'kort' };
    assert.equal((await request('change-password', student, 'PUT', body)).status, 400);
    for (const method of ['PUT', 'DELETE']) {
        assert.equal((await request('users/me', student, method, {})).status, 400);
    }
    assert.equal(query.mock.callCount(), 0);
});

test('Een fout bevestigingswachtwoord geeft 401 zonder de geldige JWT af te wijzen', async t => {
    const hash = await bcrypt.hash(password, 10);
    const query = t.mock.method(fixture.pool, 'query', async () => [[{ password_hash: hash }]]);
    for (const [path, method, body] of [
        ['users/me', 'PUT', { password: 'fout' }],
        ['users/me', 'DELETE', { password: 'fout' }],
        ['change-password', 'PUT', { currentPassword: 'fout', newPassword: password, confirmPassword: password }],
    ]) {
        const result = await request(path, student, method, body);
        assert.equal(result.status, 401);
        assert.equal(result.headers.has('www-authenticate'), false);
    }
    assert.equal(query.mock.callCount(), 3);
});

test('Een ontbrekend profiel geeft 404 in plaats van een lege 200', async t => {
    t.mock.method(fixture.pool, 'query', async () => [[]]);
    assert.equal((await request('users/me', student)).status, 404);
});

test('Een andere eigenaar krijgt bij elke setwijziging 403 zonder schrijfacties', async t => {
    const query = t.mock.method(fixture.pool, 'query', async () => [[{ owner_id: 1 }]]);
    for (const [method, suffix] of [['PUT', ''], ['DELETE', ''], ['PATCH', '/visibility']]) {
        const result = await request('flashcard-sets/1' + suffix, admin, method, { cards: [] });
        assert.equal(result.status, 403);
    }
    assert.equal(query.mock.callCount(), 3);
    for (const call of query.mock.calls) assert.match(call.arguments[0], /^SELECT owner_id/);
});

test('De eigenaar kan de zichtbaarheid wijzigen en een ontbrekende set geeft 404', async t => {
    t.mock.method(fixture.pool, 'query', async (sql, params) => {
        if (sql.startsWith('SELECT owner_id')) return [params[0] === '1' ? [{ owner_id: 1 }] : []];
        return [{ affectedRows: 1 }];
    });
    assert.equal((await request('flashcard-sets/1/visibility', student, 'PATCH')).status, 200);
    assert.equal((await request('flashcard-sets/3/visibility', student, 'PATCH')).status, 404);
});

test('Een onverwachte databasefout geeft veilige JSON met 500', async t => {
    t.mock.method(fixture.pool, 'query', async () => { throw new Error('Interne testdetails'); });
    const result = await request('users/me', student);
    assert.equal(result.status, 500);
    assert.deepEqual(result.data, { error: 'Er is iets misgegaan. Probeer opnieuw.' });
});

test('Ongeldige JSON geeft 400 zonder invoer of stacktrace', async () => {
    const res = await fetch(fixture.base + '/api/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"onvolledig":',
    });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Ongeldige aanvraag.' });
});

test('Frontend bewaart de sessie bij 403, wachtwoordfouten en verouderde responses', async t => {
    // Alleen de browseropslag en navigatie simuleren. De HTTP-responses komen van Express.
    const storage = new Map([['token', student], ['user', 'student'], ['thema', 'licht']]);
    const redirects = [];
    for (const [name, value] of Object.entries({
        localStorage: { getItem: key => storage.get(key), removeItem: key => storage.delete(key) },
        window: { location: { replace: path => redirects.push(path) } },
    })) {
        const original = Object.getOwnPropertyDescriptor(globalThis, name);
        Object.defineProperty(globalThis, name, { configurable: true, value });
        t.after(() => original ? Object.defineProperty(globalThis, name, original) : delete globalThis[name]);
    }
    const get = (path, token) => apiFetch(fixture.base + '/api/' + path, {
        headers: { Authorization: 'Bearer ' + token },
    });
    const denied = await get('admin/dashboard', student);
    assert.equal(denied.status, 403);
    assert.match(apiError(denied), /onvoldoende rechten/);
    assert.throws(() => readApiJson(denied), /onvoldoende rechten/);
    const hash = await bcrypt.hash(password, 10);
    t.mock.method(fixture.pool, 'query', async () => [[{ password_hash: hash }]]);
    const wrong = await apiFetch(fixture.base + '/api/users/me', {
        method: 'DELETE', headers: { Authorization: 'Bearer ' + student, 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'fout' }),
    });
    assert.equal(wrong.status, 401);
    await get('users/me', expired);
    assert.ok(storage.get('token') === student && storage.has('user'));
    assert.deepEqual(redirects, []);
    storage.set('token', expired);
    const rejected = await get('users/me', expired);
    assert.equal(rejected.status, 401);
    assert.deepEqual([...storage.keys()], ['thema']);
    assert.deepEqual(redirects, ['/login']);
});
