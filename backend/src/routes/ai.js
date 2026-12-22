// Express framework importeren
import express from "express";
import auth from "../middleware/auth.js";

import { flashcardGeneration } from "../services/flashcardGeneration.js";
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

router.post("/pdf-to-text", auth, ...pdfUpload(pdfParse));

// Endpoint: tekst omzetten naar flashcards
router.post("/generate-flashcards", auth, ...flashcardGeneration(generateFlashcardsFromText));

// Router beschikbaar maken voor andere bestanden
export default router;
