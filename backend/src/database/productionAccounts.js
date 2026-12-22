import { readFileSync } from 'node:fs';

// Gebruik de bestaande seed als uitsluitingslijst. Kopieer geen testgegevens naar logs.
let fixtures;
function developmentAccounts() {
    if (fixtures) return fixtures;
    const sql = readFileSync(new URL('./seeds/001_dummy_data.sql', import.meta.url), 'utf8');
    const users = sql.split('INSERT INTO users (name, email, password_hash, role, school_id, study_program) VALUES')[1]?.split('ON DUPLICATE KEY')[0];
    const records = users?.split('\n').filter(line => line.trimStart().startsWith('('));
    const pairs = records?.map(row => row.match(/^\s*\('[^']*',\s*'([^']+@[^']+)',\s*'([^']+)'/));
    // Pas de controle bewust aan bij een nieuwe versie van het seedbestand.
    if (pairs?.length !== 7 || pairs.some(pair => !pair)) {
        throw new Error('Controle op ontwikkelaccounts niet mogelijk.');
    }

    fixtures = {
        emails: pairs.map(pair => pair[1].toLowerCase()),
        hashes: pairs.map(pair => pair[2]),
    };
    return fixtures;
}

// Reserveer de adressen ook bij registratie en profielwijziging. Anders kan een
// gebruiker de volgende productiestart blokkeren met een openbaar demoadres.
export function isDevelopmentAccount(email, hash) {
    if (process.env.NODE_ENV !== 'production') return false;
    const { emails, hashes } = developmentAccounts();
    return typeof email !== 'string' || emails.includes(email.trim().toLowerCase()) || hashes.includes(hash);
}

export async function assertProductionAccounts(db) {
    const { emails, hashes } = developmentAccounts();
    const markers = emails.map(() => '?').join(',');
    const [rows] = await db.execute(
        `SELECT 1 FROM users WHERE BINARY LOWER(TRIM(email)) IN (${markers}) OR BINARY password_hash IN (${markers}) LIMIT 1`,
        [...emails, ...hashes]
    );
    if (rows.length) throw new Error('Ontwikkelaccounts gevonden.');
}
