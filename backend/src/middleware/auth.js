// backend/src/middleware/auth.js

import jwt from 'jsonwebtoken';
import { JWT_SECRET, MAX_JWT_SECONDS } from '../config/jwt.js';

// Gebruik overal dezelfde identiteit. Oudere tokens kunnen 'id' in plaats van 'userId' bevatten.
function normalizeUser(claims) {
    if (!claims || typeof claims !== 'object' || Array.isArray(claims)) return null;

    const { userId, id = userId, email, role } = claims;
    if (userId !== undefined && userId !== id) return null;
    if (!Number.isSafeInteger(id) || id <= 0) return null;
    if (typeof email !== 'string' || email.length > 255) return null;
    const address = email.trim();
    if (!/^[^\s@]+@[^\s@]+$/.test(address)) return null;
    if (role !== 'student' && role !== 'admin') return null;

    return { id, email: address, role };
}

// Controleer de handtekening en vervaltijd voordat we claims gebruiken.
function verifyUser(token) {
    let claims;
    try {
        claims = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    } catch {
        return null;
    }

    // jsonwebtoken controleert exp alleen als die claim aanwezig is.
    const { iat, exp } = claims;
    if (!Number.isSafeInteger(iat) || !Number.isSafeInteger(exp)) return null;
    if (iat <= 0 || iat > Math.floor(Date.now() / 1000)) return null;
    if (exp <= iat || exp - iat > MAX_JWT_SECONDS) return null;

    return normalizeUser(claims);
}

// Beide groepen beveiligde routes behouden hun bestaande foutmeldingen en statuscodes.
function createAuthentication({ optional = false, legacy = false } = {}) {
    return function authenticate(req, res, next) {
        const header = req.headers.authorization;
        const match = /^Bearer +(\S+)$/i.exec(header ?? '');
        req.user = match ? verifyUser(match[1]) : null;

        // Publieke routes blijven toegankelijk. Zonder geldig token is de gebruiker anoniem.
        if (req.user || optional) return next();

        if (legacy) {
            if (!header) return res.status(401).json({ error: 'No token' });
            return res.status(403).json({ error: 'Invalid token' });
        }
        if (!/^Bearer /i.test(header ?? '')) {
            return res.status(401).json({ error: 'Geen toegang. Log eerst in.' });
        }
        return res.status(401).json({ error: 'Ongeldige of verlopen token.' });
    };
}

const auth = createAuthentication();
export default auth;
export const authenticateJWT = createAuthentication({ legacy: true });
export const optionalAuth = createAuthentication({ optional: true });

// Admin-only routes vereisen een volledige gebruikersidentiteit met de adminrol.
function createAdminGuard(message) {
    return function checkAdmin(req, res, next) {
        if (normalizeUser(req.user)?.role !== 'admin') {
            return res.status(403).json({ error: message });
        }
        return next();
    };
}

export const requireAdmin = createAdminGuard('Admins only');
export const adminOnly = createAdminGuard('Alleen admins hebben toegang.');
