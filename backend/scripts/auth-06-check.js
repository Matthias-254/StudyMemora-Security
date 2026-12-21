import { randomBytes } from 'node:crypto';
import { mock } from 'node:test';
import jwt from 'jsonwebtoken';
import { startAuth04Server } from '../test/fixtures/auth-04-server.js';

// Alleen voor lokale bewijsvoering. De echte Express-app gebruikt een tijdelijke database.
const rows = [];
const password = randomBytes(24).toString('hex');
let fixture;

async function check(Test, Verwacht, path, token, body) {
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body) headers['Content-Type'] = 'application/json';
    const response = await fetch(fixture.base + '/api/' + path, {
        method: body ? 'POST' : 'GET', headers, body: JSON.stringify(body), redirect: 'manual',
    });
    const Werkelijk = response.status;
    rows.push({ Test, Verwacht, Werkelijk, Resultaat: Werkelijk === Verwacht ? 'PASS' : 'FAIL' });
    return response.json();
}

try {
    // Laat de opstartmeldingen van de routers weg uit het overzicht.
    const log = mock.method(console, 'log', () => {});
    try {
        fixture = await startAuth04Server({ password, port: 3106 });
    } finally {
        log.mock.restore();
    }

    const email = 'student@example.test';
    const student = await check('Login student', 200, 'auth/login', null, { email, password });
    const admin = await check('Login admin', 200, 'auth/login', null, { email: 'admin@example.test', password });
    const expired = jwt.sign({ sessionVersion: 1, userId: 1, role: 'student', email }, process.env.JWT_SECRET, { expiresIn: -1 });
    await check('Profiel zonder JWT', 401, 'users/me');
    await check('Profiel met ongeldige JWT', 401, 'users/me', 'ongeldig');
    await check('Profiel met verlopen JWT', 401, 'users/me', expired);
    await check('Eigen profiel als student', 200, 'users/me', student.token);
    await check('Dashboard als student', 403, 'admin/dashboard', student.token);
    await check('Dashboard als admin', 200, 'admin/dashboard', admin.token);
    await check('Publieke set zonder JWT', 200, 'flashcard-sets/2');
    await check('Privéset zonder JWT', 401, 'flashcard-sets/1');
    await check('Privéset van een ander', 403, 'flashcard-sets/1', admin.token);
    await check('Eigen privéset', 200, 'flashcard-sets/1', student.token);
    console.table(rows);
    if (rows.some(row => row.Resultaat === 'FAIL')) process.exitCode = 1;
} catch (error) {
    console.error(error.code === 'EADDRINUSE' ? 'Poort 3106 is al bezet.' : 'De lokale HTTP-controle is mislukt.');
    process.exitCode = 1;
} finally {
    fixture?.server.close();
}
