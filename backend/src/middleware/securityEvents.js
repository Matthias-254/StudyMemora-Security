import { randomUUID } from "node:crypto";

const areas = new Set(["auth", "admin", "contact", "flashcard-sets", "ai",
  "community", "users", "saved-searches", "change-password", "reports"]);
const methods = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);

function classify(status, login) {
  if (status >= 500) return "api_error";
  if (status === 429) return "rate_limited";
  if (login && [401, 403].includes(status)) return "login_failed";
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if ([400, 413, 415, 422].includes(status)) return "request_rejected";
}

// Only fixed labels and server-generated metadata enter the logs.
// Counts are per process and per event/area, never attributed to an individual.
export function securityEvents({ write = line => console.log(line), now = Date.now } = {}) {
  const buckets = new Map();
  return function observe(req, res, next) {
    const path = req.path.toLowerCase();
    const prefix = path.split("/")[1];
    const area = areas.has(prefix) ? prefix : "other";
    const method = methods.has(req.method) ? req.method : "OTHER";
    const login = method === "POST" && /^\/auth\/login\/?$/.test(path);
    const registration = method === "POST" && /^\/auth\/register\/?$/.test(path);

    res.once("finish", () => {
      const status = res.statusCode;
      const event = classify(status, login);
      if (!event) return;
      const time = now();
      const record = {
        timestamp: new Date(time).toISOString(), requestId: randomUUID(),
        level: status >= 500 ? "error" : "warn", event, area, method, status,
      };
      if (event === "api_error" && (login || registration)) {
        record.operation = login ? "login" : "registration";
      }
      const key = area + ":" + event;
      let bucket = buckets.get(key);
      if (!bucket || time >= bucket.until) {
        bucket = { count: 0, until: time + 60_000 };
        buckets.set(key, bucket);
      }
      bucket.count++;
      try {
        write(JSON.stringify(record));
        if (bucket.count === 5) {
          write(JSON.stringify({ ...record, level: "alert", event: "security_threshold",
            sourceEvent: event, count: 5, windowSeconds: 60 }));
        }
      } catch {
        // A failed output sink must not crash the API or expose request data.
      }
    });
    next();
  };
}
