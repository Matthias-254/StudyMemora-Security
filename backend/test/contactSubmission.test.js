import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import { contactSubmission } from "../src/services/contactSubmission.js";

const valid = { subject: "Study plan", email: "student@example.com", message: "Can you help?" };

// Run the real middleware on loopback with an isolated database substitute.
async function submit(t, data, fail = false) {
  const calls = [];
  const db = {
    async query(sql, params) {
      calls.push({ sql, params });
      if (fail) throw new Error("driver detail: " + params[1]);
    },
  };
  const app = express();
  app.use(express.json());
  app.post("/api/contact", ...contactSubmission(db));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, "listening");
  const response = await fetch("http://127.0.0.1:" + server.address().port + "/api/contact", {
    method: "POST",
    headers: { "Content-Type": "application/json", Connection: "close" },
    body: JSON.stringify(data),
  });
  return { status: response.status, json: await response.json(), calls };
}

test("valid input is trimmed and only the three form fields are bound", async t => {
  const result = await submit(t, {
    subject: "  Study plan ", email: " student@example.com ", message: " Can you help? ", extra: "ignore",
  });
  assert.equal(result.status, 201);
  assert.deepEqual(result.json, { ok: true });
  assert.equal(result.calls.length, 1);
  assert.match(result.calls[0].sql, /VALUES \(\?, \?, \?\)/);
  assert.deepEqual(result.calls[0].params, [valid.subject, valid.email, valid.message]);
});

const maxEmail = "a".repeat(64) + "@" + "b".repeat(63) + "." + "c".repeat(63) + "." + "d".repeat(57) + ".com";
test("subject, email and message at their maximum lengths are accepted", async t => {
  assert.equal(maxEmail.length, 254);
  const result = await submit(t, { subject: "s".repeat(255), email: maxEmail, message: "m".repeat(5000) });
  assert.equal(result.status, 201);
  assert.equal(result.calls.length, 1);
});

for (const [label, fields] of [
  ["missing subject", { subject: undefined }],
  ["blank message", { message: "   " }],
  ["invalid email", { email: "invalid" }],
  ["numeric subject", { subject: 123 }],
  ["array email", { email: [valid.email] }],
  ["object message", { message: {} }],
  ["null message", { message: null }],
  ["256-character subject", { subject: "s".repeat(256) }],
  ["255-character email", { email: maxEmail + "a" }],
  ["5001-character message", { message: "m".repeat(5001) }],
]) {
  test(label + " returns 400 without a database call", async t => {
    const result = await submit(t, { ...valid, ...fields });
    assert.equal(result.status, 400);
    assert.equal(typeof result.json.error, "string");
    assert.equal(result.calls.length, 0);
  });
}

test("database failure returns a generic error and logs only the event", async t => {
  const log = t.mock.method(console, "error", () => {});
  const result = await submit(t, valid, true);
  assert.equal(result.status, 500);
  assert.deepEqual(result.json, { error: "Contactformulier opslaan mislukt." });
  assert.deepEqual(log.mock.calls.map(call => call.arguments), [["contact_insert_failed"]]);
});
