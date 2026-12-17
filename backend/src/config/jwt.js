import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

// Laad backend/.env vóór de JWT-controle, ongeacht de werkmap.
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

export const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET?.trim()) {
    throw new Error('JWT_SECRET ontbreekt of is leeg. De backend kan niet starten.');
}
