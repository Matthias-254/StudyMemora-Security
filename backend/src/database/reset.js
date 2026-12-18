/**
 * Database Reset Script
 * Drops the database, runs migrations, and seeds data
 * 
 * Usage: node src/database/reset.js
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectForScripts } from './connection.js';
import { databaseConfig } from '../config/database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function resetDatabase() {
    let connection;

    try {
        console.log('🔄 Starting database reset...\n');
        
        // Connect to MariaDB
        console.log('Connecting to MariaDB...');
        connection = await connectForScripts();
        console.log('✓ Connected to MariaDB\n');

        // Drop database
        await connection.query('DROP DATABASE IF EXISTS ??', [databaseConfig.database]);
        console.log('✓ Database dropped\n');

        // Run migrations
        const migrationsDir = path.join(__dirname, 'migrations');
        const migrationFiles = fs.readdirSync(migrationsDir)
            .filter(f => f.endsWith('.sql'))
            .sort();

        console.log('Running migrations...');
        for (const file of migrationFiles) {
            const filePath = path.join(migrationsDir, file);
            const sql = fs.readFileSync(filePath, 'utf8');
            console.log(`  → ${file}`);
            await connection.query(sql);
        }
        console.log('✓ Migrations completed\n');

        // Run seeds
        const seedsDir = path.join(__dirname, 'seeds');
        const seedFiles = fs.readdirSync(seedsDir)
            .filter(f => f.endsWith('.sql'))
            .sort();

        console.log('Running seeds...');
        for (const file of seedFiles) {
            const filePath = path.join(seedsDir, file);
            const sql = fs.readFileSync(filePath, 'utf8');
            console.log(`  → ${file}`);
            await connection.query(sql);
        }
        console.log('✓ Seeds completed\n');

        console.log('═'.repeat(50));
        console.log('✅ Database reset complete!');
        console.log('═'.repeat(50));
        console.log('\n📧 Test accounts:');
        console.log('   admin@studymemora.be (Admin)');
        console.log('   jan@ehb.be (Student - EHB)');
        console.log('   lisa@kuleuven.be (Student - KU Leuven)');
        console.log('   mohammed@ugent.be (Student - UGent)');
        console.log('   sophie@vub.be (Student - VUB)');
        console.log('   thomas@uantwerpen.be (Student - UAntwerpen)');

    } catch {
        console.error('Databasereset mislukt. Controleer DB_HOST, DB_PORT, DB_USER, DB_PASS en DB_NAME.');
        process.exit(1);
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

resetDatabase();

