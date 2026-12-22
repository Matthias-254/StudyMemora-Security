import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { startAuth04Server } from './fixtures/auth-04-server.js';

// De echte Express-app met een tijdelijke sleutel en een gesimuleerde database.
let fixture, owner, other;
const body = {
    title: 'Hoofdstuk', visibility: 'private',
    cards: [{ question: 'A', answer: '1' }, { question: 'B', answer: '2' }],
};

function post(path, data) {
    const headers = { 'Content-Type': 'application/json' };
    if (path.startsWith('ai/')) headers.Authorization = 'Bearer ' + owner;
    return fetch(fixture.base + '/api/' + path, {
        method: 'POST', headers,
        body: JSON.stringify(data),
    });
}

function edit(token, id = '1', data = body) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    return fetch(fixture.base + '/api/flashcard-sets/' + id, {
        method: 'PUT', headers, body: JSON.stringify(data),
    });
}

before(async () => {
    const password = randomBytes(24).toString('hex');
    process.env.NODE_ENV = 'test';
    fixture = await startAuth04Server({ password });
    async function login(email) {
        const res = await post('auth/login', { email, password });
        assert.equal(res.status, 200);
        const { token } = await res.json();
        assert.ok(token);
        return token;
    }
    owner = await login('student@example.test');
    other = await login('admin@example.test');
});

after(() => fixture?.server.close());

// De eerste controle loopt via de pool, de tweede op de vergrendelde rij.
// Alleen commit maakt de gewijzigde kaarten zichtbaar voor de test.
function transaction(t, { lockedOwner = 1, failSecond = false } = {}) {
    const state = { calls: [], cards: ['origineel'] };
    const calls = state.calls;
    t.mock.method(fixture.pool, 'query', async (sql, params) => {
        calls.push('controle');
        assert.match(sql, /^SELECT owner_id .*is_deleted = 0$/);
        return [params[0] === '1' ? [{ owner_id: 1 }] : []];
    });
    fixture.pool.getConnection = async () => {
        calls.push('verbinding');
        const pending = [];
        return {
            beginTransaction() { calls.push('begin'); },
            execute(sql, params) {
                if (sql.startsWith('SELECT')) {
                    assert.match(sql, /is_deleted = 0 FOR UPDATE$/);
                    assert.deepEqual(params, [1]);
                    calls.push('slot');
                    return [[{ owner_id: lockedOwner }]];
                }
                if (sql.startsWith('UPDATE flashcard_sets')) {
                    assert.deepEqual(params.slice(-2), [1, 1]);
                    calls.push('set');
                } else if (sql.startsWith('DELETE FROM flashcards')) {
                    assert.deepEqual(params, [1]);
                    calls.push('wissen');
                } else if (sql.startsWith('INSERT INTO flashcards')) {
                    calls.push('kaart');
                    if (failSecond && params[3] === 2) throw new Error('Gesimuleerde kaartfout');
                    assert.equal(params[0], 1);
                    pending.push(params[1]);
                } else {
                    throw new Error('Onverwachte query');
                }
                return [{ affectedRows: 1 }];
            },
            commit() { calls.push('commit'); state.cards = pending; },
            rollback() { calls.push('rollback'); },
            release() { calls.push('vrij'); },
        };
    };
    t.after(() => { delete fixture.pool.getConnection; });
    return state;
}

test('JOINT-02 | PUT zonder JWT stopt vóór de database', async t => {
    const state = transaction(t);
    const res = await edit();
    assert.equal(res.status, 401);
    assert.match(res.headers.get('www-authenticate'), /^Bearer /);
    assert.deepEqual(state.calls, []);
});

test('JOINT-02 | ongeldige en ontbrekende set geven respectievelijk 400 en 404', async t => {
    const state = transaction(t);
    assert.equal((await edit(owner, '1x')).status, 400);
    assert.deepEqual(state.calls, []);
    assert.equal((await edit(owner, '9')).status, 404);
    assert.deepEqual(state.calls, ['controle']);
});

test('JOINT-02 | geldige PUT door een andere gebruiker stopt vóór de transactie', async t => {
    const state = transaction(t);
    assert.equal((await edit(other)).status, 403);
    assert.deepEqual(state.calls, ['controle']);
});

test('JOINT-02 | onvolledige kaart blijft ook server-side geweigerd', async t => {
    const state = transaction(t);
    const res = await edit(owner, '1', { ...body, cards: [{ question: 'A', answer: ' ' }] });
    assert.equal(res.status, 400);
    assert.deepEqual(state.calls, ['controle']);
});

test('JOINT-02 | eigenaar wijzigt beide kaarten in één transactie', async t => {
    const state = transaction(t);
    assert.equal((await edit(owner)).status, 200);
    assert.deepEqual(state.calls, ['controle', 'verbinding', 'begin', 'slot', 'set', 'wissen',
        'kaart', 'kaart', 'commit', 'vrij']);
    assert.deepEqual(state.cards, ['A', 'B']);
});

test('JOINT-02 | gewijzigde eigenaar onder het slot geeft 403 zonder schrijfacties', async t => {
    const state = transaction(t, { lockedOwner: 2 });
    assert.equal((await edit(owner)).status, 403);
    assert.deepEqual(state.calls, ['controle', 'verbinding', 'begin', 'slot', 'rollback', 'vrij']);
});

test('JOINT-02 | fout op tweede kaart geeft veilige 500, rollback en vrijgave', async t => {
    const state = transaction(t, { failSecond: true });
    const log = t.mock.method(console, 'error', () => {});
    const res = await edit(owner);
    assert.equal(res.status, 500);
    assert.deepEqual(await res.json(), { message: 'Kon set niet bijwerken.' });
    assert.deepEqual(log.mock.calls.map(c => c.arguments), [['flashcard_set_update_failed']]);
    assert.deepEqual(state.calls, ['controle', 'verbinding', 'begin', 'slot', 'set', 'wissen',
        'kaart', 'kaart', 'rollback', 'vrij']);
    assert.deepEqual(state.cards, ['origineel']);
});

test('JOINT-02 | Helmet, beperkte CORS en leesbare Bearer-challenge werken samen', async () => {
    assert.equal(fixture.app.get('trust proxy'), false);
    const url = fixture.base + '/api/users/me';
    for (const origin of ['http://localhost:5173', 'http://localhost:4173']) {
        const preflight = await fetch(url, { method: 'OPTIONS', headers: {
            Origin: origin, 'Access-Control-Request-Method': 'GET',
            'Access-Control-Request-Headers': 'Authorization',
        } });
        assert.equal(preflight.status, 204);
        assert.equal(preflight.headers.get('access-control-allow-origin'), origin);
        assert.match(preflight.headers.get('access-control-allow-headers'), /authorization/i);
        const res = await fetch(url, { headers: { Origin: origin } });
        assert.equal(res.status, 401);
        assert.equal(res.headers.get('access-control-allow-origin'), origin);
        assert.match(res.headers.get('access-control-expose-headers'), /www-authenticate/i);
        assert.match(res.headers.get('www-authenticate'), /^Bearer /);
        assert.equal(res.headers.get('x-powered-by'), null);
        assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
        assert.equal(res.headers.get('x-frame-options'), 'DENY');
    }
    const denied = await fetch(url, { headers: { Origin: 'https://other.invalid' } });
    assert.equal(denied.headers.get('access-control-allow-origin'), null);
});

test('JOINT-02 | de vier limieten staan los van elkaar en melden HTTP 429', async t => {
    const events = [];
    t.mock.method(console, 'log', line => events.push(JSON.parse(line)));
    for (const [path, limit] of [
        ['auth/login', 5], ['contact', 5], ['ai/pdf-to-text', 10], ['ai/generate-flashcards', 10],
    ]) {
        // Na de eventuele sessiecontrole voorkomt lege invoer verdere verwerking.
        for (let i = 0; i < limit; i++) {
            assert.equal((await post(path, {})).status, 400, path);
        }
        const res = await post(path, {});
        assert.equal(res.status, 429, path);
        assert.ok(Number(res.headers.get('retry-after')) > 0);
    }
    const limited = events.filter(e => e.event === 'rate_limited' && e.status === 429);
    assert.deepEqual(limited.map(e => e.area), ['auth', 'contact', 'ai', 'ai']);
    assert.ok(events.some(e => e.event === 'security_threshold' && e.area === 'contact'));
    assert.equal((await fetch(fixture.base + '/health')).status, 200);
});
