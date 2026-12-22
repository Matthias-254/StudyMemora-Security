import "./src/config/jwt.js";
import { readPort } from "./src/config/env.js";
import db from "./src/config/db.js";
import { assertProductionAccounts } from "./src/database/productionAccounts.js";
import { startProduction } from "./src/config/transport.js";
import { fileURLToPath } from "node:url";
import helmet from "helmet";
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
import { securityEvents } from "./src/middleware/securityEvents.js";
import aiRouter from "./src/routes/ai.js";

const app = express();

// Zonder vertrouwde reverse proxy komt het client-IP rechtstreeks van de verbinding.
app.set("trust proxy", false);

if (!["development", "test", "production"].includes(app.get("env"))) {
  throw new Error("Onbekende NODE_ENV.");
}
const isProduction = app.get("env") === "production";
if (isProduction) {
  try {
    await assertProductionAccounts(db);
  } catch {
    throw new Error("Productiestart geweigerd. Controleer de database en ontwikkelaccounts.");
  }
  app.use((req, res, next) => {
    if (req.socket.encrypted !== true) return res.sendStatus(403);
    next();
  });
}

// HTTP-beveiligingsheaders
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "default-src": ["'none'"],
        "frame-ancestors": ["'none'"],
        "upgrade-insecure-requests": isProduction ? [] : null,
      },
    },
    strictTransportSecurity: isProduction ? {} : false,
    xFrameOptions: { action: "deny" },
    referrerPolicy: { policy: "no-referrer" },
  })
);

// Sta alleen de vertrouwde lokale frontends toe buiten productie.
const allowedOrigins = isProduction
  ? []
  : [
      "http://localhost:5173",
      "http://localhost:4173",
    ];

app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["WWW-Authenticate"],
    credentials: false,
  })
);
app.use("/api", securityEvents());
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

// Productie serveert de gebouwde frontend en API via dezelfde TLS-verbinding.
if (isProduction) {
  const dist = fileURLToPath(new URL("../frontend/dist/", import.meta.url));
  app.get(/^(?!\/api(?:\/|$)).*/i, (req, res, next) => {
    res.set("Content-Security-Policy", [
      "default-src 'self'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'",
      "form-action 'self'", "script-src 'self'", "script-src-attr 'none'",
      "style-src 'self' 'unsafe-inline'", "font-src 'self' data:", "img-src 'self' data: blob:",
      "connect-src 'self'", "upgrade-insecure-requests",
    ].join("; "));
    next();
  }, express.static(dist, { redirect: false }), (req, res, next) => {
    if (!req.accepts("html")) return next();
    res.sendFile("index.html", { root: dist });
  });
}

// Geef bij parserfouten en onverwachte fouten nooit invoer of stacktraces terug.
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: "Ongeldige aanvraag." });
  }
  res.status(500).json({ error: "Er is iets misgegaan. Probeer opnieuw." });
});

const PORT = readPort("PORT", isProduction ? 443 : 3000);
if (isProduction) {
  startProduction(app, PORT);
} else {
  app.listen(PORT, "127.0.0.1", () => {
    console.log(`Backend running on port ${PORT}`);
  });
}

export default app;
