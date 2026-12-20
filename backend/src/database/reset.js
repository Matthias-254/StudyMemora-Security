/**
 * Database Reset Script
 * Drops the database, runs migrations, and seeds data
 * 
 * Usage: node src/database/reset.js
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

async function resetDatabase() {
    let connection;

    try {
        console.log('🔄 Starting database reset...\n');
        
        // Connect to MariaDB
        console.log('Connecting to MariaDB...');
        connection = await mysql.createConnection(dbConfig);
        console.log('✓ Connected to MariaDB\n');

        // Drop database
        const dbName = process.env.DB_NAME || 'studymemora';
        console.log(`Dropping database "${dbName}"...`);
        await connection.query(`DROP DATABASE IF EXISTS ${dbName}`);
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

    } catch (error) {
        console.error('✗ Database reset failed:');
        process.exit(1);
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

resetDatabase();

