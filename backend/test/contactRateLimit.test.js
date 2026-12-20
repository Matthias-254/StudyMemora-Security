import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import { contactPost } from "../src/services/contactPost.js";

const valid = { subject: "Study plan", email: "student@example.com", message: "Help please" };

async function setup(t) {
  const writes = [];
  const db = { async query(sql, params) { writes.push(params); } };
  const app = express();
  app.use(express.json());
  app.post("/api/contact", ...contactPost(db));
  app.get("/health", (req, res) => res.sendStatus(200));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port;
  const post = (body) => fetch(url + "/api/contact", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { post, writes, url };
}

test("five valid submissions succeed, sixth gets 429 with no extra write", async t => {
  const { post, writes } = await setup(t);
  for (let i = 0; i < 5; i++) {
    assert.equal((await post(valid)).status, 201);
  }
  const blocked = await post(valid);
  assert.equal(blocked.status, 429);
  assert.equal(writes.length, 5);
  assert.equal(typeof (await blocked.json()).error, "string");
  const retry = Number(blocked.headers.get("retry-after"));
  assert.ok(retry > 0 && retry <= 900);
  assert.match(blocked.headers.get("ratelimit-policy"), /^5;w=900$/);
});

test("invalid attempts count and blocked submissions never reach the database", async t => {
  const { post, writes } = await setup(t);
  for (let i = 0; i < 5; i++) {
    assert.equal((await post({})).status, 400);
  }
  assert.equal((await post(valid)).status, 429);
  assert.equal(writes.length, 0);
});

test("the contact limit leaves other routes available", async t => {
  const { post, url } = await setup(t);
  for (let i = 0; i < 5; i++) await post({});
  assert.equal((await post({})).status, 429);
  assert.equal((await fetch(url + "/health")).status, 200);
});
