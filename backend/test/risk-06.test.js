import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { startAuth04Server } from './fixtures/auth-04-server.js';

let fixture, token;
async function request(method, path, body) {
    return fetch(fixture.base + '/api/' + path, {
        method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
}
before(async () => {
    const password = randomBytes(24).toString('hex');
    fixture = await startAuth04Server({ password });
    const res = await request('POST', 'auth/login', { email: 'admin@example.test', password });
    assert.equal(res.status, 200);
    token = (await res.json()).token;
});
after(() => fixture?.server.close());

function transaction(t, fail = false) {
    const events = [];
    t.mock.method(fixture.pool, 'getConnection', async () => ({
        async beginTransaction() { events.push('begin'); },
        async execute(sql, params) {
            if (sql.includes("role = 'admin'")) {
                assert.match(sql, /session_version = \? FOR UPDATE/);
                assert.deepEqual(params, [2, 1]);
                return [[{ id: 2 }]];
            }
            if (sql.startsWith('SELECT set_id')) return [[{ set_id: 8 }]];
            if (sql.startsWith('SELECT owner_id')) return [[{ owner_id: 9 }]];
            if (sql.includes('SELECT id, subject')) return [[{ id: 4 }]];
            if (sql.includes('INSERT INTO admin_audit')) {
                assert.match(sql, /'success'/);
                events.push(params);
                if (fail) throw new Error('testdetails');
            } else events.push('write');
            return [{ affectedRows: 1 }];
        },
        async commit() { events.push('commit'); },
        async rollback() { events.push('rollback'); },
        release() { events.push('release'); },
    }));
    return events;
}

for (const [method, path, action, resource, related = null] of [
    ['PATCH', 'reports/4/close', 'report.close', 'report'],
    ['PATCH', 'reports/4/delete-set', 'report.delete_set', 'report', 8],
    ['POST', 'reports/4/warn', 'report.warn', 'report', 9],
    ['GET', 'contact/4', 'contact.read', 'contact'],
    ['PATCH', 'contact/4/unread', 'contact.unread', 'contact'],
    ['DELETE', 'contact/4', 'contact.delete', 'contact'],
]) {
    test(action + ' registreert alleen vaste velden voor de commit', async t => {
        const events = transaction(t);
        const body = method === 'POST' ? { message: 'test\r\nprivé', admin_id: 99 } : undefined;
        assert.equal((await request(method, 'admin/' + path, body)).status, 200);
        assert.equal(events[0], 'begin');
        assert.equal(events[1], 'write');
        assert.deepEqual(events.slice(-3), [[2, action, resource, 4, related], 'commit', 'release']);
    });
}
test('Auditfout draait waarschuwing en statuswijziging samen terug', async t => {
    const events = transaction(t, true);
    const res = await request('POST', 'admin/reports/4/warn', { message: 'test' });
    assert.equal(res.status, 500);
    assert.doesNotMatch(await res.text(), /testdetails/);
    assert.deepEqual(events.slice(0, 3), ['begin', 'write', 'write']);
    assert.deepEqual(events.slice(-2), ['rollback', 'release']);
    assert.ok(!events.includes('commit'));
});
test('Geen auditinjectie via het pad, geen beheerroute voor het log', async t => {
    const events = transaction(t);
    assert.equal((await request('DELETE', 'admin/contact/4%0Aextra')).status, 400);
    assert.equal((await request('GET', 'admin/audit')).status, 404);
    assert.deepEqual(events, []);
});
