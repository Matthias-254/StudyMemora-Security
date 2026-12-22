import { adminMutation } from "../services/adminAudit.js";
import { contactPost } from "../services/contactPost.js";
import express from "express";
import db from "../config/db.js";
import { authenticateJWT, requireAdmin } from "../middleware/auth.js"; // middleware importeren

const router = express.Router();
// Router-object van Express om API endpoints te groeperen

/* Gebruiker verstuurt contactformulier */
router.post("/contact", ...contactPost(db));

/* Admin haalt contactberichten op */
router.get(
  "/admin/contact",
  authenticateJWT,        // controleert of token aanwezig/valide is
  requireAdmin,           // controleert of gebruiker adminrechten heeft
  async (req, res) => {
    try {
      const [rows] = await db.query(`
        SELECT id, subject, email, status, created_at
        FROM contact_messages
        ORDER BY 
          CASE status WHEN 'new' THEN 0 WHEN 'read' THEN 1 ELSE 2 END,
          created_at DESC
        -- Sorteert nieuwe berichten eerst, dan gelezen, dan overige
      `);

      res.json(rows); 
      // Admin krijgt overzicht van contactberichten terug als JSON
    } catch (err) {
      res.status(500).json({ error: "Kon contactberichten niet ophalen." });
    }
  }
);

/* Admin haalt één specifiek contactbericht */
router.get(
  "/admin/contact/:id",
  authenticateJWT,        // ingelogd
  requireAdmin,           // admin-only
  async (req, res) => {
    try {
      return await adminMutation(req, res, async (tx, id) => {
        const [rows] = await tx.execute(
          `
          SELECT id, subject, email, message, status, created_at
          FROM contact_messages
          WHERE id = ? FOR UPDATE
          `,
          [id]
        );

        if (rows.length === 0) {
          // Als bericht niet bestaat → 404
          return { status: 404, body: { error: "Contactbericht niet gevonden." } };
        }

        // Bericht wordt automatisch gemarkeerd als gelezen wanneer admin het opent
        await tx.execute(
          `UPDATE contact_messages SET status = 'read' WHERE id = ? AND status = 'new'`,
          [id]
        );

        return { action: 'contact.read', body: rows[0] };
        // Specifiek bericht terugsturen
      });
    } catch (err) {
      res.status(500).json({ error: "Kon contactbericht niet ophalen." });
    }
  }
);

/* Admin markeert bericht als ongelezen */
router.patch(
  "/admin/contact/:id/unread",
  authenticateJWT,        // moet ingelogd zijn
  requireAdmin,           // moet admin zijn
  async (req, res) => {
    try {
      return await adminMutation(req, res, async (tx, id) => {
        const [result] = await tx.execute(
          `UPDATE contact_messages SET status = 'new' WHERE id = ?`,
          [id]
        );

        if (result.affectedRows === 0) {
          // Geen rijen aangepast betekent: bericht bestaat niet
          return { status: 404, body: { error: "Contactbericht niet gevonden." } };
        }

        return { action: 'contact.unread', body: { ok: true } };
        // PATCH bevestigt wijziging
      });
    } catch (err) {
      res.status(500).json({ error: "Kon status niet aanpassen." });
    }
  }
);

/* Admin verwijdert contactbericht */
router.delete(
  "/admin/contact/:id",
  authenticateJWT,        // inloggen verplicht
  requireAdmin,           // admin-only
  async (req, res) => {
    try {
      return await adminMutation(req, res, async (tx, id) => {
        const [result] = await tx.execute(
          `DELETE FROM contact_messages WHERE id = ?`,
          [id]
        );

        if (result.affectedRows === 0) {
          // Als er niets verwijderd is → bericht bestond niet
          return { status: 404, body: { error: "Contactbericht niet gevonden." } };
        }

        return { action: 'contact.delete', body: { ok: true } };
        // Bericht succesvol verwijderd
      });
    } catch (err) {
      res.status(500).json({ error: "Kon contactbericht niet verwijderen." });
    }
  }
);

export default router;
// Router exporteren zodat deze kan worden gebruikt in server/app.js
