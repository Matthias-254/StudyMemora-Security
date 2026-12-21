import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import { flashcardGeneration } from "../src/services/flashcardGeneration.js";
import { generateFlashcardsFromText } from "../src/services/ai.service.js";

const cards = [{ question: "Waar staat SCA voor?", answer: "Software Composition Analysis" }];
const valid = { text: "VRAAG: Waar staat SCA voor? ANTWOORD: Software Composition Analysis" };

async function setup(t, generate = async () => cards) {
  const calls = [];
  const app = express();
  app.use(express.json());
  app.post("/api/ai/generate-flashcards", ...flashcardGeneration(text => {
    calls.push(text);
    return generate(text);
  }));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port + "/api/ai/generate-flashcards";
  const send = body => fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { send, calls };
}

for (const [label, body, expected] of [
  ["missing text", {}, 400],
  ["null", { text: null }, 400],
  ["number", { text: 123 }, 400],
  ["array", { text: [valid.text] }, 400],
  ["object", { text: { content: valid.text } }, 400],
  ["empty", { text: "" }, 400],
  ["whitespace", { text: " ".repeat(45) }, 400],
  ["under 30 after normalization", { text: "a".repeat(27) + "     b" }, 400],
  ["50001 characters", { text: "x".repeat(50001) }, 413],
]) {
  test(label + " is rejected before generation", async t => {
    const { send, calls } = await setup(t);
    const res = await send(body);
    assert.equal(res.status, expected);
    assert.equal(typeof (await res.json()).error, "string");
    assert.equal(calls.length, 0);
  });
}

for (const length of [30, 50000]) {
  test(length + " characters accepted", async t => {
    const { send, calls } = await setup(t);
    const text = "a".repeat(length);
    const res = await send({ text });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { flashcards: cards });
    assert.deepEqual(calls, [text]);
  });
}

test("prewritten cards beyond 3500 characters work without Ollama", async t => {
  const { send } = await setup(t, generateFlashcardsFromText);
  const res = await send({ text: "Introduction ".repeat(300) + valid.text });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { flashcards: cards });
});

test("internal generation errors are hidden from response and logs", async t => {
  const log = t.mock.method(console, "error", () => {});
  const { send } = await setup(t, () => { throw new Error("private detail"); });
  const res = await send(valid);
  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { error: "Flashcards genereren mislukt." });
  assert.deepEqual(log.mock.calls.map(c => c.arguments), [["flashcard_generation_failed"]]);
});

test("invalid attempts count and request eleven never reaches generation", async t => {
  const { send, calls } = await setup(t);
  assert.equal((await send({})).status, 400);
  for (let i = 0; i < 9; i++) assert.equal((await send(valid)).status, 200);
  const res = await send(valid);
  assert.equal(res.status, 429);
  assert.ok(Number(res.headers.get("retry-after")) > 0);
  assert.equal(calls.length, 9);
});
