// Express framework importeren
import express from "express";

import { pdfUpload } from "../services/pdfUpload.js";

// Nodig om require te kunnen gebruiken in ES modules
import { createRequire } from "module";

// Functie die flashcards genereert uit tekst
import { generateFlashcardsFromText } from "../services/ai.service.js";

// Maakt require beschikbaar in deze module
const require = createRequire(import.meta.url);

// PDF parser library laden
const pdfParse = require("pdf-parse");

// Nieuwe Express router maken
const router = express.Router();

// Log om te zien dat deze router geladen is
console.log("✅ ai router geladen");

router.post("/pdf-to-text", ...pdfUpload(pdfParse));

// Endpoint: tekst omzetten naar flashcards
router.post("/generate-flashcards", async (req, res) => {

  try {
    // Haalt tekst uit de request body
    const { text } = req.body;

    // Controleert of tekst bestaat en niet leeg is
    if (!text || !String(text).trim()) {
      // Fout terugsturen als tekst ontbreekt
      return res.status(400).json({
        error: "Geen tekst ontvangen"
      });
    }

    // Zet tekst zeker om naar een string
    const safeText = String(text);

    // Genereert flashcards uit de tekst
    const flashcards =
      await generateFlashcardsFromText(safeText);

    // Stuurt flashcards terug naar de client
    res.json({ flashcards });

  } catch (err) {
    // Logt fout bij flashcards
    console.error("FLASHCARD ERROR:", err?.message || err);

    // Stuurt foutmelding terug
    res.status(400).json({
      error: err?.message || "Flashcards genereren mislukt"
    });
  }
});

// Router beschikbaar maken voor andere bestanden
export default router;
