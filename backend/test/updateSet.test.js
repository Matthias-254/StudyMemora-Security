import test from "node:test";
import assert from "node:assert/strict";
import { updateSet } from "../src/services/updateSet.js";

// Isolated control-flow tests. No MariaDB instance or credentials required.
function fixture({ row = { owner_id: 7 }, failInsert = false, failRollback = false } = {}) {
  const calls = [];
  const conn = {
    beginTransaction() { calls.push("begin"); },
    execute(sql, params) {
      calls.push(sql.split(" ")[0]);
      if (sql.startsWith("SELECT")) {
        assert.match(sql, /is_deleted = 0 FOR UPDATE$/);
        assert.deepEqual(params, [12]);
        return [[row].filter(Boolean)];
      }
      if (sql.startsWith("INSERT INTO schools")) return [{ insertId: 5 }];
      if (sql.startsWith("UPDATE")) {
        assert.deepEqual(params.slice(-4), [5, 2, 12, 7]);
        return [{ affectedRows: 0 }]; // Identical metadata is valid for an owner edit.
      }
      if (sql.startsWith("INSERT INTO flashcards") && failInsert && params[3] === 2) {
        throw new Error("simulated failure");
      }
      return [{}];
    },
    commit() { calls.push("commit"); },
    rollback() {
      calls.push("rollback");
      if (failRollback) throw new Error("rollback failed");
    },
    release() { calls.push("release"); },
    destroy() { calls.push("destroy"); }
  };
  const pool = { getConnection() { calls.push("get"); return conn; } };
  const req = {
    setId: "12", userId: 7,
    body: { title: "Test", school: "Test School", visibility: "private",
      cards: [{ question: "A", answer: "1" }, { question: "B", answer: "2" }] }
  };
  const res = {
    code: 200,
    status(code) { this.code = code; return this; },
    json(data) { this.data = data; }
  };
  return { calls, req, res, run: () => updateSet(pool, req, res) };
}

test("owner edit commits both cards together", async () => {
  const f = fixture();
  await f.run();
  assert.equal(f.res.code, 200);
  assert.deepEqual(f.calls, ["get", "begin", "SELECT", "INSERT", "UPDATE", "DELETE",
    "INSERT", "INSERT", "commit", "release"]);
});

for (const [label, row, code] of [
  ["non-owner", { owner_id: 8 }, 403], ["missing or deleted set", null, 404]
]) {
  test(label + " causes no writes", async () => {
    const f = fixture({ row });
    await f.run();
    assert.equal(f.res.code, code);
    assert.deepEqual(f.calls, ["get", "begin", "SELECT", "rollback", "release"]);
  });
}

test("incomplete cards are rejected before database access", async () => {
  const f = fixture();
  f.req.body.cards[0].answer = " ";
  await f.run();
  assert.equal(f.res.code, 400);
  assert.deepEqual(f.calls, []);
});

for (const failRollback of [false, true]) {
  test(failRollback ? "rollback failure discards connection" : "second card failure rolls back",
    async t => {
      const log = t.mock.method(console, "error", () => {});
      const f = fixture({ failInsert: true, failRollback });
      await f.run();
      assert.equal(f.res.code, 500);
      assert.deepEqual(f.calls, ["get", "begin", "SELECT", "INSERT", "UPDATE", "DELETE",
        "INSERT", "INSERT", "rollback", failRollback ? "destroy" : "release"]);
      assert.doesNotMatch(JSON.stringify(f.res.data), /simulated failure/);
      assert.deepEqual(log.mock.calls[0].arguments, ["flashcard_set_update_failed"]);
    });
}
