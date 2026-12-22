import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import dotenv from 'dotenv';

dotenv.config = () => ({});
const { productionOrigin, redirectOnly, startProduction } = await import('../src/config/transport.js');
const origin = 'https://localhost:8443';

test('Productie accepteert alleen de exacte HTTPS-origin op de TLS-poort', () => {
    assert.equal(productionOrigin(origin, 8443), origin);
    assert.equal(productionOrigin('https://localhost', 443), 'https://localhost');
    for (const value of [undefined, 'http://localhost:8443', origin + '/pad', origin + '?x', 'https://localhost']) {
        assert.throws(() => productionOrigin(value, 8443));
    }
});

test('Ontbrekende TLS-configuratie en poortconflict starten geen HTTP-app', () => {
    process.env.PUBLIC_ORIGIN = origin;
    process.env.TLS_BIND_ADDRESS = '127.0.0.1';
    process.env.HTTP_PORT = '8443';
    delete process.env.TLS_KEY_FILE;
    delete process.env.TLS_CERT_FILE;
    assert.throws(() => startProduction(() => {}, 8443), /poortconflict/);
    process.env.HTTP_PORT = '8080';
    assert.throws(() => startProduction(() => {}, 8443), /TLS-configuratie/);
});

test('De HTTP-listener negeert proxyheaders en stuurt uitsluitend veilige navigatie door', async t => {
    const server = redirectOnly(origin).listen(0, '127.0.0.1');
    t.after(() => server.close());
    await once(server, 'listening');
    const base = 'http://127.0.0.1:' + server.address().port;
    const headers = { 'X-Forwarded-Proto': 'https', 'X-Forwarded-Host': 'other.invalid' };
    const res = await fetch(base + '/login?test=1', { redirect: 'manual', headers });
    assert.equal(res.status, 308);
    assert.equal(res.headers.get('location'), origin + '/login');
    for (const [path, method, extra] of [
        ['/api/users/me', 'GET'], ['/api/auth/login', 'POST'], ['/login', 'POST'],
        ['//other.invalid', 'GET'], ['/login', 'GET', { Authorization: 'test' }],
    ]) {
        const denied = await fetch(base + path, { method, headers: { ...headers, ...extra }, redirect: 'manual' });
        assert.equal(denied.status, 403);
        assert.equal(denied.headers.get('location'), null);
    }
});
