import "./src/config/jwt.js";
import { readPort } from "./src/config/env.js";
import express from "express";
import cors from "cors";

import authRouter from "./src/routes/auth.js";
import flashcardSetsRouter from "./src/routes/flashcardSets.js";
import communityRouter from "./src/routes/community.js";
import usersRouter from "./src/routes/users.js";
import adminProfileRouter from "./src/routes/adminProfile.js";

import reportsRoutes from "./src/routes/reports.js";
import savedSearchesRouter from "./src/routes/savedSearches.js";
import changePasswordRouter from "./src/routes/change-password.js";

import contactRouter from "./src/routes/contact.js";
import aiRouter from "./src/routes/ai.js";

const app = express();

// Zonder vertrouwde reverse proxy komt het client-IP rechtstreeks van de verbinding.
app.set("trust proxy", false);
app.use(cors({ exposedHeaders: ["WWW-Authenticate"] }));
app.use(express.json());

// ROUTES
app.use("/api/auth", authRouter);
app.use("/api/flashcard-sets", flashcardSetsRouter);
app.use("/api/community", communityRouter);
app.use("/api/users", usersRouter);
app.use("/api/admin", adminProfileRouter);
app.use("/api", reportsRoutes);

app.use("/api/saved-searches", savedSearchesRouter);
app.use("/api/change-password", changePasswordRouter);
app.use("/api/ai", aiRouter);


app.use("/api", contactRouter);


// TEST
app.get("/ping", (req, res) => res.send("pong"));
app.get("/health", (req, res) => res.json({ status: "OK" }));

// Geef bij parserfouten en onverwachte fouten nooit invoer of stacktraces terug.
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: "Ongeldige aanvraag." });
  }
  res.status(500).json({ error: "Er is iets misgegaan. Probeer opnieuw." });
});

const PORT = readPort("PORT", 3000);
app.listen(PORT, () => {
  console.log(`Backend running on port ${PORT}`);
});

export default app;
