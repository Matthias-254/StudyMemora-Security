import mysql from 'mysql2/promise';
import { databaseConfig } from '../config/database.js';

// Alleen expliciete lokale test- en ontwikkelomgevingen mogen data vervangen.
export function assertLocalDevelopment() {
    if (!['development', 'test'].includes(process.env.NODE_ENV) ||
        !['localhost', '127.0.0.1', '::1'].includes(databaseConfig.host)) {
        throw new Error('Seed en reset vereisen NODE_ENV=development of test en een lokale database.');
    }
}

// De bestaande migratie en seed kiezen zelf de database met USE studymemora.
// Weiger een ander doel vóór een reset of andere schrijfactie.
export function connectForScripts() {
    const { database, ...connection } = databaseConfig;
    if (database !== 'studymemora') throw new Error('Ongeldige configuratie: DB_NAME');
    return mysql.createConnection({ ...connection, multipleStatements: true });
}
