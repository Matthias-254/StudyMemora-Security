// Express framework
import express from "express";

// Library om wachtwoorden te hashen en vergelijken
import bcrypt from "bcrypt";

// Database connectie
import db from "../config/db.js";

// Middleware om gebruiker te authenticeren
import auth from "../middleware/auth.js";
import { validateNewPassword } from "../../../shared/passwordPolicy.mjs";

// Nieuwe Express router
const router = express.Router();

// Endpoint om wachtwoord te wijzigen
router.put("/", auth, async (req, res) => {
  try {
    // Haalt user ID uit JWT
    const userId = req.user.id;

    // Haalt wachtwoorden uit request body
    const { currentPassword, newPassword, confirmPassword } = req.body ?? {};

    // Controleert of alle velden ingevuld zijn
    if (typeof currentPassword !== "string" || !currentPassword ||
        typeof confirmPassword !== "string" || !confirmPassword) {
      return res.status(400).json({
        message: "Alle velden zijn verplicht"
      });
    }

    // De nieuwe eisen gelden niet voor het huidige wachtwoord.
    const passwordError = validateNewPassword(newPassword);
    if (passwordError) {
      return res.status(400).json({ message: passwordError });
    }

    // Controleert of nieuw wachtwoord overeenkomt met bevestiging
    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        message: "Nieuwe wachtwoorden komen niet overeen"
      });
    }

    // Haalt huidige wachtwoord-hash op uit database
    const [rows] = await db.query(
      "SELECT password_hash FROM users WHERE id = ?",
      [userId]
    );

    // Controleert of gebruiker bestaat
    if (rows.length === 0) {
      return res.status(404).json({
        message: "Gebruiker niet gevonden"
      });
    }

    // Vergelijkt ingegeven wachtwoord met hash
    const isMatch = await bcrypt.compare(
      currentPassword,
      rows[0].password_hash
    );

    // Fout als huidig wachtwoord niet klopt
    if (!isMatch) {
      return res.status(401).json({
        message: "Huidig wachtwoord is fout"
      });
    }

    // Hasht het nieuwe wachtwoord
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update het wachtwoord in de database
    await db.query(
      "UPDATE users SET password_hash = ? WHERE id = ?",
      [hashedPassword, userId]
    );

    // Succesbericht
    res.json({
      message: "Wachtwoord succesvol gewijzigd"
    });

  } catch (error) {
    // Logt serverfout
    console.error("Change password error:", error);

    // Stuurt foutmelding
    res.status(500).json({
      message: "Server error"
    });
  }
});

// Router exporteren
export default router;
