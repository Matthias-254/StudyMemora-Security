/**
 * Database Initialization Script
 * Run this to create database tables
 */

import fs from "fs";
import path from "path";
import mysql from "mysql2/promise";
import dotenv from "dotenv";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (!process.env.DB_USER?.trim() || !process.env.DB_PASS?.trim()) {
  throw new Error("DB_USER and DB_PASS are required.");
}

const dbConfig = {
  host: process.env.DB_HOST || "127.0.0.1",
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  multipleStatements: true,
};


async function runMigration(connection, filePath) {
  const sql = fs.readFileSync(filePath, "utf8");
  console.log(`Running migration: ${path.basename(filePath)}`);
  await connection.query(sql);
  console.log(`✓ Migration completed: ${path.basename(filePath)}`);
}


async function initDatabase() {
  let connection;

  try {
    console.log("Connecting to MariaDB...");
    connection = await mysql.createConnection(dbConfig);
    console.log("✓ Connected to MariaDB\n");

    const migrationsDir = path.join(__dirname, "migrations");

    const migrationFiles = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith(".sql"))
      .sort();

    console.log("Running migrations...");
    for (const file of migrationFiles) {
      await runMigration(connection, path.join(migrationsDir, file));
    }

    console.log("\n✓ Database initialization complete!");
    console.log(`Database: ${process.env.DB_NAME || "studymemora"}`);
  } catch (error) {
    console.error("✗ Database initialization failed:");
    process.exit(1);
  } finally {
    if (connection) await connection.end();
  }
}

initDatabase();
