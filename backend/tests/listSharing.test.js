import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { after, before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { createApp } from "../src/app.js";
import { config } from "../src/config/index.js";
import { setDb } from "../src/db/index.js";
import * as schema from "../src/db/schema/index.js";

// Sharing a list through its invite link, on the real migrations (in-memory Postgres) with real Better Auth.

config.costLog.enabled = false;
config.auth.secret = "test-secret-test-secret-test-secret-123";
let server;
let base;
let pg;

before(async () => {
  pg = new PGlite();
  for (const file of readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort()) {
    for (const statement of readFileSync(`drizzle/${file}`, "utf8").split("--> statement-breakpoint")) {
      if (statement.trim()) await pg.exec(statement);
    }
  }
  setDb(drizzle({ client: pg, schema }));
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
const ids = {};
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
const signUp = async (who) => {
  const res = await call(who, "/api/auth/sign-up/email", {
    method: "POST",
    body: { name: who, email: `${who}@example.com`, password: "a-long-password" },
  });
  ids[who] = res.body.user.id;
};
const saveRecipe = async (who, title) =>
  (await call(who, "/recipes", {
    method: "POST",
    body: { recipe: { found: true, platform: "website", title, sourceUrl: `https://site.com/${who}/${title}`, ingredients: ["1 thing"] } },
  })).body.recipe.id;

let listId;
let token;
let soup;

test("owner makes an invite link; others can't", async () => {
  await signUp("ana");
  await signUp("ben");
  await signUp("cy");
  listId = (await call("ana", "/lists", { method: "POST", body: { name: "Family" } })).body.list.id;
  soup = await saveRecipe("ana", "Soup");
  await call("ana", `/lists/${listId}/recipes/${soup}`, { method: "PUT" });

  const invite = await call("ana", `/lists/${listId}/invite`, { method: "POST" });
  assert.equal(invite.status, 200);
  token = invite.body.token;
  assert.match(token, /^[A-Za-z0-9_-]{22}$/);
  // Same link the second time
  assert.equal((await call("ana", `/lists/${listId}/invite`, { method: "POST" })).body.token, token);
  // The owner sees it on the list; nobody else can make one
  assert.equal((await call("ana", `/lists/${listId}`)).body.list.inviteToken, token);
  assert.equal((await call("ben", `/lists/${listId}/invite`, { method: "POST" })).status, 404);
});

test("opening the link shows the list, joining makes you a viewer", async () => {
  const preview = await call("ben", `/invites/${token}`);
  assert.equal(preview.status, 200);
  assert.equal(preview.body.invite.list.name, "Family");
  assert.equal(preview.body.invite.list.recipeCount, 1);
  assert.equal(preview.body.invite.owner.name, "ana");
  assert.equal(preview.body.invite.role, null);

  assert.equal((await call("ben", `/invites/${token}/accept`, { method: "POST" })).status, 201);
  assert.equal((await call("ben", `/invites/${token}/accept`, { method: "POST" })).status, 200); // again: nothing changes
  assert.equal((await call("ana", `/invites/${token}/accept`, { method: "POST" })).body.joined, false); // owner

  // It's on ben's Lists page, marked as shared
  const benLists = (await call("ben", "/lists")).body.lists;
  assert.deepEqual(benLists.map((l) => [l.name, l.role, l.ownerName, l.recipeCount]), [["Family", "viewer", "ana", 1]]);
  const anaLists = (await call("ana", "/lists")).body.lists;
  assert.deepEqual(anaLists.map((l) => [l.role, l.memberCount]), [["owner", 1]]);

  // ben sees the list and its people (no emails), but not the invite link
  const list = (await call("ben", `/lists/${listId}`)).body.list;
  assert.deepEqual(list.people.map((p) => [p.name, p.role]), [["ana", "owner"], ["ben", "viewer"]]);
  assert.equal(list.people[0].email, undefined);
  assert.equal(list.inviteToken, undefined);
  assert.deepEqual(list.permissions, { view: true, edit: false, manage: false, isOwner: false, role: "viewer" });
});

test("a viewer opens the list's recipes but can't change anything", async () => {
  const recipe = await call("ben", `/recipes/${soup}`);
  assert.equal(recipe.status, 200);
  assert.equal(recipe.body.recipe.isMine, false);
  assert.equal((await call("cy", `/recipes/${soup}`)).status, 404); // not in the list

  const benSoup = await saveRecipe("ben", "Stew");
  assert.equal((await call("ben", `/lists/${listId}/recipes/${benSoup}`, { method: "PUT" })).status, 404);
  assert.equal((await call("ben", `/lists/${listId}/recipes/${soup}`, { method: "DELETE" })).status, 404);
  assert.equal((await call("ben", `/lists/${listId}`, { method: "PATCH", body: { name: "Mine" } })).status, 404);
  assert.equal((await call("ben", `/lists/${listId}`, { method: "DELETE" })).status, 404);
  assert.equal((await call("ben", `/recipes/${soup}`, { method: "DELETE" })).status, 404); // not his recipe
});

test("an editor adds and removes recipes, but can't rename, delete or manage people", async () => {
  assert.equal(
    (await call("ben", `/lists/${listId}/members/${ids.ben}`, { method: "PATCH", body: { role: "editor" } })).status,
    404,
  ); // only the owner changes roles
  const made = await call("ana", `/lists/${listId}/members/${ids.ben}`, { method: "PATCH", body: { role: "editor" } });
  assert.equal(made.status, 200);
  assert.equal(made.body.member.role, "editor");
  assert.equal((await call("ana", `/lists/${listId}/members/${ids.ben}`, { method: "PATCH", body: { role: "boss" } })).status, 400);

  const stew = await saveRecipe("ben", "Stew 2");
  assert.equal((await call("ben", `/lists/${listId}/recipes/${stew}`, { method: "PUT" })).status, 201);
  // The owner can open the editor's recipe through the list
  assert.equal((await call("ana", `/recipes/${stew}`)).status, 200);
  // ben's "Save to list" ticks include the shared list he edits
  assert.deepEqual((await call("ben", `/recipes/${stew}`)).body.recipe.lists.map((l) => l.name), ["Family"]);

  assert.equal((await call("ben", `/lists/${listId}/recipes/${soup}`, { method: "DELETE" })).status, 204);
  assert.equal((await call("ben", `/lists/${listId}`, { method: "PATCH", body: { name: "Mine" } })).status, 404);
  assert.equal((await call("ben", `/lists/${listId}`, { method: "DELETE" })).status, 404);
  assert.equal((await call("ben", `/lists/${listId}/invite`, { method: "POST" })).status, 404);
});

test("turning the link off: it stops working, members stay; a new link is different", async () => {
  assert.equal((await call("ana", `/lists/${listId}/invite`, { method: "DELETE" })).status, 204);
  assert.equal((await call("cy", `/invites/${token}`)).status, 404);
  assert.equal((await call("cy", `/invites/${token}/accept`, { method: "POST" })).status, 404);
  assert.equal((await call("ben", `/lists/${listId}`)).status, 200);

  const fresh = (await call("ana", `/lists/${listId}/invite`, { method: "POST" })).body.token;
  assert.notEqual(fresh, token);
  token = fresh;
  assert.equal((await call("cy", "/invites/not-a-token")).status, 400);
});

test("members leave; the owner removes people but can't leave", async () => {
  await call("cy", `/invites/${token}/accept`, { method: "POST" });
  assert.equal((await call("cy", `/lists/${listId}/members/${ids.ben}`, { method: "DELETE" })).status, 404); // not hers to remove
  assert.equal((await call("cy", `/lists/${listId}/members/${ids.cy}`, { method: "DELETE" })).status, 204); // leaves
  assert.equal((await call("cy", `/lists/${listId}`)).status, 404);
  assert.deepEqual((await call("cy", "/lists")).body.lists, []);

  assert.equal((await call("ana", `/lists/${listId}/members/${ids.ana}`, { method: "DELETE" })).status, 400);
  assert.equal((await call("ana", `/lists/${listId}/members/${ids.ben}`, { method: "DELETE" })).status, 204);
  assert.equal((await call("ben", `/lists/${listId}`)).status, 404);
  // The recipe ben added stays in the list
  const list = (await call("ana", `/lists/${listId}`)).body.list;
  assert.deepEqual(list.recipes.map((r) => r.title), ["Stew 2"]);
});

test("deleting the list removes everyone from it", async () => {
  await call("cy", `/invites/${token}/accept`, { method: "POST" });
  assert.equal((await call("ana", `/lists/${listId}`, { method: "DELETE" })).status, 204);
  assert.deepEqual((await call("cy", "/lists")).body.lists, []);
});
