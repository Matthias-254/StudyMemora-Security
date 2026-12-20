import helmet from "helmet";
import express from "express";
import dotenv from "dotenv";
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


dotenv.config();

const app = express();

// HTTP security headers
const isProduction = app.get("env") === "production";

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


// Restrict cross-origin access to trusted frontends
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

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Backend running on port ${PORT}`);
});

export default app;
