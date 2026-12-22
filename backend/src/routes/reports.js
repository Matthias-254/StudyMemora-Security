import { adminMutation } from "../services/adminAudit.js";
import express from "express";
import db from "../config/db.js";
import { authenticateJWT, requireAdmin } from "../middleware/auth.js"; // middleware voor JWT & admin check

const router = express.Router();

/**
 * GET alle open reports (admin)
 * -> Admin ziet welke meldingen nog behandeld moeten worden
 */
router.get("/admin/reports", authenticateJWT, requireAdmin, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        r.id,
        f.title AS set_title,
        r.message AS reason,
        u.name AS reported_by,
        r.status,
        r.created_at
      FROM reports r
      JOIN flashcard_sets f ON r.set_id = f.id
      JOIN users u ON r.reporter_id = u.id
      WHERE r.status = 'open'
      ORDER BY r.created_at DESC
    `);

    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch reports" });
  }
});

/**
 * GET details van 1 report (admin)
 * -> Handig voor modal/detail view
 */
router.get("/admin/reports/:id", authenticateJWT, requireAdmin, async (req, res) => {
  const { id } = req.params;

  try {
    const [rows] = await db.query(`
      SELECT
        r.id,
        r.set_id,
        r.reporter_id,
        f.title AS set_title,
        r.message AS reason,
        u.name AS reported_by,
        r.status,
        r.created_at
      FROM reports r
      JOIN flashcard_sets f ON r.set_id = f.id
      JOIN users u ON r.reporter_id = u.id
      WHERE r.id = ?
    `, [id]);

    if (rows.length === 0) {
      return res.status(404).json({ error: "Melding niet gevonden" });
    }

    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch report detail" });
  }
});

/**
 * GET eerste 6 flashcards van gerapporteerde set (admin)
 * -> Admin kan set inhoud snel beoordelen
 */
router.get("/admin/reports/:id/flashcards", authenticateJWT, requireAdmin, async (req, res) => {
  const { id } = req.params;

  try {
    const [reportRows] = await db.query(
      `SELECT set_id FROM reports WHERE id = ?`,
      [id]
    );

    if (reportRows.length === 0) {
      return res.status(404).json({ error: "Melding niet gevonden" });
    }

    const setId = reportRows[0].set_id;

    const [cards] = await db.query(`
      SELECT id, question, answer
      FROM flashcards
      WHERE set_id = ?
      ORDER BY id ASC
      LIMIT 6
    `, [setId]);

    res.json(cards);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch flashcards" });
  }
});

/**
 * PATCH sluit report zonder actie (admin)
 * -> Wordt 'dismissed', geen waarschuwing en set blijft staan
 */
router.patch("/admin/reports/:id/close", authenticateJWT, requireAdmin, async (req, res) => {
  try {
    return await adminMutation(req, res, async (tx, id) => {
      const [result] = await tx.execute(`
        UPDATE reports
        SET status = 'dismissed',
            handled_at = NOW()
        WHERE id = ?
      `, [id]);

      if (result.affectedRows === 0) {
        return { status: 404, body: { error: "Melding niet gevonden" } };
      }

      return { action: 'report.close', body: { ok: true } };
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to close report" });
  }
});

/**
 * PATCH verwijdert set + rondt report af (admin)
 * -> Set wordt soft gedeleted, report wordt resolved
 */
router.patch("/admin/reports/:id/delete-set", authenticateJWT, requireAdmin, async (req, res) => {
  try {
    return await adminMutation(req, res, async (tx, id) => {
      const [rows] = await tx.execute(`SELECT set_id FROM reports WHERE id = ? FOR UPDATE`, [id]);
      if (rows.length === 0) return { status: 404, body: { error: "Melding niet gevonden" } };

      const setId = rows[0].set_id;

      await tx.execute(`UPDATE flashcard_sets SET is_deleted = 1 WHERE id = ?`, [setId]);
      await tx.execute(`UPDATE reports SET status = 'resolved', handled_at = NOW() WHERE id = ?`, [id]);

      return { action: 'report.delete_set', relatedId: setId, body: { ok: true } };
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete set" });
  }
});

/**
 * POST stuur waarschuwing naar maker van set (admin)
 * -> i.p.v. naar de reporter
 */
router.post("/admin/reports/:id/warn", authenticateJWT, requireAdmin, async (req, res) => {
  const { message } = req.body ?? {};

  if (typeof message !== "string" || !message.trim()) {
    return res.status(400).json({ error: "Message is required" });
  }

  try {
    return await adminMutation(req, res, async (tx, id) => {
      // 1. Haal set_id uit report
      const [reportRows] = await tx.execute(`SELECT set_id FROM reports WHERE id = ? FOR UPDATE`, [id]);
      if (reportRows.length === 0) return { status: 404, body: { error: "Melding niet gevonden" } };

      // 2. Haal user_id van maker van de set
      const [setRows] = await tx.execute(`SELECT owner_id FROM flashcard_sets WHERE id = ? FOR UPDATE`, [reportRows[0].set_id]);
      if (setRows.length === 0) return { status: 404, body: { error: "Set niet gevonden" } };

      const userId = setRows[0].owner_id;

      // 3. Warning opslaan
      await tx.execute(`
        INSERT INTO warnings (report_id, user_id, message)
        VALUES (?, ?, ?)
      `, [id, userId, message]);

      // 4. Update status
      await tx.execute(`UPDATE reports SET status = 'in_review' WHERE id = ?`, [id]);

      return { action: 'report.warn', relatedId: userId, body: { ok: true } };
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to send warning" });
  }
});

/**
 * POST studenten kunnen zelf sets rapporteren
 * -> Deze requests komen van de frontend
 * -> Eigenaar mag eigen set NIET rapporteren
 */
router.post("/reports", authenticateJWT, async (req, res) => {
  const { setId, message } = req.body;
  const reporterId = req.user.id;

  if (!setId || !message || !message.trim()) {
    return res.status(400).json({ error: "Vul een reden in" });
  }

  try {
    // Check of set bestaat en of gebruiker niet de eigenaar is
    const [[set]] = await db.query(
      `SELECT owner_id FROM flashcard_sets WHERE id = ?`,
      [setId]
    );

    if (!set) {
      return res.status(404).json({ error: "Set niet gevonden" });
    }

    // Eigenaar mag eigen set niet rapporteren
    if (set.owner_id === reporterId) {
      return res.status(403).json({ error: "Je kunt je eigen set niet rapporteren" });
    }

    // Report aanmaken
    await db.query(`
      INSERT INTO reports (set_id, reporter_id, message, status, created_at)
      VALUES (?, ?, ?, 'open', NOW())
    `, [setId, reporterId, message.trim()]);

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Rapporteren mislukt" });
  }
});

/**
 *  GET warnings voor ingelogde student
 * -> Student kan zijn eigen waarschuwingen zien
 */
router.get("/user/warnings", authenticateJWT, async (req, res) => {
  try {
    const userId = req.user.id;

    const [rows] = await db.query(`
      SELECT w.id, w.message, w.created_at, f.title AS set_title
      FROM warnings w
      JOIN reports r ON w.report_id = r.id
      JOIN flashcard_sets f ON r.set_id = f.id
      WHERE w.user_id = ?
      ORDER BY w.created_at DESC
    `, [userId]);

    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch warnings" });
  }
});

export default router;
