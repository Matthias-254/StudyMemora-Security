/**
 * Database Seed Script
 * Run this to populate the database with dummy data
 *
 * Usage:
 *   npm run db:seed
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectForScripts } from './connection.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function seedDatabase() {
    let connection;

    try {
        console.log('Connecting to MariaDB...');
        connection = await connectForScripts();
        console.log('✓ Connected to MariaDB\n');

        // Run seed files
        const seedsDir = path.join(__dirname, 'seeds');
        const seedFiles = fs.readdirSync(seedsDir)
            .filter(f => f.endsWith('.sql'))
            .sort();

        console.log('Seeding database...');
        for (const file of seedFiles) {
            const filePath = path.join(seedsDir, file);
            const sql = fs.readFileSync(filePath, 'utf8');
            console.log(`Running seed: ${file}`);
            await connection.query(sql);
            console.log(`✓ Seed completed: ${file}`);
        }

        console.log('\n✅ Database seeding complete!');
        console.log('   Test accounts:');
        console.log('   - admin@studymemora.be (Admin)');
        console.log('   - student@studymemora.be (Student)');

    } catch {
        console.error('Testgegevens laden mislukt. Controleer DB_HOST, DB_PORT, DB_USER, DB_PASS en DB_NAME.');
        process.exit(1);
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

seedDatabase();

