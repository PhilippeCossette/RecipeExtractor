import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { after, before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { eq, gt, like } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { createApp } from "../src/app.js";
import { config } from "../src/config/index.js";
import { setDb } from "../src/db/index.js";
import * as schema from "../src/db/schema/index.js";
import { setAnthropicClient } from "../src/services/ai/anthropicClient.js";
import { resetDemoLimits } from "../src/controllers/demo.controller.js";
import { DEMO_EMAIL_DOMAIN } from "../src/services/demo/index.js";

// The spending caps on the AI routes, and "Try the demo" accounts. Real Better Auth + migrations on PGlite, fake Claude.

config.costLog.file = null; // no logs/costs.jsonl from tests
config.costLog.enabled = false;
config.auth.secret = "test-secret-test-secret-test-secret-123";
config.ai.enabled = true;
setAnthropicClient({
  beta: {
    messages: {
      parse: async () => ({
        stop_reason: "end_turn",
        model: "claude-opus-5-5",
        usage: { input_tokens: 2000, output_tokens: 1000 }, // $0.008 + $0.02 = $0.028
        parsed_output: {
          isRecipe: true, title: "Eggs", description: null, servings: 1, yield: null,
          prepMinutes: null, cookMinutes: 3, totalMinutes: null,
          ingredients: ["2 eggs", "1 tbsp butter"], instructions: ["Scramble."], tips: [],
        },
      }),
    },
  },
});

let server;
let base;
let pg;
let db;

before(async () => {
  pg = new PGlite();
  for (const file of readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort()) {
    for (const statement of readFileSync(`drizzle/${file}`, "utf8").split("--> statement-breakpoint")) {
      if (statement.trim()) await pg.exec(statement);
    }
  }
  db = drizzle({ client: pg, schema });
  setDb(db);
  server = createApp().listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  config.auth.baseUrl = base;
});
after(async () => {
  server.close();
  await pg.close();
});

const jars = {};
const call = async (who, path, { method = "GET", body } = {}) => {
  const headers = { origin: "http://localhost:3001" };
  if (jars[who]) headers.cookie = jars[who];
  if (body) headers["content-type"] = "application/json";
  const res = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const setCookies = res.headers.getSetCookie();
  if (setCookies.length) jars[who] = setCookies.map((c) => c.split(";")[0]).join("; ");
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
};
const signUp = (who, email) =>
  call(who, "/api/auth/sign-up/email", { method: "POST", body: { name: who, email, password: "a-long-password" } });

const waitForRows = async (n) => {
  for (let i = 0; i < 50; i++) {
    const rows = await db.select().from(schema.apiRequest).where(gt(schema.apiRequest.totalUsd, 0));
    if (rows.length >= n) return rows;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error("cost rows were not saved");
};


const readCaption = (who) => call(who, "/tiktok", { method: "POST", body: { caption: "best eggs ever 2 eggs + butter 3 min" } });

test("the AI routes need sign-in", async () => {
  const res = await readCaption("nobody");
  assert.equal(res.status, 401);
  assert.match(res.body.error, /Sign in/);
});

test("each account gets a daily number of paid AI reads", async () => {
  config.limits.aiPerDay = 2;
  await signUp("cook", "cook@example.com");
  assert.equal((await readCaption("cook")).status, 200);
  assert.equal((await readCaption("cook")).status, 200);
  await waitForRows(2);
  const third = await readCaption("cook");
  assert.equal(third.status, 429);
  assert.match(third.body.error, /today's 2 AI recipe reads/);
  // Writing a recipe yourself costs nothing and still works
  const manual = await call("cook", "/recipes/manual", {
    method: "POST",
    body: { recipe: { title: "Toast", timesMinutes: { prep: 1, cook: 2, total: 3 }, ingredients: ["bread"], instructions: [{ text: "Toast it." }] } },
  });
  assert.equal(manual.status, 201);
});

test("Try the demo signs in to a new account filled with sample recipes", async () => {
  resetDemoLimits();
  const res = await call("demo1", "/demo", { method: "POST" });
  assert.equal(res.status, 201);
  const me = await call("demo1", "/me");
  assert.equal(me.status, 200);
  assert.ok(me.body.user.email.endsWith(`@${DEMO_EMAIL_DOMAIN}`));
  assert.equal(me.body.user.isDemo, true);

  const recipes = await call("demo1", "/recipes");
  assert.equal(recipes.body.recipes.length, 4);
  const lists = await call("demo1", "/lists");
  assert.deepEqual(lists.body.lists.map((l) => l.name), ["Weeknight dinners"]);
  const cart = await call("demo1", "/cart");
  assert.equal(cart.body.cart.recipes.length, 2);

  // Each visitor gets their own account
  await call("demo2", "/demo", { method: "POST" });
  assert.notEqual((await call("demo2", "/me")).body.user.id, me.body.user.id);
});

test("demo accounts get a small AI cap", async () => {
  config.demo.aiPerDay = 1;
  assert.equal((await readCaption("demo1")).status, 200);
  await waitForRows(3);
  const next = await readCaption("demo1");
  assert.equal(next.status, 429);
  assert.match(next.body.error, /demo can read 1 recipes/);
});

test("too many demos from one visitor are refused", async () => {
  resetDemoLimits();
  config.demo.perIpPerHour = 1;
  config.trustProxy = 1; // the per-visitor cap only applies when the API knows the visitor's address
  assert.equal((await call("demo3", "/demo", { method: "POST" })).status, 201);
  const again = await call("demo4", "/demo", { method: "POST" });
  assert.equal(again.status, 429);
  assert.match(again.body.error, /started a few demos/);
  config.demo.perIpPerHour = 3;
  config.trustProxy = 0;
});

test("old demo accounts are deleted, with their recipes", async () => {
  resetDemoLimits();
  const demoUsers = like(schema.user.email, `%@${DEMO_EMAIL_DOMAIN}`);
  const before = await db.select().from(schema.user).where(demoUsers);
  await db.update(schema.user).set({ createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) }).where(demoUsers);
  await db.update(schema.household).set({ createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) });

  await call("demo5", "/demo", { method: "POST" });
  const left = await db.select().from(schema.user).where(demoUsers);
  assert.equal(left.length, 1);
  assert.ok(!before.some((u) => u.id === left[0].id));
  assert.equal((await call("demo1", "/me")).status, 401);
  // Only the new demo's recipes are left (plus the cook's own)
  const recipes = await db.select().from(schema.recipe);
  assert.equal(recipes.filter((r) => r.userId === left[0].id).length, 4);
  assert.equal(recipes.length, 5);
});

test("with a template account, demos start with a copy of its recipes and lists", async () => {
  resetDemoLimits();
  const [cook] = await db.select().from(schema.user).where(eq(schema.user.email, "cook@example.com"));
  await call("cook", "/lists", { method: "POST", body: { name: "Breakfast" } });
  config.demo.templateEmail = "cook@example.com";

  await call("demo6", "/demo", { method: "POST" });
  const recipes = (await call("demo6", "/recipes")).body.recipes;
  assert.deepEqual(recipes.map((r) => r.title), ["Toast"]);
  assert.deepEqual((await call("demo6", "/lists")).body.lists.map((l) => l.name), ["Breakfast"]);
  // A copy: changing it leaves the template alone
  await call("demo6", `/recipes/${recipes[0].id}`, { method: "DELETE" });
  assert.equal((await db.select().from(schema.recipe).where(eq(schema.recipe.userId, cook.id))).length, 1);
  config.demo.templateEmail = null;
});
