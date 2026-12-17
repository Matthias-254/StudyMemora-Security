// backend/src/middleware/auth.js

import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config/jwt.js';

// Middleware om routes te beschermen die enkel toegankelijk zijn na login
export default function auth(req, res, next) {
    const authHeader = req.headers.authorization; 
    // JWT wordt normaal meegestuurd in de Authorization header (Bearer <token>)

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        // Als er geen geldige Authorization header is, weigeren we toegang
        return res.status(401).json({ error: 'Geen toegang. Log eerst in.' });
    }

    const token = authHeader.split(' ')[1]; 
    // Token uit header halen: "Bearer <token>" → enkel het token nemen

    try {
        const decoded = jwt.verify(
            token,
            JWT_SECRET
        ); 
        // Token decoderen en controleren met JWT_SECRET
        // Als token ongeldig/verlopen is, gaat hij naar catch

        req.user = {
            id: decoded.userId,
            email: decoded.email,
            role: decoded.role
        }; 
        // Na verificatie koppelen we user-informatie aan de request → handig in routes

        next(); 
        // Doorgaan naar volgende middleware/route-handler
    } catch (error) {
        // Token bestaat wel maar is ongeldig of verlopen
        return res.status(401).json({ error: 'Ongeldige of verlopen token.' });
    }
}

// Middleware voor optionele authenticatie (voor publieke routes)
export function optionalAuth(req, res, next) {
    const authHeader = req.headers.authorization;
    // Publieke routes mogen bekeken worden zonder login, maar als token aanwezig is gebruiken we hem

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        req.user = null; 
        // Geen token betekent gewoon niet ingelogd, maar toch verder laten gaan
        return next();
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(
            token,
            JWT_SECRET
        ); 
        // Als token geldig is, zetten we user-informatie op de request

        req.user = {
            id: decoded.userId,
            email: decoded.email,
            role: decoded.role
        };
    } catch (error) {
        // Ongeldige token wordt gewoon genegeerd → user blijft anoniem
        req.user = null;
    }
    next();
}

// Middleware voor admin-only routes
export function adminOnly(req, res, next) {
    // Controleren of ingelogde gebruiker admin-rol heeft
    if (req.user?.role !== 'admin') {
        return res.status(403).json({ error: 'Alleen admins hebben toegang.' });
        // Als geen admin → toegang geweigerd
    }
    next(); 
    // Admin mag verder
}
