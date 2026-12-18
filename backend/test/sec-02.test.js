import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import dotenv from 'dotenv';
import { gitCheck, probe } from './fixtures/sec-02-probe.js';

function expectRejection(name, value, target) {
    const result = probe({ [name]: value }, target);
    assert.equal(result.status, 1, name);
    assert.equal(result.leaked, false, name);
    assert.ok(result.rejected(name), name);
}

test('Geldige configuratie bereikt de backend en behoudt het wachtwoord exact', () => {
    const result = probe({ DB_PASS: ' ' + randomBytes(24).toString('hex') + ' ', DB_PORT: '3307', PORT: '3102' });
    assert.equal(result.status, 0);
    assert.equal(result.leaked, false);
    assert.deepEqual(result.settings, {
        pool: true, connection: false, port: 3102, dbPort: 3307, loopback: false,
        hostCorrect: true, userCorrect: true, passwordCorrect: true, databaseCorrect: true,
        multipleStatements: false,
    });
});

test('Alleen ontbrekende host en poorten krijgen veilige standaardwaarden', () => {
    const { settings } = probe({ DB_HOST: undefined, DB_PORT: undefined });
    assert.ok(settings?.loopback);
    assert.equal(settings.dbPort, 3306);
    assert.equal(settings.port, 3000);
});

for (const name of ['DB_USER', 'DB_PASS', 'DB_NAME']) {
    test(name + ' ontbreekt en wordt zonder fallback geweigerd', () => expectRejection(name, undefined));
    test(name + ' mag niet leeg zijn of alleen witruimte bevatten', () => {
        for (const value of ['', '  \t ']) expectRejection(name, value);
    });
}

test('Een rootaccount of ongeldige databasenaam wordt geweigerd', () => {
    expectRejection('DB_USER', 'root');
    expectRejection('DB_NAME', 'ongeldige naam');
    expectRejection('DB_NAME', 'd'.repeat(65));
});

test('Een expliciet lege of ongeldige DB_HOST wordt geweigerd', () => {
    for (const value of ['', '   ', 'db host', '999.999.999.999']) expectRejection('DB_HOST', value);
});

test('DB_PORT weigert lege, negatieve, niet-numerieke en te grote waarden', () => {
    for (const value of ['', '0', '-1', '3306.5', '3306abc', '65536']) expectRejection('DB_PORT', value);
});

test('De grenspoorten 1 en 65535 zijn geldig', () => {
    for (const port of ['1', '65535']) {
        const { settings } = probe({ DB_PORT: port, DB_HOST: '::1' });
        assert.ok(settings?.hostCorrect);
        assert.equal(settings.dbPort, Number(port));
    }
});

test('Een ongeldige HTTP-poort start geen server', () => expectRejection('PORT', '70000'));

test('Een te korte HS256-sleutel wordt geweigerd zonder deze te tonen', () => {
    expectRejection('JWT_SECRET', randomBytes(15).toString('hex'));
});

test('Opstartfouten tonen geen wachtwoord, sleutel of ongeldige configuratiewaarde', () => {
    expectRejection('DB_HOST', 'https://' + randomBytes(16).toString('hex'));
    expectRejection('DB_PASS', randomBytes(16).toString('hex') + '\n');
});

test('Databasescripts delen de configuratie zonder een JWT te vereisen', () => {
    const result = probe({ JWT_SECRET: undefined }, 'scripts');
    assert.equal(result.status, 0);
    assert.equal(result.leaked, false);
    assert.ok(result.settings.connection && result.settings.multipleStatements);
    assert.ok(result.settings.userCorrect && result.settings.passwordCorrect && result.settings.hostCorrect);
    assert.ok(result.settings.databaseCorrect);
});

test('Databasescripts weigeren een ontbrekend wachtwoord en een afwijkend SQL-doel', () => {
    expectRejection('DB_PASS', undefined, 'scripts');
    expectRejection('DB_NAME', 'andere_database', 'scripts');
});

test('Git negeert echte omgevingsbestanden en volgt ze niet', () => {
    for (const file of ['backend/.env', '.env.mariadb', '.env', 'frontend/.env.local', 'backend/.env.production']) {
        assert.equal(gitCheck('check-ignore', '--no-index', '-q', '--', file).status, 0, file);
        assert.equal(gitCheck('ls-files', '--', file).stdout, '', file);
    }
});

test('De twee toegelaten voorbeeldbestanden bevatten alleen lege instellingen', () => {
    const examples = {
        'backend/.env.example': ['DB_NAME', 'DB_PASS', 'DB_USER', 'JWT_SECRET'],
        '.env.mariadb.example': ['MARIADB_DATABASE', 'MARIADB_PASSWORD', 'MARIADB_ROOT_PASSWORD', 'MARIADB_USER'],
    };
    for (const [file, expected] of Object.entries(examples)) {
        assert.equal(gitCheck('check-ignore', '--no-index', '-q', '--', file).status, 1, file);
        const values = dotenv.parse(readFileSync(new URL('../../' + file, import.meta.url)));
        assert.deepEqual(Object.keys(values).sort(), expected);
        assert.ok(Object.values(values).every(value => value === ''), file);
    }
});
