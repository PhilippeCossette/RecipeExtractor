import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { after, before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { createApp } from "../src/app.js";
import { config } from "../src/config/index.js";
import { setDb } from "../src/db/index.js";
import * as schema from "../src/db/schema/index.js";
import { setAnthropicClient } from "../src/services/ai/anthropicClient.js";
import { combineQuantities, ingredientKey } from "../src/services/cart/index.js";

// The household shopping cart, on the real migrations (in-memory Postgres) with real Better Auth.

config.costLog.enabled = false;
config.auth.secret = "test-secret-test-secret-test-secret-123";
const aiWasEnabled = config.ai.enabled;
config.ai.enabled = false; // the AI test turns it on with a fake client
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
  setAnthropicClient(null);
  config.ai.enabled = aiWasEnabled;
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
const saveRecipe = async (who, title, ingredients) =>
  (
    await call(who, "/recipes", {
      method: "POST",
      body: { recipe: { found: true, platform: "website", title, sourceUrl: `https://site.com/${who}/${title}`, ingredients } },
    })
  ).body.recipe.id;
const cartOf = async (who) => (await call(who, "/cart")).body.cart;
const item = (cart, key) => cart.items.find((i) => i.key === key);

test("rules: same ingredient written differently gets one key", () => {
  assert.equal(ingredientKey("Fresh Tomatoes"), "tomato");
  assert.equal(ingredientKey("extra-virgin olive oil"), "olive oil");
  assert.equal(ingredientKey("huile d’olive"), "olive oil");
  assert.equal(ingredientKey("scallions"), ingredientKey("green onions"));
  assert.equal(ingredientKey("oignons verts"), "green onion");
  assert.equal(ingredientKey("all-purpose flour"), ingredientKey("farine tout usage"));
  assert.equal(ingredientKey("Gousses d’ail"), "garlic");
  assert.equal(ingredientKey("large eggs"), ingredientKey("oeufs"));
  // Bought separately: stay apart
  assert.notEqual(ingredientKey("brown sugar"), ingredientKey("sugar"));
  assert.notEqual(ingredientKey("chicken thighs"), ingredientKey("chicken breasts"));
  // Not plurals
  assert.equal(ingredientKey("asparagus"), "asparagus");
  assert.equal(ingredientKey("molasses"), "molasses");
});

test("totals: same family adds up, different families stay apart", () => {
  assert.deepEqual(combineQuantities([{ quantity: 2, unit: "tablespoon" }, { quantity: 1, unit: "tablespoon" }]), [
    { quantity: 3, unit: "tablespoon" },
  ]);
  // 1 tbsp + 3 tsp = 2 tbsp
  assert.deepEqual(combineQuantities([{ quantity: 1, unit: "tablespoon" }, { quantity: 3, unit: "teaspoon" }]), [
    { quantity: 2, unit: "tablespoon" },
  ]);
  assert.deepEqual(combineQuantities([{ quantity: 500, unit: "gram" }, { quantity: 1, unit: "kilogram" }]), [
    { quantity: 1.5, unit: "kilogram" },
  ]);
  assert.deepEqual(combineQuantities([{ quantity: 2, unit: null }, { quantity: 3, unit: null }]), [{ quantity: 5, unit: null }]);
  assert.deepEqual(
    combineQuantities([{ quantity: 2, unit: "cup" }, { quantity: 200, unit: "gram" }, { quantity: null, unit: null }]),
    [
      { quantity: 2, unit: "cup" },
      { quantity: 200, unit: "gram" },
    ],
  );
  // A range counts as its top
  assert.deepEqual(combineQuantities([{ quantity: 2, quantityMax: 3, unit: "clove" }]), [{ quantity: 3, unit: "clove" }]);
});

test("the cart merges ingredients across recipes and says where each part goes", async () => {
  await signUp("alice");
  const focaccia = await saveRecipe("alice", "Focaccia", ["2 tbsp olive oil", "500 g all-purpose flour", "1 tsp salt"]);
  const pasta = await saveRecipe("alice", "Pasta", [
    "1 c. à soupe d'huile d'olive",
    "3 scallions",
    "200 g farine tout usage",
    "salt to taste",
  ]);

  const empty = await cartOf("alice");
  assert.equal(empty.household.role, "owner");
  assert.deepEqual(empty.household.people.map((p) => p.name), ["alice"]);
  assert.deepEqual(empty.items, []);

  assert.equal((await call("alice", `/cart/recipes/${focaccia}`, { method: "PUT" })).status, 204);
  assert.equal((await call("alice", `/cart/recipes/${pasta}`, { method: "PUT" })).status, 204);
  assert.equal((await call("alice", `/cart/recipes/${pasta}`, { method: "PUT" })).status, 204); // twice is fine

  const cart = await cartOf("alice");
  assert.deepEqual(cart.recipes.map((r) => r.title), ["Focaccia", "Pasta"]);

  const oil = item(cart, "olive oil");
  assert.deepEqual(oil.totals, [{ quantity: 3, unit: "tablespoon" }]);
  assert.deepEqual(
    oil.uses.map((u) => [u.quantity, u.unit, u.recipeTitle]),
    [
      [2, "tablespoon", "Focaccia"],
      [1, "tablespoon", "Pasta"],
    ],
  );
  assert.equal(oil.name, "olive oil");
  assert.deepEqual(item(cart, "flour").totals, [{ quantity: 700, unit: "gram" }]);
  assert.deepEqual(item(cart, "green onion").totals, [{ quantity: 3, unit: null }]);
  // "to taste" is listed where it's used, without adding to the total
  const salt = item(cart, "salt");
  assert.deepEqual(salt.totals, [{ quantity: 1, unit: "teaspoon" }]);
  assert.equal(salt.uses.length, 2);

  // Tick, untick
  await call("alice", "/cart/checks", { method: "PUT", body: { key: "flour", checked: true } });
  assert.equal(item(await cartOf("alice"), "flour").checked, true);
  await call("alice", "/cart/checks", { method: "PUT", body: { key: "flour", checked: false } });
  assert.equal(item(await cartOf("alice"), "flour").checked, false);

  // Taking a recipe out takes its ingredients out
  await call("alice", `/cart/recipes/${pasta}`, { method: "DELETE" });
  const after = await cartOf("alice");
  assert.equal(item(after, "green onion"), undefined);
  assert.deepEqual(item(after, "olive oil").totals, [{ quantity: 2, unit: "tablespoon" }]);
});

test("only recipes you can open go in your cart", async () => {
  await signUp("mallory");
  const secret = await saveRecipe("alice", "Secret", ["1 secret"]);
  assert.equal((await call("mallory", `/cart/recipes/${secret}`, { method: "PUT" })).status, 404);
  assert.equal((await call("mallory", "/cart/recipes/not-a-uuid", { method: "PUT" })).status, 400);
});

test("family joins the household through its link and shares the cart", async () => {
  await signUp("bob");
  // Bob had his own cart before joining: it comes along
  const soup = await saveRecipe("bob", "Soup", ["2 carrots", "1 onion"]);
  await call("bob", `/cart/recipes/${soup}`, { method: "PUT" });

  const { token } = (await call("alice", "/household/invite", { method: "POST" })).body.invite;
  assert.match(token, /^[A-Za-z0-9_-]{22}$/);
  assert.equal((await call("alice", "/household/invite", { method: "POST" })).body.invite.token, token); // same link

  const preview = (await call("bob", `/household-invites/${token}`)).body.invite;
  assert.equal(preview.joined, false);
  assert.deepEqual(preview.people.map((p) => p.name), ["alice"]);

  assert.equal((await call("bob", `/household-invites/${token}/accept`, { method: "POST" })).status, 200);
  const shared = await cartOf("bob");
  assert.deepEqual(shared.household.people.map((p) => [p.name, p.role]), [
    ["alice", "owner"],
    ["bob", "member"],
  ]);
  assert.deepEqual(shared.recipes.map((r) => r.title).sort(), ["Focaccia", "Soup"]);
  assert.ok(item(await cartOf("alice"), "carrot"), "alice sees bob's soup too");

  // Bob can open alice's recipe from the shared cart
  const focaccia = shared.recipes.find((r) => r.title === "Focaccia");
  const opened = await call("bob", `/recipes/${focaccia.id}`);
  assert.equal(opened.status, 200);
  assert.equal(opened.body.recipe.isMine, false);

  // Ticks are shared
  await call("bob", "/cart/checks", { method: "PUT", body: { key: "carrot", checked: true } });
  assert.equal(item(await cartOf("alice"), "carrot").checked, true);

  // Only the owner renames, removes people or turns the link off
  assert.equal((await call("bob", "/household", { method: "PATCH", body: { name: "Bob's" } })).status, 403);
  assert.equal((await call("bob", `/household/members/${ids.alice}`, { method: "DELETE" })).status, 403);
  assert.equal((await call("bob", "/household/invite", { method: "DELETE" })).status, 403);
  assert.equal((await call("alice", "/household", { method: "PATCH", body: { name: "The Smiths" } })).body.household.name, "The Smiths");

  // Bob leaves: he gets his own empty household, the shared cart stays with alice
  assert.equal((await call("bob", `/household/members/${ids.bob}`, { method: "DELETE" })).status, 204);
  const bobAlone = await cartOf("bob");
  assert.notEqual(bobAlone.household.id, shared.household.id);
  assert.deepEqual(bobAlone.recipes, []);
  assert.equal((await call("bob", `/recipes/${focaccia.id}`)).status, 404, "no more access to alice's recipe");
  assert.equal((await cartOf("alice")).recipes.length, 2);

  // Alone in a household: nothing to leave
  assert.equal((await call("bob", `/household/members/${ids.bob}`, { method: "DELETE" })).status, 400);

  // A turned-off link stops working
  await call("alice", "/household/invite", { method: "DELETE" });
  assert.equal((await call("bob", `/household-invites/${token}`)).status, 404);
  assert.equal((await call("bob", `/household-invites/${token}/accept`, { method: "POST" })).status, 404);
});

test("the owner leaving hands the household to the next person", async () => {
  await signUp("carol");
  await signUp("dave");
  const { token } = (await call("carol", "/household/invite", { method: "POST" })).body.invite;
  await call("dave", `/household-invites/${token}/accept`, { method: "POST" });
  assert.equal((await call("carol", `/household/members/${ids.carol}`, { method: "DELETE" })).status, 204);
  const daves = await cartOf("dave");
  assert.deepEqual(daves.household.people.map((p) => [p.name, p.role]), [["dave", "owner"]]);
});

test("the AI groups names the rules don't know, once per name", async () => {
  let calls = 0;
  setAnthropicClient({
    beta: {
      messages: {
        parse: async ({ messages }) => {
          calls++;
          const names = messages[0].content.split("NAMES:\n")[1].split("\n");
          const items = names.map((name) => ({ name, canonical: name === "tamari" ? "soy sauce" : name }));
          return { parsed_output: { items }, usage: { input_tokens: 10, output_tokens: 10 }, model: "claude-haiku-5-5" };
        },
      },
    },
  });
  config.ai.enabled = true;
  try {
    await signUp("erin");
    const a = await saveRecipe("erin", "Stir fry", ["2 tbsp tamari"]);
    const b = await saveRecipe("erin", "Noodles", ["1 tbsp soy sauce"]);
    await call("erin", `/cart/recipes/${a}`, { method: "PUT" });
    await call("erin", `/cart/recipes/${b}`, { method: "PUT" });
    const cart = await cartOf("erin");
    assert.deepEqual(item(cart, "soy sauce").totals, [{ quantity: 3, unit: "tablespoon" }]);
    assert.deepEqual(item(cart, "soy sauce").uses.map((u) => u.recipeTitle), ["Stir fry", "Noodles"]);

    // Already known: no new AI call
    const before = calls;
    const c = await saveRecipe("erin", "More stir fry", ["1 tsp tamari"]);
    await call("erin", `/cart/recipes/${c}`, { method: "PUT" });
    assert.equal(calls, before);
  } finally {
    config.ai.enabled = false;
    setAnthropicClient(null);
  }
});

test("delete several recipes at once: only your own, and they leave lists and the cart", async () => {
  await signUp("fay");
  await signUp("gus");
  const a = await saveRecipe("fay", "Tacos", ["2 tortillas"]);
  const b = await saveRecipe("fay", "Salsa", ["3 tomatoes"]);
  const keep = await saveRecipe("fay", "Keep me", ["1 lime"]);
  const notMine = await saveRecipe("gus", "Gus's stew", ["1 carrot"]);
  await call("fay", `/cart/recipes/${a}`, { method: "PUT" });
  const list = (await call("fay", "/lists", { method: "POST", body: { name: "Mexican" } })).body.list;
  await call("fay", `/lists/${list.id}/recipes/${b}`, { method: "PUT" });

  const res = await call("fay", "/recipes/delete", { method: "POST", body: { ids: [a, b, notMine] } });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.deleted.sort(), [a, b].sort());

  const left = (await call("fay", "/recipes")).body.recipes.map((r) => r.title);
  assert.deepEqual(left, ["Keep me"]);
  assert.equal((await call("gus", `/recipes/${notMine}`)).status, 200, "someone else's recipe is untouched");
  assert.deepEqual((await cartOf("fay")).recipes, []);
  assert.equal((await call("fay", `/lists/${list.id}`)).body.list.recipes.length, 0);
  void keep;

  assert.equal((await call("fay", "/recipes/delete", { method: "POST", body: { ids: [] } })).status, 400);
  assert.equal((await call("fay", "/recipes/delete", { method: "POST", body: { ids: ["nope"] } })).status, 400);
});
