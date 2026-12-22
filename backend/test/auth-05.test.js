import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { startAuth05Server } from './fixtures/auth-05-server.js';

const legacyPassword = randomBytes(6).toString('hex');
const currentPassword = randomBytes(16).toString('hex');
let fixture, token;

async function request(path, data, jwt) {
    const headers = { 'Content-Type': 'application/json' };
    if (jwt) headers.Authorization = 'Bearer ' + jwt;
    const response = await fetch(fixture.base + path, {
        method: path === '/change-password' ? 'PUT' : 'POST',
        headers, body: JSON.stringify(data),
    });
    return { status: response.status, body: await response.json() };
}

function register(email, password) {
    return request('/auth/register', {
        firstName: 'Test', lastName: 'Student', username: 'test', email, password,
    });
}

function login(email, password) {
    return request('/auth/login', { email, password });
}

function change(jwt, currentPassword, newPassword, confirmPassword = newPassword) {
    return request('/change-password', { currentPassword, newPassword, confirmPassword }, jwt);
}

before(async () => {
    fixture = await startAuth05Server(legacyPassword);
    const registration = await register('change@example.test', currentPassword);
    assert.equal(registration.status, 201);
    token = registration.body.token;
    assert.ok(token);
});

after(() => fixture?.server.close());

const required = 'Vul een wachtwoord in als tekst.';
const tooShort = 'Het wachtwoord moet minstens 15 tekens bevatten.';
const tooLong = 'Het wachtwoord mag maximaal 72 UTF-8-bytes bevatten.';

for (const [label, password, message] of [
    ['ontbrekend wachtwoord', undefined, required],
    ['lege tekst', '', required],
    ['alleen spaties', ' '.repeat(15), required],
    ['null', null, required],
    ['getal', 123, required],
    ['boolean', true, required],
    ['array', ['a'.repeat(15)], required],
    ['object', { length: 15 }, required],
    ['14 tekens', 'a'.repeat(14), tooShort],
    ['14 emoji', '🌱'.repeat(14), tooShort],
    ['73 ASCII-bytes', 'a'.repeat(73), tooLong],
    ['74 UTF-8-bytes', 'é'.repeat(37), tooLong],
    ['emoji over de bytegrens', 'a'.repeat(69) + '🌱', tooLong],
    ['losse surrogaat', 'a'.repeat(15) + '\ud800', 'Het wachtwoord bevat ongeldige Unicode.'],
]) {
    test('Registratie en wijziging weigeren ' + label + ' vóór databasegebruik', async () => {
        const count = fixture.pool.queries;
        const registration = await register('invalid@example.test', password);
        assert.equal(registration.status, 400);
        assert.equal(registration.body.error, message);
        const confirmation = typeof password === 'string' && password ? password : currentPassword;
        const update = await change(token, currentPassword, password, confirmation);
        assert.equal(update.status, 400);
        assert.equal(update.body.message, message);
        assert.equal(fixture.pool.queries, count);
    });
}

for (const [label, password] of [
    ['precies 15 kleine letters', 'a'.repeat(15)],
    ['lange wachtwoordzin', 'een fictieve zin voor deze lokale test'],
    ['15 emoji', '🌱'.repeat(15)],
    ['precies 72 ASCII-bytes', 'a'.repeat(72)],
    ['precies 72 UTF-8-bytes', '🌱'.repeat(18)],
    ['accenten en speciale tekens', 'één test met @ # ! en €'],
]) {
    test('Registratie en login accepteren ' + label, async () => {
        const email = randomBytes(8).toString('hex') + '@example.test';
        const registration = await register(email, password);
        assert.equal(registration.status, 201);
        assert.ok(registration.body.token);
        assert.equal((await login(email, password)).status, 200);
    });
}

test('Spaties aan het begin en einde tellen mee en blijven behouden', async () => {
    const password = ' ' + 'a'.repeat(13) + ' ';
    const email = 'spaces@example.test';
    assert.equal((await register(email, password)).status, 201);
    assert.equal((await login(email, password.trim())).status, 401);
    assert.equal((await login(email, password)).status, 200);
});

test('Wijziging vereist nog steeds een JWT', async () => {
    assert.equal((await change(null, currentPassword, currentPassword)).status, 401);
});

test('Wijziging weigert ongeldige veldtypes en een afwijkende bevestiging', async () => {
    const next = 'b'.repeat(15);
    assert.equal((await change(token, {}, next)).status, 400);
    assert.equal((await change(token, currentPassword, next, [next])).status, 400);
    const mismatch = await change(token, currentPassword, next, currentPassword);
    assert.equal(mismatch.status, 400);
    assert.equal(mismatch.body.message, 'Nieuwe wachtwoorden komen niet overeen');
});

test('Een fout huidig wachtwoord geeft 401 en verandert de hash niet', async () => {
    const update = await change(token, 'fout', 'b'.repeat(15));
    assert.equal(update.status, 401);
    assert.equal((await login('change@example.test', currentPassword)).status, 200);
});

test('Een bestaand kort wachtwoord blijft geldig voor login en wijziging', async () => {
    const email = 'legacy@example.test';
    const original = await login(email, legacyPassword);
    assert.equal(original.status, 200);
    assert.ok(original.body.token);
    const next = '🌱'.repeat(15);
    const update = await change(original.body.token, legacyPassword, next);
    assert.equal(update.status, 200);
    assert.equal(update.body.message, 'Wachtwoord succesvol gewijzigd');
    assert.equal((await login(email, legacyPassword)).status, 401);
    assert.equal((await login(email, next)).status, 200);
});
