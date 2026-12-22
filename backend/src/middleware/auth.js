// backend/src/middleware/auth.js

import jwt from 'jsonwebtoken';
import { JWT_SECRET, MAX_JWT_SECONDS } from '../config/jwt.js';
import db from '../config/db.js';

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
async function verifyUser(token) {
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

    const identity = normalizeUser(claims);
    const version = claims.sessionVersion;
    if (!identity || !Number.isSafeInteger(version) || version < 1) return null;

    // Controleer pas na de JWT-validatie de actuele sessie, rol en contactgegevens.
    const [[account]] = await db.execute(
        'SELECT id, email, role, is_blocked, session_version FROM users WHERE id = ?',
        [identity.id]
    );
    if (!account || account.is_blocked !== 0 || account.session_version !== version) return null;
    const user = normalizeUser(account);
    if (!user || user.id !== identity.id) return null;
    return { user, version };
}

// Eén Bearer-challenge voor alle routes waarvoor een geldige identiteit nodig is.
export function rejectBearer(req, res, body) {
    const invalid = /^Bearer +\S/i.test(req.headers.authorization ?? '');
    const challenge = 'Bearer realm="StudyMemora"' + (invalid ? ', error="invalid_token"' : '');
    res.set('WWW-Authenticate', challenge);
    return res.status(401).json(body);
}

// Alleen de bestaande foutteksten verschillen per groep routes.
function createAuthentication({ optional = false, missing, invalid } = {}) {
    return async function authenticate(req, res, next) {
        const header = req.headers.authorization;
        const match = /^Bearer +(\S+)$/i.exec(header ?? '');
        const session = match ? await verifyUser(match[1]) : null;
        req.user = session?.user ?? null;
        req.sessionVersion = session?.version;

        // Publieke routes blijven toegankelijk. Zonder geldig token is de gebruiker anoniem.
        if (req.user || optional) return next();

        return rejectBearer(req, res, { error: header ? invalid : missing });
    };
}

const auth = createAuthentication({
    missing: 'Geen toegang. Log eerst in.',
    invalid: 'Ongeldige of verlopen token.',
});
export default auth;
export const authenticateJWT = createAuthentication({ missing: 'No token', invalid: 'Invalid token' });
export const optionalAuth = createAuthentication({ optional: true });

// Admin-only routes vereisen een volledige gebruikersidentiteit met de adminrol.
function createAdminGuard(message) {
    return function checkAdmin(req, res, next) {
        const user = normalizeUser(req.user);
        if (!user) return rejectBearer(req, res, { error: 'Geen toegang. Log eerst in.' });
        if (user.role !== 'admin') {
            return res.status(403).json({ error: message });
        }
        return next();
    };
}

export const requireAdmin = createAdminGuard('Admins only');
export const adminOnly = createAdminGuard('Alleen admins hebben toegang.');
