// Express framework
import express from 'express';

// Database connectie
import db from '../config/db.js';

// Middleware voor login en admin controle
import { authenticateJWT, requireAdmin } from '../middleware/auth.js';

// Nieuwe Express router
const router = express.Router();

// Admin dashboard gegevens ophalen
router.get(
  '/dashboard',
  authenticateJWT,   // Controleert of gebruiker ingelogd is
  requireAdmin,      // Controleert of gebruiker admin is
  async (req, res) => {
    try {

      // Telt totaal aantal gebruikers
      const [[{ totalUsers }]] = await db.query(
        'SELECT COUNT(*) AS totalUsers FROM users'
      );

      // Telt aantal admins
      const [[{ adminCount }]] = await db.query(
        "SELECT COUNT(*) AS adminCount FROM users WHERE role = 'admin'"
      );

      // Telt totaal aantal reports
      const [[{ totalReports }]] = await db.query(
        'SELECT COUNT(*) AS totalReports FROM reports'
      );

      // Stuurt dashboard statistieken terug
      res.json({
        users: {
          total: totalUsers,
          admins: adminCount,
        },
        reports: {
          total: totalReports,
        },
      });

    } catch (error) {
      // Logt serverfout
      console.error('Admin dashboard error:', error);

      // Stuurt foutmelding
      res.status(500).json({ message: 'Server error' });
    }
  }
);

// Router exporteren
export default router;
