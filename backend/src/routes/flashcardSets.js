// Express framework
import express from "express";

// Database connectie
import db from "../config/db.js";

// Middleware voor login + optionele login
import auth, { optionalAuth, rejectBearer } from "../middleware/auth.js";

// Log om te zien dat router geladen is
console.log("✅ flashcardSets router geladen");

// Nieuwe Express router
const router = express.Router();

// Haalt alle scholen op (voor dropdowns)
router.get("/schools", auth, async (req, res) => {
  try {
    // Haalt alle scholen alfabetisch op
    const [rows] = await db.query(
      "SELECT id, name FROM schools ORDER BY name ASC"
    );

    // Stuurt scholen terug
    res.json(rows);

  } catch (err) {
    // Logt fout
    console.error(err);

    // Stuurt foutmelding
    res.status(500).json({ message: "Kon scholen niet ophalen" });
  }
});

// Maakt een nieuwe flashcard set aan
router.post("/", auth, async (req, res) => {
  const userId = req.user.id; // Ingelogde gebruiker

  // Haalt data uit request body
  const {
    title,
    description,
    subject,
    visibility,
    cards,
    school,
    year,
    opleiding,
  } = req.body;

  // Basisvalidatie
  if (!title || !Array.isArray(cards) || cards.length === 0) {
    return res.status(400).json({
      message: "Titel en minstens één kaart zijn verplicht.",
    });
  }

  // Bepaalt of set publiek is
  const isPublic = visibility === "community";

  // Controleert of school ingevuld is
  const hasSchool = !!(school && school.trim());

  // Haalt database connectie op
  const connection = await db.getConnection();

  try {
    // Start database-transactie
    await connection.beginTransaction();

    // School-ID standaard leeg
    let schoolId = null;

    // Als school is ingevuld
    if (hasSchool) {
      // Check of school al bestaat
      const [existing] = await connection.query(
        "SELECT id FROM schools WHERE name = ?",
        [school.trim()]
      );

      if (existing.length > 0) {
        schoolId = existing[0].id; // Bestaande school
      } else {
        // Nieuwe school aanmaken
        const [created] = await connection.query(
          "INSERT INTO schools (name) VALUES (?)",
          [school.trim()]
        );
        schoolId = created.insertId;
      }
    }

    // Slaat flashcard set op
    const [setResult] = await connection.query(
      `
      INSERT INTO flashcard_sets
      (
        owner_id,
        title,
        description,
        course_name,
        is_public,
        has_school,
        school_id,
        study_year,
        programme_name,
        cards_count,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
      `,
      [
        userId,
        title,
        description || "",
        subject || null,
        isPublic,
        hasSchool,
        schoolId,
        year || null,
        opleiding || null,
        cards.length,
      ]
    );

    const setId = setResult.insertId; // ID van nieuwe set

    // Loopt door alle flashcards
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];

      // Lege kaarten overslaan
      if (!c.question && !c.answer) continue;

      // Flashcard opslaan
      await connection.query(
        `
        INSERT INTO flashcards
        (set_id, question, answer, position, created_at, updated_at)
        VALUES (?, ?, ?, ?, NOW(), NOW())
        `,
        [setId, c.question || "", c.answer || "", i + 1]
      );
    }

    // Transactie bevestigen
    await connection.commit();

    // Succes antwoord
    res.status(201).json({
      id: setId,
      visibility: isPublic ? "community" : "private",
    });

  } catch (err) {
    // Alles ongedaan maken bij fout
    await connection.rollback();

    // Logt fout
    console.error(err);

    // Stuurt foutmelding
    res.status(500).json({ message: "Kon set niet opslaan." });

  } finally {
    // Database connectie vrijgeven
    connection.release();
  }
});

// Haalt alle sets van de ingelogde gebruiker op
router.get("/my", auth, async (req, res) => {
  const userId = req.user.id; // Gebruiker-ID

  // Haalt sets van gebruiker op
  const [rows] = await db.query(
    `
    SELECT
      fs.id,
      fs.title,
      fs.description,
      fs.course_name AS subject,
      fs.is_public,
      fs.cards_count,
      (SELECT COUNT(*) FROM set_likes WHERE set_id = fs.id) AS like_count,
      fs.created_at
    FROM flashcard_sets fs
    WHERE fs.owner_id = ?
      AND fs.is_deleted = 0
    ORDER BY fs.created_at DESC
    `,
    [userId]
  );

  // Stuurt geformatteerde data terug
  res.json(
    rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      subject: row.subject,
      visibility: row.is_public ? "community" : "private",
      cardsCount: row.cards_count,
      likes: row.like_count,
      createdAt: row.created_at,
    }))
  );
});

// Haalt één set + flashcards op
router.get("/:id", optionalAuth, async (req, res) => {
  const setId = Number(req.params.id); // Set ID
  const userId = req.user?.id || null; // User ID of null

  // Haalt set info op (inclusief owner naam, like count, created_at)
  const [[set]] = await db.query(
    `
    SELECT
      fs.id,
      fs.owner_id,
      fs.title,
      fs.description,
      fs.course_name AS subject,
      fs.is_public,
      fs.cards_count,
      (SELECT COUNT(*) FROM set_likes WHERE set_id = fs.id) AS like_count,
      fs.school_id,
      fs.study_year,
      fs.programme_name,
      fs.created_at,
      s.name AS school_name,
      u.name AS owner_name
    FROM flashcard_sets fs
    LEFT JOIN schools s ON fs.school_id = s.id
    LEFT JOIN users u ON fs.owner_id = u.id
    WHERE fs.id = ?
      AND fs.is_deleted = 0
    `,
    [setId]
  );

  // Set niet gevonden
  if (!set) {
    return res.status(404).json({ message: "Set niet gevonden." });
  }

  // Geen toegang tot private set
  if (!set.is_public && !req.user) {
    return rejectBearer(req, res, { message: "Geen toegang." });
  }
  if (!set.is_public && set.owner_id !== userId) {
    return res.status(403).json({ message: "Geen toegang." });
  }

  // Haalt flashcards van set op
  const [cards] = await db.query(
    `
    SELECT id, question, answer, position
    FROM flashcards
    WHERE set_id = ?
    ORDER BY position ASC
    `,
    [setId]
  );

  // Stuurt set + kaarten terug
  res.json({
    set: {
      id: set.id,
      ownerId: set.owner_id, // Voor frontend owner check
      title: set.title,
      description: set.description,
      subject: set.subject,
      visibility: set.is_public ? "community" : "private",
      cardsCount: set.cards_count,
      likeCount: set.like_count,
      schoolId: set.school_id,
      school: set.school_name,
      study_year: set.study_year,
      programme_name: set.programme_name,
      ownerName: set.owner_name,
      createdAt: set.created_at,
    },
    cards,
  });
});

// Controleer de eigenaar vóór elke wijziging, ook vóór het vervangen van kaarten.
async function requireSetOwner(req, res, next) {
  const [[set]] = await db.query(
    "SELECT owner_id FROM flashcard_sets WHERE id = ? AND is_deleted = 0",
    [req.params.id]
  );
  if (!set) return res.status(404).json({ message: "Set niet gevonden." });
  if (set.owner_id !== req.user.id) return res.status(403).json({ message: "Geen toegang." });
  next();
}

// Wisselt zichtbaarheid van set
router.patch("/:id/visibility", auth, requireSetOwner, async (req, res) => {
  const setId = req.params.id; // Set ID
  const userId = req.user.id;  // Gebruiker-ID

  // Toggle public/private
  await db.query(
    `
    UPDATE flashcard_sets
    SET is_public = NOT is_public
    WHERE id = ? AND owner_id = ?
    `,
    [setId, userId]
  );

  // Bevestiging
  res.json({ message: "Zichtbaarheid aangepast" });
});

// Bewerkt een bestaande set
router.put("/:id", auth, requireSetOwner, async (req, res) => {
  const setId = req.params.id; // Set ID
  const userId = req.user.id;  // Gebruiker-ID

  const { title, description, subject, visibility, cards, school } = req.body;

  let schoolId = null; // School-ID standaard leeg

  // School zoeken of aanmaken
  if (school && school.trim()) {
    const [[existing]] = await db.query(
      "SELECT id FROM schools WHERE name = ?",
      [school.trim()]
    );

    if (existing) {
      schoolId = existing.id;
    } else {
      const [created] = await db.query(
        "INSERT INTO schools (name) VALUES (?)",
        [school.trim()]
      );
      schoolId = created.insertId;
    }
  }

  // Update set
  await db.query(
    `
    UPDATE flashcard_sets
    SET
      title = ?,
      description = ?,
      course_name = ?,
      is_public = ?,
      school_id = ?,
      cards_count = ?,
      updated_at = NOW()
    WHERE id = ? AND owner_id = ?
    `,
    [
      title,
      description,
      subject,
      visibility === "community",
      schoolId,
      cards.length,
      setId,
      userId,
    ]
  );

  // Verwijdert oude flashcards
  await db.query("DELETE FROM flashcards WHERE set_id = ?", [setId]);

  // Voegt nieuwe flashcards toe
  for (let i = 0; i < cards.length; i++) {
    await db.query(
      `
      INSERT INTO flashcards
      (set_id, question, answer, position, created_at, updated_at)
      VALUES (?, ?, ?, ?, NOW(), NOW())
      `,
      [setId, cards[i].question, cards[i].answer, i + 1]
    );
  }

  // Bevestiging
  res.json({ message: "Set bijgewerkt" });
});

// Soft delete van een set
router.delete("/:id", auth, requireSetOwner, async (req, res) => {
  const setId = req.params.id; // Set ID
  const userId = req.user.id;  // Gebruiker-ID

  // Markeert set als verwijderd
  await db.query(
    `
    UPDATE flashcard_sets
    SET is_deleted = 1
    WHERE id = ? AND owner_id = ?
    `,
    [setId, userId]
  );

  // Bevestiging
  res.json({ message: "Set verwijderd" });
});

// Router exporteren
export default router;
