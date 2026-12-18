// backend/src/config/db.js
import mysql from 'mysql2/promise';
import { databaseConfig } from './database.js';

const db = mysql.createPool({ ...databaseConfig });

export default db;


