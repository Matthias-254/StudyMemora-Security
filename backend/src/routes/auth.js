import express from 'express';          // Express = webserver + router voor HTTP endpoints
import bcrypt from 'bcrypt';            // Bcrypt = veilig wachtwoorden hashen voor opslag
import jwt from 'jsonwebtoken';         // JWT = token genereren om sessies te beheren zonder cookies
import { JWT_SECRET, JWT_EXPIRES_IN_SECONDS } from '../config/jwt.js';
import db from '../config/db.js';       // Database connectie (MariaDB via pool)
import { loginRateLimit } from '../middleware/loginRateLimit.js';

const router = express.Router();        // Router object om API endpoints te groeperen

// ===========================================
// Middleware — JWT verificatie + rolcheck
// ===========================================

export const authenticateJWT = (req, res, next) => {
    const authHeader = req.headers.authorization;
    // JWT wordt normaal meegestuurd in "Authorization: Bearer <token>"

    if (!authHeader) return res.status(401).json({ error: "No token" });
    // Geen token betekent niet ingelogd → 401

    const token = authHeader.split(" ")[1];
    // "Bearer token" → we nemen enkel de tweede waarde

    jwt.verify(token, JWT_SECRET, (err, decoded) => {
        // Controleert geldigheid + decodeert payload

        if (err) return res.status(403).json({ error: "Invalid token" });
        // Token bestaat maar is ongeldig of verlopen → 403

        // Normalisatie zodat backend altijd werkt met `id` ongeacht naam in payload
        req.user = {
            id: decoded.userId || decoded.id,
            email: decoded.email,
            role: decoded.role
        };

        next(); // Toegang tot volgende handler
    });
};

export const requireAdmin = (req, res, next) => {
    // Controleert of ingelogde gebruiker adminrechten heeft
    if (req.user.role !== "admin") {
        return res.status(403).json({ error: "Admins only" });
    }
    next(); // Admin krijgt toegang
};

// ===========================================
// POST /api/auth/register   (registreren)
// ===========================================
router.post('/register', async (req, res) => {
    try {
        // Data vanuit registratieformulier
        const { firstName, lastName, email, username, school, opleiding, password } = req.body;

        // Validatie — verplichte velden
        if (!firstName || !lastName || !email || !username || !password) {
            return res.status(400).json({ error: 'Vul alle verplichte velden in.' });
        }

        // Check of email al bestaat
        const [existingUsers] = await db.query(
            'SELECT id FROM users WHERE email = ?',
            [email]
        );

        if (existingUsers.length > 0) {
            return res.status(409).json({ error: 'Dit e-mailadres is al in gebruik.' });
            // 409 = conflict → account bestaat al
        }

        // Wachtwoord veilig hashen met bcrypt
        const saltRounds = 10;
        const passwordHash = await bcrypt.hash(password, saltRounds);
        // Hierdoor sla je nooit plaintext wachtwoorden op

        // School optional: checken of die al bestaat, anders aanmaken
        let schoolId = null;
        if (school && school.trim()) {
            const [existingSchools] = await db.query(
                'SELECT id FROM schools WHERE name = ?',
                [school.trim()]
            );

            if (existingSchools.length > 0) {
                schoolId = existingSchools[0].id;           // Bestaat al
            } else {
                const [result] = await db.query(
                    'INSERT INTO schools (name) VALUES (?)',
                    [school.trim()]
                );
                schoolId = result.insertId;                 // Nieuw aangemaakt
            }
        }

        // Volledige naam samenstellen
        const fullName = `${firstName.trim()} ${lastName.trim()}`;

        // Nieuwe gebruiker opslaan
        const [result] = await db.query(
            `INSERT INTO users (name, email, password_hash, role, school_id, study_program) 
             VALUES (?, ?, ?, 'student', ?, ?)`,
            [fullName, email.trim(), passwordHash, schoolId, opleiding?.trim() || null]
        );

        // Token genereren zodat gebruiker automatisch ingelogd is na registratie
        const token = jwt.sign(
            { userId: result.insertId, email: email.trim(), role: 'student' },
            JWT_SECRET,
            { expiresIn: JWT_EXPIRES_IN_SECONDS } // Centraal ingestelde geldigheidsduur
        );

        // Response richting frontend
        res.status(201).json({
            message: 'Account succesvol aangemaakt!',
            token,
            user: {
                id: result.insertId,
                name: fullName,
                email: email.trim(),
                role: 'student'
            }
        });

    } catch (error) {
        console.error('Register error:', error);
        res.status(500).json({ error: 'Er is iets misgegaan. Probeer opnieuw.' });
        // Server/database fout → 500
    }
});

// ===========================================
// POST /api/auth/login   (inloggen)
// ===========================================
router.post('/login', loginRateLimit, async (req, res) => {
    try {
        const { email, password } = req.body;

        // Basic validatie
        if (!email || !password) {
            return res.status(400).json({ error: 'Vul e-mail en wachtwoord in.' });
        }

        // Gebruiker ophalen
        const [users] = await db.query(
            'SELECT id, name, email, password_hash, role, is_blocked FROM users WHERE email = ?',
            [email.trim()]
        );

        // Als email niet bestaat → zelfde foutmelding voor security
        if (users.length === 0) {
            return res.status(401).json({ error: 'Ongeldige inloggegevens.' });
        }

        const user = users[0];

        // Check op geblokkeerd account
        if (user.is_blocked) {
            return res.status(403).json({ error: 'Dit account is geblokkeerd.' });
        }

        // Wachtwoord vergelijken met hashed password
        const isValidPassword = await bcrypt.compare(password, user.password_hash);
        if (!isValidPassword) {
            return res.status(401).json({ error: 'Ongeldige inloggegevens.' });
        }

        // Opslaan timestamp laatste login → handig voor admin monitoring
        await db.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);

        // Token maken zodat frontend authenticated requests kan doen
        const token = jwt.sign(
            {
                userId: user.id,
                email: user.email,
                role: user.role,
            },
            JWT_SECRET,
            { expiresIn: JWT_EXPIRES_IN_SECONDS }
        );

        // Response voor frontend
        return res.json({
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Er is iets misgegaan. Probeer opnieuw.' });
    }
});

export default router; // Exporteert router zodat server.js dit kan inladen
