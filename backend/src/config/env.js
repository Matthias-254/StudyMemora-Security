import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

// Laad uitsluitend backend/.env, ook bij het starten vanuit de hoofdmap.
// Bestaande procesvariabelen hebben voorrang.
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

export function readPort(name, defaultPort) {
    const value = process.env[name];
    if (value === undefined) return defaultPort;
    if (!/^[1-9]\d{0,4}$/.test(value) || Number(value) > 65535) {
        throw new Error(`Ongeldige configuratie: ${name}`);
    }
    return Number(value);
}
