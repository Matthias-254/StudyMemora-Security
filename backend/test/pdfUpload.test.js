import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import { pdfUpload } from "../src/services/pdfUpload.js";

const max = 5 * 1024 * 1024;
async function setup(t, parse = async () => ({ text: "  Study notes  " })) {
  const app = express();
  let calls = 0;
  app.post("/pdf-to-text", ...pdfUpload(bytes => {
    calls++;
    assert.equal(bytes.constructor, Uint8Array);
    return parse(bytes);
  }));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, "listening");
  async function send({ name = "test.PDF", type = "application/pdf",
      data = "%PDF-1.4", field = "pdf", count = 1 } = {}) {
    const form = new FormData();
    for (let i = 0; i < count; i++) form.append(field, new Blob([data], { type }), name);
    return fetch("http://127.0.0.1:" + server.address().port + "/pdf-to-text",
      { method: "POST", body: form });
  }
  return { send, calls: () => calls };
}

test("accepts uppercase extension and exactly 5 MiB, preserves text response", async t => {
  const { send } = await setup(t);
  const data = Buffer.alloc(max);
  data.write("%PDF-1.4");
  const res = await send({ data });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { text: "Study notes" });
});

const oversizedPdf = Buffer.alloc(max + 1);
oversizedPdf.write("%PDF-1.4");

for (const [label, input, status] of [
  ["missing file", { count: 0 }, 400],
  ["unexpected field", { field: "other" }, 400],
  ["two files", { count: 2 }, 400],
  ["wrong extension", { name: "notes.txt" }, 415],
  ["wrong MIME type", { type: "text/plain" }, 415],
  ["missing PDF signature", { data: "Study notes" }, 415],
  ["empty file", { data: "" }, 415],
  ["one byte over 5 MiB with PDF header", { data: oversizedPdf }, 413],
  ["above the stream limit", { data: Buffer.alloc(max + 2) }, 413],
  ["over 5 MiB", { data: Buffer.alloc(max + 1) }, 413],
]) {
  test(label + " is rejected before parsing", async t => {
    const { send, calls } = await setup(t);
    const res = await send(input);
    assert.equal(res.status, status);
    assert.equal(typeof (await res.json()).error, "string");
    assert.equal(calls(), 0);
  });
}

test("parser errors do not expose internal details", async t => {
  const { send } = await setup(t, () => { throw new Error("private detail"); });
  const res = await send();
  assert.equal(res.status, 422);
  assert.deepEqual(await res.json(), { error: "PDF verwerken mislukt" });
});

test("blank text returns 400", async t => {
  const { send } = await setup(t, () => ({ text: " " }));
  assert.equal((await send()).status, 400);
});

test("eleventh request is rate limited before parsing", async t => {
  const { send, calls } = await setup(t);
  for (let i = 0; i < 10; i++) assert.equal((await send()).status, 200);
  const res = await send();
  assert.equal(res.status, 429);
  assert.ok(Number(res.headers.get("retry-after")) > 0);
  assert.equal(calls(), 10);
});
