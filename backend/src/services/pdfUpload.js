import multer from "multer";
import { rateLimit } from "express-rate-limit";
import { extname } from "node:path";

const maxBytes = 5 * 1024 * 1024;
const signature = Buffer.from("%PDF-");
const typeError = { error: "Selecteer een geldig PDF-bestand." };

export function pdfUpload(parse) {
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Te veel uploads. Probeer het later opnieuw." },
  });

  const receive = multer({
    storage: multer.memoryStorage(),
    // Keep a bounded stream and check the inclusive 5 MiB limit below.
    limits: { fileSize: maxBytes + 1, files: 1, fields: 0, parts: 2 },
    fileFilter(req, file, done) {
      if (extname(file.originalname).toLowerCase() !== ".pdf" ||
          file.mimetype !== "application/pdf") {
        return done(new multer.MulterError("INVALID_PDF_TYPE"));
      }
      done(null, true);
    },
  }).single("pdf");

  function upload(req, res, next) {
    receive(req, res, err => {
      // Some upload parsers accept a file exactly at the stream threshold.
      if (err?.code === "LIMIT_FILE_SIZE" || req.file?.buffer?.length > maxBytes) {
        return res.status(413).json({ error: "Het PDF-bestand is groter dan 5 MiB." });
      }
      if (!err) return next();
      if (err.code === "INVALID_PDF_TYPE") return res.status(415).json(typeError);
      return res.status(400).json({ error: "Upload één PDF in het veld pdf." });
    });
  }

  async function extract(req, res) {
    if (!req.file) return res.status(400).json({ error: "PDF-bestand ontbreekt." });
    const { buffer } = req.file;
    if (!buffer.subarray(0, signature.length).equals(signature)) {
      return res.status(415).json(typeError);
    }
    try {
      const result = await parse(new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength));
      const text = result?.text?.trim();
      if (!text) return res.status(400).json({ error: "Geen leesbare tekst gevonden in PDF" });
      return res.json({ text });
    } catch {
      return res.status(422).json({ error: "PDF verwerken mislukt" });
    }
  }

  return [limiter, upload, extract];
}
