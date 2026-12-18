import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

// Laad backend/.env vóór de JWT-controle, ongeacht de werkmap.
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

export const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET?.trim()) {
    throw new Error('JWT_SECRET ontbreekt of is leeg. De backend kan niet starten.');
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
