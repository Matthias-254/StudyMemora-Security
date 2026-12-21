import { body, matchedData, validationResult } from "express-validator";

// Check the type before trimming so arrays, numbers and objects cannot be coerced.
function textField(name, max) {
  return body(name).isString().bail().trim().isLength({ min: 1, max }).bail();
}

export function contactSubmission(db) {
  return [
    textField("subject", 255),
    textField("email", 254).isEmail({ allow_display_name: false }),
    textField("message", 5000),
    async (req, res) => {
      if (!validationResult(req).isEmpty()) {
        return res.status(400).json({
          error: "Controleer het onderwerp (1–255 tekens), het e-mailadres (max. 254 tekens) en het bericht (1–5000 tekens).",
        });
      }

      const { subject, email, message } = matchedData(req, { locations: ["body"] });
      try {
        await db.query(
          "INSERT INTO contact_messages (subject, email, message) VALUES (?, ?, ?)",
          [subject, email, message]
        );
        return res.status(201).json({ ok: true });
      } catch {
        // Never log the full driver error: it can contain submitted values.
        console.error("contact_insert_failed");
        return res.status(500).json({ error: "Contactformulier opslaan mislukt." });
      }
    },
  ];
}
