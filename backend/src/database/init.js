/**
 * Database Initialization Script
 * Run this to create database tables
 */

import fs from "fs";
import path from "path";
import { connectForScripts } from "./connection.js";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
    connection = await connectForScripts();
    console.log("✓ Connected to MariaDB\n");

    const migrationsDir = path.join(__dirname, "migrations");

    // Bestaande installaties mogen het oorspronkelijke schema niet opnieuw uitvoeren.
    const options = new Map([
      ["--sessions-only", "002_session_version.sql"],
      ["--visibility-only", "003_private_visibility.sql"],
      ["--audit-only", "004_admin_audit.sql"],
    ]);
    const args = process.argv.slice(2);
    if (args.length > 1 || (args.length && !options.has(args[0]))) {
      throw new Error("Onbekende migratie.");
    }
    const migrationFiles = args.length
      ? [options.get(args[0])]
      : fs.readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort();

    console.log("Running migrations...");
    for (const file of migrationFiles) {
      await runMigration(connection, path.join(migrationsDir, file));
    }

    console.log("\n✓ Database initialization complete!");
  } catch {
    console.error("Database-initialisatie mislukt. Controleer DB_HOST, DB_PORT, DB_USER, DB_PASS en DB_NAME.");
    process.exit(1);
  } finally {
    if (connection) await connection.end();
  }
}

await initDatabase();
