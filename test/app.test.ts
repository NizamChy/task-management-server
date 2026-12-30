import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { test, type TestContext } from "node:test";
import { createApp } from "../src/app";
import { fakeCollection } from "./fakeCollection";

const people = {
  alice: { uid: "u1", email: "alice@example.test", emailVerified: true },
  bob: { uid: "u2", email: "bob@example.test", emailVerified: true },
  // Registered with Alice's address without proving it.
  impostor: { uid: "u3", email: "alice@example.test", emailVerified: false },
  nameless: { uid: "u4", emailVerified: false },
};
type Person = keyof typeof people;

const report = {
  title: "Write report",
  description: "Two pages",
  deadline: "2026-01-31T18:30",
  priority: "high",
};
const UNKNOWN_ID = "653507b10b38dacbb5184022";

async function start(t: TestContext) {
  const db = { tasks: fakeCollection(), limits: fakeCollection() };
  const app = createApp({
    ...db,
    ping: async () => 1,
    verifyToken: async (token) => {
      const user = people[token as Person];
      if (!user) throw new Error("bad token");
      return user;
    },
  });
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const call = async (method: string, path: string, as?: string, body?: unknown, headers = {}) => {
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(as && { authorization: `Bearer ${as}` }),
        ...(body !== undefined && { "content-type": "application/json" }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return {
      status: response.status,
      headers: response.headers,
      body: text.startsWith("{") ? JSON.parse(text) : text,
    };
  };
  const add = async (who: Person, extra = {}) =>
    (await call("POST", "/tasks", who, { ...report, ...extra })).body._id as string;
  const addOld = async (extra = {}) =>
    String(
      (
        await db.tasks.insertOne({
          ...report,
          userEmail: "alice@example.test",
          userPhotoURL: "x",
          timestamp: "2023-12-24T10:00:00.000Z",
          ...extra,
        })
      ).insertedId,
    );
  return { db, call, add, addOld };
}

test("visitors and forged tokens are refused everywhere", async (t) => {
  const { db, call, addOld } = await start(t);
  const id = await addOld();
  for (const who of [undefined, "forged", "nameless"]) {
    for (const [method, path] of [
      ["GET", "/tasks"],
      ["POST", "/tasks"],
      ["PUT", `/tasks/${id}`],
      ["PATCH", `/tasks/${id}/status`],
      ["DELETE", `/tasks/${id}`],
    ]) {
      assert.equal((await call(method, path, who)).status, 401, `${method} ${path} as ${who}`);
    }
  }
  assert.equal(db.tasks.docs.length, 1);
});

test("the open addresses of the first version are gone", async (t) => {
  const { call, addOld } = await start(t);
  const id = await addOld();
  assert.equal((await call("GET", "/task")).status, 404);
  assert.equal((await call("DELETE", `/task/${id}`)).status, 404);
});

test("a new task starts in to-do and hides nothing private in the answer", async (t) => {
  const { call } = await start(t);
  const { status, body } = await call("POST", "/tasks", "alice", {
    ...report,
    uid: "u2",
    userEmail: "x@y.z",
  });
  assert.equal(status, 201);
  assert.deepEqual(body, { ...report, _id: body._id, status: "todo" });
  assert.deepEqual((await call("GET", "/tasks", "alice")).body, { tasks: [body], hasUnclaimed: false });
  assert.deepEqual((await call("GET", "/tasks", "bob")).body.tasks, []);
});

test("nobody can touch another person's task", async (t) => {
  const { db, call, add } = await start(t);
  const id = await add("alice");
  assert.equal((await call("PUT", `/tasks/${id}`, "bob", { ...report, title: "Mine" })).status, 404);
  assert.equal((await call("PATCH", `/tasks/${id}/status`, "bob", { status: "completed" })).status, 404);
  assert.equal((await call("DELETE", `/tasks/${id}`, "bob")).status, 404);
  assert.equal(db.tasks.docs[0].title, report.title);
  assert.equal(db.tasks.docs[0].status, "todo");
});

test("moving a task is saved, and editing it does not move it back", async (t) => {
  const { call, add } = await start(t);
  const id = await add("alice");
  assert.equal(
    (await call("PATCH", `/tasks/${id}/status`, "alice", { status: "ongoing" })).body.status,
    "ongoing",
  );
  const edited = await call("PUT", `/tasks/${id}`, "alice", { ...report, title: "Longer report" });
  assert.equal(edited.body.title, "Longer report");
  assert.equal(edited.body.status, "ongoing");
});

test("a task can be deleted once", async (t) => {
  const { db, call, add } = await start(t);
  const id = await add("alice");
  assert.equal((await call("DELETE", `/tasks/${id}`, "alice")).status, 204);
  assert.equal(db.tasks.docs.length, 0);
  assert.equal((await call("DELETE", `/tasks/${id}`, "alice")).status, 404);
});

test("old tasks belong to the verified owner of the email", async (t) => {
  const { db, call, addOld } = await start(t);
  const id = await addOld({ deadline: undefined });
  const { body } = await call("GET", "/tasks", "alice");
  assert.deepEqual(body.tasks, [{ ...report, _id: id, deadline: "", status: "todo" }]);

  const seen = await call("GET", "/tasks", "impostor");
  assert.deepEqual(seen.body, { tasks: [], hasUnclaimed: true });
  assert.equal((await call("DELETE", `/tasks/${id}`, "impostor")).status, 404);
  assert.deepEqual((await call("GET", "/tasks", "bob")).body, { tasks: [], hasUnclaimed: false });

  await call("PATCH", `/tasks/${id}/status`, "alice", { status: "completed" });
  assert.equal(db.tasks.docs[0].uid, "u1");
  assert.equal((await call("GET", "/tasks", "impostor")).body.hasUnclaimed, false);
});

test("only the title and priority are required", async (t) => {
  const { call } = await start(t);
  const { status, body } = await call("POST", "/tasks", "alice", { title: " Call home ", priority: "low" });
  assert.equal(status, 201);
  assert.equal(body.title, "Call home");
  assert.equal(body.deadline, "");
});

test("bad input is refused with a reason", async (t) => {
  const { db, call, add } = await start(t);
  for (const wrong of [
    { title: "  " },
    { title: "x".repeat(121) },
    { title: { $ne: "" } },
    { deadline: "tomorrow" },
    { priority: "urgent" },
    { status: "done" },
    { description: "x".repeat(2001) },
  ]) {
    const { status, body } = await call("POST", "/tasks", "alice", { ...report, ...wrong });
    assert.equal(status, 400, JSON.stringify(wrong).slice(0, 40));
    assert.ok(body.message);
  }
  assert.equal(db.tasks.docs.length, 0);
  const id = await add("alice");
  assert.equal((await call("PATCH", `/tasks/${id}/status`, "alice", { status: "gone" })).status, 400);
  assert.equal((await call("DELETE", "/tasks/abc", "alice")).status, 400);
  assert.equal((await call("DELETE", `/tasks/${UNKNOWN_ID}`, "alice")).status, 404);
});

test("writes are limited per person", async (t) => {
  // A fixed clock, so the test cannot straddle two windows.
  t.mock.method(Date, "now", () => 1_800_000_000_000);
  const { call } = await start(t);
  for (let i = 0; i < 60; i++) await call("POST", "/tasks", "alice", report);
  assert.equal((await call("POST", "/tasks", "alice", report)).status, 429);
  assert.equal((await call("POST", "/tasks", "bob", report)).status, 201);
});

test("only the site itself may call from a browser", async (t) => {
  const { call } = await start(t);
  const from = async (origin: string) =>
    (await call("GET", "/", undefined, undefined, { origin })).headers.get("access-control-allow-origin");
  assert.equal(await from("https://task-in.web.app"), "https://task-in.web.app");
  assert.equal(await from("https://evil.example"), null);
});

test("the health check reads the database", async (t) => {
  const { call } = await start(t);
  assert.deepEqual((await call("GET", "/health")).body, { ok: true });
});
