import { rateLimit } from 'express-rate-limit';

// Eén teller per client-IP, uitsluitend voor POST /api/auth/login.
export const loginRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    ipv6Subnet: false, // Ook voor IPv6 geldt de limiet per afzonderlijk adres.
    skipSuccessfulRequests: true,
    // Alleen geweigerde inloggegevens en onvolledige pogingen tellen mee.
    requestWasSuccessful: (_req, res) => ![400, 401, 403].includes(res.statusCode),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    statusCode: 429,
    message: { error: 'Te veel mislukte inlogpogingen. Probeer het later opnieuw.' },
});
