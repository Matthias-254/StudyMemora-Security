import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import { loginRateLimit } from '../src/middleware/loginRateLimit.js';
import { startAuthTestServer } from './fixtures/auth-02-server.js';

const email = 'student@example.test';
const password = randomBytes(16).toString('hex');
let server;
let base;
let token;

async function post(path, body, headers = {}) {
    const response = await fetch(base + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
    });
    return { status: response.status, headers: response.headers, body: await response.json() };
}

function login(attempt = 'onjuist', headers) {
    return post('/auth/login', { email, password: attempt }, headers);
}

async function failLogins(count) {
    for (let i = 1; i <= count; i++) {
        assert.equal((await login()).status, 401, `Mislukte poging ${i}`);
    }
}

// Simuleer alleen in dit testproces een andere verbinding, zonder proxyheaders.
function loginFrom(ip, attempt) {
    server.prependOnceListener('request', req => {
        Object.defineProperty(req.socket, 'remoteAddress', { value: ip, configurable: true });
    });
    return login(attempt, { Connection: 'close' });
}

before(async () => {
    // Hergebruik de geïsoleerde server met echte routes en een gesimuleerde database.
    server = await startAuthTestServer();
    base = `http://127.0.0.1:${server.address().port}/api`;
    const registration = await post('/auth/register', {
        firstName: 'Test', lastName: 'Student', username: 'test', email, password,
    });
    assert.equal(registration.status, 201);
    token = registration.body.token;
});

beforeEach(async () => {
    await loginRateLimit.resetKey('127.0.0.1');
});

after(() => server?.close());

test('Een correcte login geeft 200 en een JWT', async () => {
    const result = await login(password);
    assert.equal(result.status, 200);
    assert.ok(result.body.token);
});

test('Een verkeerd wachtwoord behoudt de bestaande 401', async () => {
    const result = await login();
    assert.equal(result.status, 401);
    assert.equal(result.body.error, 'Ongeldige inloggegevens.');
});

test('De eerste vijf mislukte pogingen bereiken de loginhandler', async () => {
    await failLogins(5);
});

test('Poging zes geeft 429 met een Nederlandstalige melding en Retry-After', async () => {
    await failLogins(5);
    const result = await login();
    assert.equal(result.status, 429);
    assert.deepEqual(result.body, { error: 'Te veel mislukte inlogpogingen. Probeer het later opnieuw.' });
    const seconds = Number(result.headers.get('retry-after'));
    assert.ok(Number.isInteger(seconds) && seconds > 0 && seconds <= 900);
});

test('Ook een correct wachtwoord wordt vóór de databasequery tegengehouden', async t => {
    await failLogins(5);
    const { default: db } = await import('../src/config/db.js');
    const query = t.mock.method(db, 'query');
    assert.equal((await login(password)).status, 429);
    assert.equal(query.mock.callCount(), 0);
});

test('Succesvolle logins tellen niet mee en wissen eerdere mislukkingen niet', async () => {
    await failLogins(4);
    assert.equal((await login(password)).status, 200);
    assert.equal((await login(password)).status, 200);
    assert.equal((await login()).status, 401);
    assert.equal((await login(password)).status, 429);
});

test('De blokkering eindigt exact na 15 minuten en wordt niet verlengd door 429', async t => {
    const start = Date.now();
    let now = start;
    t.mock.method(Date, 'now', () => now);
    await failLogins(5);
    assert.equal((await login()).headers.get('retry-after'), '900');
    now = start + 899_000;
    const blocked = await login(password);
    assert.equal(blocked.status, 429);
    assert.equal(blocked.headers.get('retry-after'), '1');
    now = start + 900_000;
    assert.equal((await login(password)).status, 200);
});

test('Een tweede client-IP heeft een eigen teller', async () => {
    await failLogins(5);
    assert.equal((await loginFrom('192.0.2.10', password)).status, 200);
    assert.equal((await login(password)).status, 429);
});

test('IPv4 en hetzelfde adres in IPv6-notatie delen de teller', async () => {
    await failLogins(5);
    assert.equal((await loginFrom('::ffff:127.0.0.1', password)).status, 429);
});

test('Verschillende IPv6-adressen binnen hetzelfde subnet hebben eigen tellers', async () => {
    for (let i = 0; i < 5; i++) {
        assert.equal((await loginFrom('2001:db8::1')).status, 401);
    }
    assert.equal((await loginFrom('2001:db8::1', password)).status, 429);
    assert.equal((await loginFrom('2001:db8::2', password)).status, 200);
});

test('Onvolledige pogingen, onbekende accounts en geblokkeerde accounts tellen mee', async t => {
    await failLogins(2);
    assert.equal((await post('/auth/login', {})).status, 400);
    assert.equal((await post('/auth/login', { email: 'ander@example.test', password })).status, 401);
    const { default: db } = await import('../src/config/db.js');
    // Ook bij een blokkering wordt eerst het echte testwachtwoord gecontroleerd.
    const [[account]] = await db.query('SELECT id, name, email, password_hash FROM users WHERE email = ?', [email]);
    t.mock.method(db, 'query', async () => [[{ ...account, is_blocked: true }]]);
    assert.equal((await login(password)).status, 403);
    assert.equal((await login(password)).status, 429);
});

test('Een interne serverfout verbruikt geen mislukte inlogpoging', async t => {
    await failLogins(4);
    const { default: db } = await import('../src/config/db.js');
    const query = t.mock.method(db, 'query');
    query.mock.mockImplementationOnce(async () => { throw new Error('Gesimuleerde databasefout'); });
    t.mock.method(console, 'error', () => {});
    assert.equal((await login()).status, 500);
    assert.equal((await login(password)).status, 200);
});

test('Zelf ingestelde proxyheaders veranderen het client-IP niet', async () => {
    await failLogins(5);
    const result = await login(password, {
        'X-Forwarded-For': '192.0.2.20',
        Forwarded: 'for=192.0.2.20',
    });
    assert.equal(result.status, 429);
});

test('Een andere accountnaam deelt dezelfde limiet op hetzelfde IP', async () => {
    await failLogins(5);
    assert.equal((await post('/auth/login', { email: 'ander@example.test', password })).status, 429);
});

test('Een geblokkeerde login laat registratie en profielopvraging ongemoeid', async () => {
    await failLogins(5);
    assert.equal((await login()).status, 429);
    assert.equal((await post('/auth/register', {})).status, 400);
    const profile = await fetch(base + '/users/me', { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(profile.status, 200);
    assert.equal((await profile.json()).id, 1);
});
