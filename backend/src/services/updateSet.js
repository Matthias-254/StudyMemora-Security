// Gebruik dezelfde controle vóór de eerste eigenaarsquery en bij een directe serviceaanroep.
export function isValidSetId(value) {
  return /^[1-9][0-9]*$/.test(value) && Number.isSafeInteger(Number(value));
}

// The caller authenticates the user. Recheck ownership under a row lock
// so it remains valid until all cards and the set are committed together.
export async function updateSet(pool, req, res) {
  const id = Number(req.setId);
  const owner = Number(req.userId);
  if (!Number.isSafeInteger(owner) || owner < 1) {
    return res.status(401).json({ message: "Log eerst in." });
  }
  if (!isValidSetId(req.setId)) {
    return res.status(400).json({ message: "Ongeldige set." });
  }

  const { title, description, subject, visibility, cards, school } = req.body ?? {};
  const filled = value => typeof value === "string" && value.trim().length > 0;
  if (!filled(title) || title.length > 255 ||
      ![description, subject, school].every(v => v == null || typeof v === "string") ||
      subject?.length > 255 || school?.trim().length > 255 ||
      !["private", "community"].includes(visibility) ||
      !Array.isArray(cards) || !cards.length ||
      !cards.every(c => filled(c?.question) && filled(c?.answer))) {
    return res.status(400).json({ message: "Controleer de set en vul alle kaarten in." });
  }

  let conn;
  let active = false;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();
    active = true;
    const [[set]] = await conn.execute(
      "SELECT owner_id FROM flashcard_sets WHERE id = ? AND is_deleted = 0 FOR UPDATE",
      [id]
    );
    if (!set || set.owner_id !== owner) {
      await conn.rollback();
      active = false;
      return set
        ? res.status(403).json({ message: "Geen toegang." })
        : res.status(404).json({ message: "Set niet gevonden." });
    }

    let schoolId = null;
    if (school?.trim()) {
      const [result] = await conn.execute(
        "INSERT INTO schools (name) VALUES (?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)",
        [school.trim()]
      );
      schoolId = result.insertId;
    }

    await conn.execute(
      `UPDATE flashcard_sets
       SET title = ?, description = ?, course_name = ?, is_public = ?,
           school_id = ?, cards_count = ?, updated_at = NOW()
       WHERE id = ? AND owner_id = ? AND is_deleted = 0`,
      [title, description ?? null, subject ?? null, visibility === "community",
        schoolId, cards.length, id, owner]
    );
    await conn.execute("DELETE FROM flashcards WHERE set_id = ?", [id]);
    for (const [index, card] of cards.entries()) {
      await conn.execute(
        `INSERT INTO flashcards (set_id, question, answer, position, created_at, updated_at)
         VALUES (?, ?, ?, ?, NOW(), NOW())`,
        [id, card.question, card.answer, index + 1]
      );
    }
    await conn.commit();
    active = false;
    return res.json({ message: "Set bijgewerkt" });
  } catch {
    if (active) {
      try {
        await conn.rollback();
      } catch {
        // Never return a connection with an uncertain transaction state to the pool.
        conn.destroy();
        conn = null;
      }
    }
    console.error("flashcard_set_update_failed");
    return res.status(500).json({ message: "Kon set niet bijwerken." });
  } finally {
    conn?.release();
  }
}
