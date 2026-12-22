import { existsSync } from 'node:fs';
import { gitCheck, probe } from '../test/fixtures/sec-02-probe.js';

// Toon alleen de bekende onveilige patronen uit de versie vóór SEC-02.
const revision = '5cb4c1e7d172900bf2834d3ccd0c63c9af0113a5';
const file = 'backend/src/config/db.js';
const original = gitCheck('show', revision + ':' + file).stdout.split(/\r?\n/);
console.log('Voor SEC-02 | ' + revision.slice(0, 12) + ' | ' + file);
for (const pattern of ["process.env.DB_USER || 'root'", "process.env.DB_PASS || ''"]) {
    const index = original.findIndex(line => line.includes(pattern));
    if (index < 0) throw new Error('Oorspronkelijke fallback niet gevonden.');
    console.log('Regel ' + (index + 1) + '  ' + pattern);
}

const checks = [];
function check(Controle, ok) {
    checks.push({ Controle, Resultaat: ok ? 'PASS' : 'FAIL' });
    if (!ok) process.exitCode = 1;
}

// De proef gebruikt uitsluitend fictieve instellingen en opent geen database of poort.
const valid = probe();
check('Geldige configuratie aanvaard', valid.settings?.passwordCorrect && !valid.leaked);
for (const [name, value, label] of [
    ['DB_USER', 'root', 'root'],
    ['DB_PASS', undefined, 'ontbreekt'],
    ['DB_PASS', '  ', 'leeg'],
    ['DB_NAME', undefined, 'ontbreekt'],
    ['DB_PORT', '65536', 'ongeldig'],
    ['JWT_SECRET', undefined, 'ontbreekt'],
]) {
    check(name + ' ' + label + ' -> geweigerd', probe({ [name]: value }).rejected(name));
}

for (const name of ['backend/.env', '.env.mariadb', 'backend/.env.example', '.env.mariadb.example']) {
    const ignored = gitCheck('check-ignore', '--no-index', '-q', '--', name).status === 0;
    if (name.endsWith('.example')) {
        const present = existsSync(new URL('../../' + name, import.meta.url));
        check(name + ' aanwezig en toegestaan', present && !ignored);
    } else {
        const untracked = !gitCheck('ls-files', '--', name).stdout;
        check(name + ' genegeerd en niet gevolgd', ignored && untracked);
    }
}
console.log('SEC-02 | Geïsoleerde configuratietests en Git-controles');
console.table(checks);
