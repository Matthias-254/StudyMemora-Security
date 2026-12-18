import mysql from 'mysql2/promise';
import { databaseConfig } from '../config/database.js';

// De bestaande migratie en seed kiezen zelf de database met USE studymemora.
// Weiger een ander doel vóór een reset of andere schrijfactie.
export function connectForScripts() {
    const { database, ...connection } = databaseConfig;
    if (database !== 'studymemora') throw new Error('Ongeldige configuratie: DB_NAME');
    return mysql.createConnection({ ...connection, multipleStatements: true });
}
