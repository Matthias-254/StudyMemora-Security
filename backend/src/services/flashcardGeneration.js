import { rateLimit } from "express-rate-limit";
import { cleanText } from "./ai.service.js";

// The frontend submits the full extracted text, including prewritten Q&A pairs.
const maxLength = 50_000;

export function flashcardGeneration(generate) {
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Te veel aanvragen. Probeer het later opnieuw." },
  });

  async function handle(req, res) {
    const text = req.body?.text;
    if (typeof text !== "string") {
      return res.status(400).json({ error: "Geef geldige tekst op." });
    }
    if (text.length > maxLength) {
      return res.status(413).json({ error: "De tekst mag maximaal 50000 tekens bevatten." });
    }
    const cleaned = cleanText(text);
    if (cleaned.length < 30) {
      return res.status(400).json({ error: "Geef minimaal 30 tekens tekst op." });
    }

    try {
      const flashcards = await generate(cleaned);
      return res.json({ flashcards });
    } catch (error) {
      if (error?.name === "TimeoutError") {
        return res.status(504).json({ error: "Genereren duurde te lang. Probeer opnieuw." });
      }
      console.error("flashcard_generation_failed");
      return res.status(500).json({ error: "Flashcards genereren mislukt." });
    }
  }

  return [limiter, handle];
}
