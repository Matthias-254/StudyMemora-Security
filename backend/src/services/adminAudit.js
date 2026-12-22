import db from '../config/db.js';
import { rejectBearer } from '../middleware/auth.js';

const resources = new Map([
    ['account.block', 'user'], ['account.unblock', 'user'],
    ['report.close', 'report'], ['report.delete_set', 'report'], ['report.warn', 'report'],
    ['contact.read', 'contact'], ['contact.unread', 'contact'], ['contact.delete', 'contact'],
]);
const validId = id => Number.isSafeInteger(id) && id > 0 && id <= 2147483647;

// Alleen geslaagde acties komen in deze tabel. securityEvents bewaakt de foutresponses.
export async function adminMutation(req, res, mutate) {
    const id = Number(req.params.id);
    if (!validId(id) || String(id) !== req.params.id) {
        return res.status(400).json({ error: 'Ongeldige identificatie.' });
    }
    const adminId = req.user?.id;
    if (!validId(adminId) || req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Geen toegang.' });
    }

    const tx = await db.getConnection();
    let reusable = true;
    try {
        await tx.beginTransaction();
        // Sluit intrekking van de sessie of rol tussen controle en wijziging uit.
        const [admins] = await tx.execute(
            "SELECT id FROM users WHERE id = ? AND role = 'admin' AND is_blocked = 0 AND session_version = ? FOR UPDATE",
            [adminId, req.sessionVersion]
        );
        if (!admins.length) {
            await tx.rollback();
            return rejectBearer(req, res, { error: 'Log opnieuw in.' });
        }

        const { action, relatedId = null, body, status } = await mutate(tx, id);
        if (status) {
            await tx.rollback();
            return res.status(status).json(body);
        }
        // Geen vrije tekst, e-mail, headers of berichtinhoud naar het auditlog.
        if (!resources.has(action) || (relatedId !== null && !validId(relatedId))) {
            throw new Error('Ongeldige auditgegevens.');
        }
        const [record] = await tx.execute(
            "INSERT INTO admin_audit (admin_id, action, resource_type, resource_id, related_id, outcome) VALUES (?, ?, ?, ?, ?, 'success')",
            [adminId, action, resources.get(action), id, relatedId]
        );
        if (record.affectedRows !== 1) throw new Error('Auditregistratie mislukt.');
        await tx.commit();
        return res.json(body);
    } catch (error) {
        try {
            await tx.rollback();
        } catch {
            reusable = false;
            tx.destroy();
        }
        throw error;
    } finally {
        if (reusable) tx.release();
    }
}
