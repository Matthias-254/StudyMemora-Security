// Express framework
import express from "express";

// Database connectie
import db from "../config/db.js";

// Middleware voor login + admin check
import { authenticateJWT, requireAdmin } from "../middleware/auth.js";

// Nieuwe Express router
const router = express.Router();

// Admin dashboard gegevens ophalen
router.get(
  "/dashboard",
  authenticateJWT,   // Controleert of gebruiker ingelogd is
  requireAdmin,      // Controleert of gebruiker admin is
  async (req, res) => {
    try {

      // Telt totaal aantal gebruikers
      const [[{ totalUsers }]] = await db.query(
        "SELECT COUNT(*) AS totalUsers FROM users"
      );

      // Telt aantal admins
      const [[{ adminCount }]] = await db.query(
        "SELECT COUNT(*) AS adminCount FROM users WHERE role = 'admin'"
      );

      // Stuurt dashboard data terug
      res.json({
        users: {
          total: totalUsers,
          admins: adminCount,
        },
      });

    } catch (error) {
      // Logt serverfout
      console.error("Dashboard error:", error);

      // Stuurt foutmelding
      res.status(500).json({ message: "Server error" });
    }
  }
);

// Haalt profielinformatie van admin op
router.get(
  "/profile",
  authenticateJWT,   // Gebruiker moet ingelogd zijn
  requireAdmin,      // Gebruiker moet admin zijn
  async (req, res) => {
    try {

      // Haalt admin ID uit JWT token
      const userId = req.user.id;

      // Haalt profielgegevens uit database
      const [rows] = await db.query(
        "SELECT id, name, email, role FROM users WHERE id = ?",
        [userId]
      );

      // Controleert of admin bestaat
      if (rows.length === 0) {
        return res.status(404).json({
          message: "Gebruiker niet gevonden"
        });
      }

      // Stuurt profiel terug
      res.json(rows[0]);

    } catch (error) {
      // Logt serverfout
      console.error("Profile error:", error);

      // Stuurt foutmelding
      res.status(500).json({ message: "Server error" });
    }
  }
);

// Router exporteren
export default router;
