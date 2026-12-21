import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import { securityEvents } from "../src/middleware/securityEvents.js";

async function setup(t, write) {
  const records = [];
  let time = 0;
  const app = express();
  app.use("/api", securityEvents({
    write: write ?? (line => records.push(JSON.parse(line))), now: () => time,
  }));
  app.use(express.json());
  app.post("/api/:area/:action", (req, res) => res.status(req.body.status).end());
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, "listening");
  async function send(status, path = "contact/test") {
    const url = "http://127.0.0.1:" + server.address().port + "/api/" + path;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer SECRET", Cookie: "sid=SECRET" },
      body: JSON.stringify({ status, password: "SECRET", email: "SECRET@example.org" }),
    });
    assert.equal(response.status, status);
  }
  return { records, send, advance: ms => { time += ms; } };
}

for (const [status, event] of [[400,"request_rejected"], [401,"unauthorized"],
  [403,"forbidden"], [413,"request_rejected"], [415,"request_rejected"],
  [422,"request_rejected"], [429,"rate_limited"], [500,"api_error"]]) {
  test("classifies HTTP " + status + " and preserves response", async t => {
    const { send, records } = await setup(t);
    await send(status);
    assert.equal(records.length, 1);
    assert.equal(records[0].event, event);
    assert.equal(records[0].status, status);
    assert.equal(records[0].area, "contact");
  });
}

test("login failures are distinguished from other authentication failures", async t => {
  const { send, records } = await setup(t);
  await send(401, "auth/login");
  await send(403, "auth/login");
  await send(403, "auth/other");
  assert.deepEqual(records.map(r => r.event), ["login_failed", "login_failed", "forbidden"]);
});

test("no path values, query, credentials, cookies or body in output", async t => {
  const { send, records } = await setup(t);
  await send(400, "SECRET/SECRET?token=SECRET");
  assert.equal(records[0].area, "other");
  assert.doesNotMatch(JSON.stringify(records), /secret|example.org|bearer/i);
  assert.deepEqual(Object.keys(records[0]).sort(),
    ["area","event","level","method","requestId","status","timestamp"]);
});

test("successful requests produce no security event", async t => {
  const { send, records } = await setup(t);
  await send(200);
  assert.equal(records.length, 0);
});

test("one alert on fifth matching event, separate groups and reset after 60s", async t => {
  const { records, send, advance } = await setup(t);
  const alerts = () => records.filter(r => r.level === "alert");
  for (let i = 0; i < 4; i++) await send(400);
  await send(400, "ai/test");
  await send(429);
  assert.equal(alerts().length, 0);
  await send(400);
  assert.equal(alerts().length, 1);
  assert.equal(alerts()[0].sourceEvent, "request_rejected");
  await send(400);
  assert.equal(alerts().length, 1);
  advance(60000);
  for (let i = 0; i < 5; i++) await send(400);
  assert.equal(alerts().length, 2);
});

test("a throwing log sink leaves the response intact", async t => {
  const { send } = await setup(t, () => { throw new Error("offline"); });
  await send(403);
});
