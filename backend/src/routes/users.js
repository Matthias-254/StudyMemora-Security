// Express framework
import express from 'express';

// Database connectie
import db from '../config/db.js';

// Middleware voor JWT en admin check
import { authenticateJWT, requireAdmin } from '../middleware/auth.js';

// Library voor wachtwoord hashing
import bcrypt from "bcrypt";

// Log om te zien dat deze router geladen is
console.log('✅ users router geladen');

// Nieuwe Express router
const router = express.Router();

// Haalt alle gebruikers op (enkel admin)
router.get('/', authenticateJWT, requireAdmin, async (req, res) => {
  try {
    // Haalt gebruikersinfo uit de database
    const [rows] = await db.query(`
      SELECT 
        id,
        name,
        email,
        role,
        is_blocked,
        created_at
      FROM users
      ORDER BY created_at DESC
    `);

    // Zet database-data om naar frontend-vriendelijk formaat
    const users = rows.map(user => ({
      id: user.id,                         // Gebruikers-ID
      name: user.name,                     // Naam
      email: user.email,                   // Email
      role: user.role,                     // Rol (admin/user)
      status: user.is_blocked              // Blokstatus als tekst
        ? 'Geblokkeerd'
        : 'Actief',
      createdAt: user.created_at           // Aanmaakdatum
    }));

    // Stuurt gebruikerslijst terug
    res.json(users);

  } catch (err) {
    // Logt fout
    console.error(err);

    // Stuurt foutmelding
    res.status(500).json({
      message: 'Kon gebruikers niet ophalen.'
    });
  }
});

// Blokkeert of deblokkeert een gebruiker (admin)
router.patch('/:id/status', authenticateJWT, requireAdmin, async (req, res) => {
  const userId = Number(req.params.id);     // Gebruiker-ID uit URL
  const adminId = req.user.id;              // Ingelogde admin

  // Admin mag zichzelf niet blokkeren
  if (userId === adminId) {
    return res.status(403).json({
      message: 'Je kunt jezelf niet blokkeren.'
    });
  }

  try {
    // Haalt huidige blokstatus op
    const [rows] = await db.query(
      'SELECT is_blocked FROM users WHERE id = ?',
      [userId]
    );

    // Controleert of gebruiker bestaat
    if (rows.length === 0) {
      return res.status(404).json({
        message: 'Gebruiker niet gevonden.'
      });
    }

    // Wisselt blokstatus (0 ↔ 1)
    const newValue = rows[0].is_blocked ? 0 : 1;

    // Update blokstatus in database
    await db.query(
      'UPDATE users SET is_blocked = ? WHERE id = ?',
      [newValue, userId]
    );

    // Stuurt nieuwe status terug
    res.json({
      id: userId,
      status: newValue ? 'Geblokkeerd' : 'Actief'
    });

  } catch (err) {
    // Logt fout
    console.error(err);

    // Stuurt foutmelding
    res.status(500).json({
      message: 'Kon status niet wijzigen.'
    });
  }
});

// Haalt gegevens van de ingelogde gebruiker op
router.get("/me", authenticateJWT, async (req, res) => {

  // Query voor gebruikersprofiel + school
  const [rows] = await db.query(
    `
    SELECT 
      u.id,
      u.name,
      u.email,
      u.study_program,
      u.created_at,
      s.name AS school_name
    FROM users u
    LEFT JOIN schools s ON u.school_id = s.id
    WHERE u.id = ?
    `,
    [req.user.id]                          // ID uit JWT
  );

  if (!rows.length) return res.status(404).json({ message: "Gebruiker niet gevonden" });

  // Stuurt profiel terug
  res.json(rows[0]);
});

// Haalt opties voor profiel (scholen & opleidingen)
router.get("/profile-options", authenticateJWT, async (req, res) => {

  // Haalt unieke schoolnamen op
  const [schools] = await db.query(`
    SELECT DISTINCT s.name
    FROM flashcard_sets fs
    JOIN schools s ON fs.school_id = s.id
    WHERE fs.is_public = 1
  `);

  // Haalt unieke opleidingen op
  const [programmes] = await db.query(`
    SELECT DISTINCT programme_name
    FROM flashcard_sets
    WHERE is_public = 1
      AND programme_name IS NOT NULL
  `);

  // Stuurt opties terug
  res.json({
    schools: schools.map(s => s.name),
    programmes: programmes.map(p => p.programme_name),
  });
});

// Update profiel van ingelogde gebruiker
router.put("/me", authenticateJWT, async (req, res) => {
  const { name, email, school, study_program, password } = req.body ?? {};

  // Wachtwoord is verplicht voor update
  if (typeof password !== "string" || !password) {
    return res.status(400).json({
      message: "Wachtwoord is verplicht"
    });
  }

  // Haalt wachtwoord-hash op
  const [userRows] = await db.query(
    "SELECT password_hash FROM users WHERE id = ?",
    [req.user.id]
  );

  if (!userRows.length) return res.status(404).json({ message: "Gebruiker niet gevonden" });

  // Vergelijkt ingegeven wachtwoord met hash
  const valid = await bcrypt.compare(
    password,
    userRows[0].password_hash
  );

  // Fout bij verkeerd wachtwoord
  if (!valid) {
    return res.status(401).json({
      message: "Wachtwoord incorrect"
    });
  }

  // Standaard geen school
  let schoolId = null;

  // Als school is ingevuld
  if (school && school.trim() !== "") {

    // Controleert of school al bestaat
    const [rows] = await db.query(
      "SELECT id FROM schools WHERE name = ?",
      [school.trim()]
    );

    if (rows.length > 0) {
      schoolId = rows[0].id;              // Bestaande school
    } else {
      // Nieuwe school toevoegen
      const [result] = await db.query(
        "INSERT INTO schools (name) VALUES (?)",
        [school.trim()]
      );
      schoolId = result.insertId;         // Nieuwe school-ID
    }
  }

  // Update gebruikersprofiel
  await db.query(
    `
    UPDATE users 
    SET name = ?, email = ?, school_id = ?, study_program = ?
    WHERE id = ?
    `,
    [name, email, schoolId, study_program || null, req.user.id]
  );

  // Bevestiging terugsturen
  res.json({
    message: "Profiel succesvol bijgewerkt"
  });
});

// Verwijdert het eigen account
router.delete("/me", authenticateJWT, async (req, res) => {
  const { password } = req.body ?? {};
  if (typeof password !== "string" || !password) {
    return res.status(400).json({ message: "Wachtwoord is verplicht" });
  }

  // Haalt wachtwoord-hash op
  const [rows] = await db.query(
    "SELECT password_hash FROM users WHERE id = ?",
    [req.user.id]
  );

  if (!rows.length) return res.status(404).json({ message: "Gebruiker niet gevonden" });

  // Controleert wachtwoord
  const valid = await bcrypt.compare(
    password,
    rows[0].password_hash
  );

  if (!valid) {
    return res.status(401).json({
      message: "Wachtwoord fout"
    });
  }

  // Start database-transactie
  await db.query("START TRANSACTION");

  try {
    // Verwijdert alle gerelateerde data
    await db.query(
      "DELETE FROM flashcards WHERE set_id IN (SELECT id FROM flashcard_sets WHERE owner_id = ?)",
      [req.user.id]
    );
    await db.query(
      "DELETE FROM flashcard_sets WHERE owner_id = ?",
      [req.user.id]
    );
    await db.query(
      "DELETE FROM favorite_searches WHERE user_id = ?",
      [req.user.id]
    );
    await db.query(
      "DELETE FROM set_likes WHERE user_id = ?",
      [req.user.id]
    );
    await db.query(
      "DELETE FROM users WHERE id = ?",
      [req.user.id]
    );

    // Alles bevestigen
    await db.query("COMMIT");

    // Succesbericht
    res.json({ message: "Account verwijderd" });

  } catch (err) {
    // Alles ongedaan maken bij fout
    await db.query("ROLLBACK");

    // Foutmelding
    res.status(500).json({
      message: "Verwijderen mislukt"
    });
  }
});

// Haalt dashboard statistieken op
router.get("/dashboard/stats", authenticateJWT, async (req, res) => {
  const userId = req.user.id;

  // Telt aantal gemaakte sets
  const [[sets]] = await db.query(
    "SELECT COUNT(*) AS count FROM flashcard_sets WHERE owner_id = ?",
    [userId]
  );

  // Telt aantal likes op eigen sets
  const [[likes]] = await db.query(
    `
    SELECT COUNT(sl.set_id) AS count
    FROM set_likes sl
    JOIN flashcard_sets fs ON fs.id = sl.set_id
    WHERE fs.owner_id = ?
    `,
    [userId]
  );

  // Stuurt statistieken terug
  res.json({
    setsCreated: sets.count,
    likesReceived: likes.count,
  });
});

// Haalt favoriete sets op voor dashboard
router.get("/dashboard/favorites", authenticateJWT, async (req, res) => {
  const userId = req.user.id;

  // Haalt recente favorieten op
  const [rows] = await db.query(
    `
    SELECT 
      fs.id,
      fs.title,
      fs.description,
      fs.programme_name,
      fs.cards_count,
      u.name AS owner_name
    FROM set_likes sl
    JOIN flashcard_sets fs ON fs.id = sl.set_id
    JOIN users u ON fs.owner_id = u.id
    WHERE sl.user_id = ?
      AND fs.is_public = 1
    ORDER BY sl.created_at DESC
    LIMIT 6
    `,
    [userId]
  );

  // Stuurt favoriete sets terug
  res.json(rows);
});

// Exporteert router
export default router;
