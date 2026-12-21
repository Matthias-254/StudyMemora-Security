import { rateLimit } from "express-rate-limit";
import { contactSubmission } from "./contactSubmission.js";

// Create once per router. Count invalid submissions as well as successful ones.
export function contactPost(db) {
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Te veel contactverzoeken. Probeer het later opnieuw." },
  });
  return [limiter, ...contactSubmission(db)];
}
