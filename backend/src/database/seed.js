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
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (!process.env.DB_USER?.trim() || !process.env.DB_PASS?.trim()) {
  throw new Error("DB_USER and DB_PASS are required.");
}

const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    multipleStatements: true
};

async function seedDatabase() {
    let connection;

    try {
        console.log('Connecting to MariaDB...');
        connection = await mysql.createConnection(dbConfig);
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

    } catch (error) {
        console.error('✗ Database seeding failed:');
        process.exit(1);
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

seedDatabase();

