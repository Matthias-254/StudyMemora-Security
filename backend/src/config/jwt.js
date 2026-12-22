// Laad backend/.env vóór de JWT-controle, ongeacht de werkmap.
import './env.js';

export const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET?.trim()) {
    throw new Error('JWT_SECRET ontbreekt of is leeg. De backend kan niet starten.');
}

// HS256 vereist minstens 256 bits sleutelmateriaal. Lengte bewijst geen willekeur.
if (Buffer.byteLength(JWT_SECRET, 'utf8') < 32) {
    throw new Error('Ongeldige configuratie: JWT_SECRET');
}

export const MAX_JWT_SECONDS = 3600;

function parseExpiration(value) {
    // Alleen een ontbrekende instelling krijgt de standaardduur van één uur.
    if (value === undefined) return MAX_JWT_SECONDS;

    const match = /^([1-9]\d*)([smh])$/.exec(value);
    if (match) {
        const secondsPerUnit = { s: 1, m: 60, h: 3600 };
        const seconds = Number(match[1]) * secondsPerUnit[match[2]];
        if (seconds <= MAX_JWT_SECONDS) return seconds;
    }

    throw new Error('Ongeldige JWT_EXPIRES_IN. Gebruik een positief geheel aantal seconden (s), minuten (m) of uren (h), maximaal 1 uur.');
}

// jsonwebtoken interpreteert een getal als seconden.
export const JWT_EXPIRES_IN_SECONDS = parseExpiration(process.env.JWT_EXPIRES_IN);
