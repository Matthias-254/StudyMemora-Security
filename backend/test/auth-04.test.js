import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import jwt from 'jsonwebtoken';
import { startAuth04Server } from './fixtures/auth-04-server.js';

let fixture;
let student;
let admin;
let middleware;
const identity = { sessionVersion: 1, userId: 1, email: 'student@example.test', role: 'student' };

async function request(path, authorization, method = 'GET', body) {
    const headers = {};
    if (authorization) headers.Authorization = authorization;
    if (body) headers['Content-Type'] = 'application/json';
    const response = await fetch(fixture.base + path, { method, headers, body: JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
}

before(async () => {
    const password = randomBytes(24).toString('hex');
    fixture = await startAuth04Server({ password });
    middleware = await import('../src/middleware/auth.js');
    async function login(email) {
        const result = await request('/api/auth/login', null, 'POST', { email, password });
        assert.equal(result.status, 200);
        assert.ok(result.body.token);
        return 'Bearer ' + result.body.token;
    }
    student = await login(identity.email);
    admin = await login('admin@example.test');
});

after(() => fixture?.server.close());

// Alleen ondertekenen met tijdelijke testsleutels. Geen JWT's opnemen in de uitvoer.
function signed(overrides = {}, options = {}, key = process.env.JWT_SECRET) {
    const token = jwt.sign({ ...identity, ...overrides }, key, { expiresIn: 60, ...options });
    return 'Bearer ' + token;
}

async function checkInvalid(header) {
    assert.deepEqual(await request('/api/flashcard-sets/my', header), {
        status: 401, body: { error: 'Ongeldige of verlopen token.' },
    });
    assert.deepEqual(await request('/api/admin/profile', header), {
        status: 401, body: { error: 'Invalid token' },
    });
    assert.deepEqual(await request('/api/flashcard-sets/1', header), {
        status: 401, body: { message: 'Geen toegang.' },
    });
}

test('Geldige studentlogin werkt met beide verplichte authenticatiecontracten', async () => {
    assert.deepEqual(await request('/api/flashcard-sets/my', student), { status: 200, body: [] });
    const profile = await request('/api/users/me', student);
    assert.equal(profile.status, 200);
    assert.equal(profile.body.id, 1);
});

const required = [
    'POST /ai/pdf-to-text', 'POST /ai/generate-flashcards',
    'GET /flashcard-sets/schools', 'POST /flashcard-sets', 'GET /flashcard-sets/my',
    'PATCH /flashcard-sets/1/visibility', 'PUT /flashcard-sets/1', 'DELETE /flashcard-sets/1',
    'POST /community/searches', 'POST /community/sets/1/like', 'DELETE /community/sets/1/like',
    'POST /community/sets/1/report', 'GET /saved-searches', 'POST /saved-searches',
    'DELETE /saved-searches/1', 'PUT /change-password',
];
const authenticated = [
    'GET /users/me', 'GET /users/profile-options', 'PUT /users/me', 'DELETE /users/me',
    'GET /users/dashboard/stats', 'GET /users/dashboard/favorites', 'POST /reports', 'GET /user/warnings',
];
const adminRoutes = [
    'GET /users', 'PATCH /users/1/status', 'GET /admin/dashboard', 'GET /admin/profile',
    'GET /admin/contact', 'GET /admin/contact/1', 'PATCH /admin/contact/1/unread', 'DELETE /admin/contact/1',
    'GET /admin/reports', 'GET /admin/reports/1', 'GET /admin/reports/1/flashcards',
    'PATCH /admin/reports/1/close', 'PATCH /admin/reports/1/delete-set', 'POST /admin/reports/1/warn',
];

async function checkDenied(routes, header, status, error) {
    for (const route of routes) {
        const [method, path] = route.split(' ');
        const result = await request('/api' + path, header, method);
        assert.deepEqual(result, { status, body: { error } }, route);
    }
}

test('Alle 38 beschermde endpoints weigeren een ontbrekende JWT vóór de database', async t => {
    const query = t.mock.method(fixture.pool, 'query');
    const sessions = t.mock.method(fixture.pool, 'execute');
    await checkDenied(required, null, 401, 'Geen toegang. Log eerst in.');
    await checkDenied([...authenticated, ...adminRoutes], null, 401, 'No token');
    assert.equal(sessions.mock.callCount(), 0);
    assert.equal(query.mock.callCount(), 0);
});

test('Alle 14 adminroutes weigeren studenten na alleen de sessiecontrole', async t => {
    const query = t.mock.method(fixture.pool, 'query');
    const sessions = t.mock.method(fixture.pool, 'execute');
    await checkDenied(adminRoutes, student, 403, 'Admins only');
    assert.equal(sessions.mock.callCount(), adminRoutes.length);
    assert.equal(query.mock.callCount(), 0);
});

test('Admin krijgt toegang tot dashboard en eigen profiel', async () => {
    assert.deepEqual(await request('/api/admin/dashboard', admin), {
        status: 200, body: { users: { total: 2, admins: 1 } },
    });
    const profile = await request('/api/admin/profile', admin);
    assert.equal(profile.status, 200);
    assert.equal(profile.body.role, 'admin');
    assert.equal(profile.body.id, 2);
});

test('Een ongeldige JWT behoudt beide foutcontracten', () => checkInvalid('Bearer ongeldig'));
test('Een verlopen JWT wordt geweigerd', () => checkInvalid(signed({}, { expiresIn: -1 })));
test('Een ongeldige handtekening wordt geweigerd', () => checkInvalid(signed({}, {}, randomBytes(32))));
test('Een afwijkend algoritme wordt geweigerd', () => checkInvalid(signed({}, { algorithm: 'HS384' })));
test('Een ander schema of extra gegevens in de header geven geen toegang', async () => {
    const other = admin.replace('Bearer ', 'Basic ');
    assert.equal((await request('/api/admin/profile', other)).status, 401);
    assert.equal((await request('/api/flashcard-sets/my', other)).status, 401);
    await checkInvalid(student + ' extra');
});

test('Ontbrekende, ongeldige en tegenstrijdige identiteitsclaims worden geweigerd', async () => {
    for (const userId of [undefined, null, 0, -1, 1.5, '1', true, {}, Number.MAX_SAFE_INTEGER + 1]) {
        await checkInvalid(signed({ userId, role: 'admin' }));
    }
    await checkInvalid(signed({ id: 2 }));
    await checkInvalid(signed({ userId: null, id: 1 }));
    for (const email of [undefined, null, ' ', 'ongeldig', 1]) await checkInvalid(signed({ email }));
    for (const role of [undefined, null, 'Admin', 'onbekend', ['admin']]) await checkInvalid(signed({ role }));
});

test('Ontbrekende tijdclaims, toekomstige uitgifte en meer dan één uur worden geweigerd', async () => {
    await checkInvalid('Bearer ' + jwt.sign(identity, process.env.JWT_SECRET));
    await checkInvalid(signed({}, { noTimestamp: true }));
    await checkInvalid(signed({ iat: Math.floor(Date.now() / 1000) + 60 }));
    await checkInvalid(signed({}, { expiresIn: 3601 }));
});

test('Alle wrappers normaliseren userId en id en laten extra claims weg', async () => {
    for (const verify of [middleware.default, middleware.authenticateJWT, middleware.optionalAuth]) {
        for (const claims of [{}, { userId: undefined, id: 1 }, { id: 1 }]) {
            const req = { headers: { authorization: signed({ ...claims, email: ' student@example.test ', extra: true }) } };
            let calls = 0;
            await verify(req, {}, () => calls++);
            assert.equal(calls, 1);
            assert.deepEqual(req.user, { id: 1, email: identity.email, role: 'student' });
        }
    }
});

test('Beide admincontroles weigeren ontbrekende en onvolledige identiteiten', () => {
    for (const guard of [middleware.adminOnly, middleware.requireAdmin]) {
        for (const user of [null, undefined, { role: 'admin' }, { ...identity, id: 1 }]) {
            const res = { set() {}, status(code) { this.code = code; return this; }, json() {} };
            guard({ user, headers: {} }, res, () => assert.fail('Onterecht adminrechten verleend'));
            assert.equal(res.code, user?.id === 1 ? 403 : 401);
        }
        let allowed = false;
        guard({ user: { id: 2, email: 'admin@example.test', role: 'admin' } }, {}, () => { allowed = true; });
        assert.equal(allowed, true);
    }
});

test('Optionele authenticatie laat alleen de eigenaar zijn privéset lezen', async () => {
    assert.equal((await request('/api/flashcard-sets/1', student)).status, 200);
    for (const [header, status] of [[null, 401], [admin, 403], ['Bearer ongeldig', 401]]) {
        assert.deepEqual(await request('/api/flashcard-sets/1', header), {
            status, body: { message: 'Geen toegang.' },
        });
    }
});

test('Publieke inhoud blijft zichtbaar en een ongeldig token levert geen personalisatie op', async () => {
    const req = { headers: { authorization: 'Bearer ongeldig' }, user: { id: 2, role: 'admin' } };
    await middleware.optionalAuth(req, {}, () => {});
    assert.equal(req.user, null);
    for (const header of [null, 'Bearer ongeldig', signed({}, { expiresIn: -1 }), student]) {
        const result = await request('/api/flashcard-sets/2', header);
        assert.equal(result.status, 200);
        assert.equal(result.body.set.visibility, 'community');
        const list = await request('/api/community/sets', header);
        assert.equal(list.status, 200);
        assert.equal(list.body[0].is_liked, header === student ? 1 : 0);
    }
});

test('Publieke routes werken anoniem en beveiligde AI-routes valideren na login', async () => {
    const ping = await fetch(fixture.base + '/ping');
    assert.equal(ping.status, 200);
    assert.equal(await ping.text(), 'pong');
    assert.deepEqual(await request('/health'), { status: 200, body: { status: 'OK' } });
    assert.deepEqual(await request('/api/community/schools'), { status: 200, body: [] });
    assert.equal((await request('/api/community/sets/2')).status, 200);

    // Lege invoer bereikt de bestaande validatie zonder data te schrijven of AI aan te roepen.
    for (const path of ['/auth/register', '/auth/login', '/contact']) {
        assert.equal((await request('/api' + path, null, 'POST', {})).status, 400, path);
    }
    for (const path of ['/ai/pdf-to-text', '/ai/generate-flashcards']) {
        assert.equal((await request('/api' + path, student, 'POST', {})).status, 400, path);
    }
});
