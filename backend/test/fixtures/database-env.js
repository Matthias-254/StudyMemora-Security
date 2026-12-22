import { randomBytes } from 'node:crypto';

// Uitsluitend voor tests met een gesimuleerde database en uitgeschakelde dotenv.
export function testDatabaseEnv() {
    return {
        DB_HOST: 'db.example.test',
        DB_PORT: '3306',
        DB_USER: 'test_app',
        DB_PASS: randomBytes(24).toString('hex'),
        DB_NAME: 'studymemora',
    };
}
