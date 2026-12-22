import { isIP } from 'node:net';
import { readPort } from './env.js';

// Controleer de invoer vóór het aanmaken van een pool of een losse verbinding.
// Vermeld alleen de variabelenaam. Bewaar spaties in een geldig wachtwoord.
function required(name) {
    const value = process.env[name];
    if (!value?.trim() || /[\0\r\n]/.test(value)) {
        throw new Error(`Ontbrekende of ongeldige configuratie: ${name}`);
    }
    return value;
}

const user = required('DB_USER');
if (user !== user.trim() || user.toLowerCase() === 'root') {
    throw new Error('Ongeldige configuratie: DB_USER');
}
const database = required('DB_NAME');
if (!/^[a-zA-Z0-9_-]{1,64}$/.test(database)) {
    throw new Error('Ongeldige configuratie: DB_NAME');
}

const host = process.env.DB_HOST ?? '127.0.0.1';
const label = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;
if (!isIP(host) && (host.length > 253 || /^[\d.]+$/.test(host) ||
    !host.split('.').every(part => label.test(part)))) {
    throw new Error('Ongeldige configuratie: DB_HOST');
}

export const databaseConfig = Object.freeze({
    host,
    port: readPort('DB_PORT', 3306),
    user,
    password: required('DB_PASS'),
    database,
});
