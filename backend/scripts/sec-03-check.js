import { cases } from '../test/fixtures/sec-03-cases.js';

// Geef uitsluitend de naam en uitslag weer, nooit een diff of scanneruitvoer.
const rows = cases.map(([Controle, check]) => {
    let ok = false;
    try {
        ok = check();
    } catch {
        // Ook een mislukte testopstelling levert een zichtbare FAIL op.
    }
    return { Controle, Resultaat: ok ? 'PASS' : 'FAIL' };
});
console.table(rows);
if (rows.some(row => row.Resultaat === 'FAIL')) process.exitCode = 1;
