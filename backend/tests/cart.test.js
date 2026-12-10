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

test("'Always in the fridge' flags matching shopping-list items for the household", async () => {
  await signUp("fridgey");
  const omelette = await saveRecipe("fridgey", "Omelette", ["3 large eggs", "1 tbsp butter", "1 tomato"]);
  await call("fridgey", `/cart/recipes/${omelette}`, { method: "PUT" });

  // Written differently from the recipe: same key, so it matches
  assert.equal((await call("fridgey", "/cart/fridge", { method: "POST", body: { name: "Eggs" } })).status, 204);
  assert.equal((await call("fridgey", "/cart/fridge", { method: "POST", body: { name: "eggs" } })).status, 204); // twice is fine
  await call("fridgey", "/cart/fridge", { method: "POST", body: { name: "Butter" } });
  assert.equal((await call("fridgey", "/cart/fridge", { method: "POST", body: { name: "  " } })).status, 400);

  let cart = await cartOf("fridgey");
  assert.deepEqual(cart.fridge, [
    { key: "egg", name: "Eggs" },
    { key: "butter", name: "Butter" },
  ]);
  assert.equal(item(cart, "egg").inFridge, true);
  assert.equal(item(cart, "butter").inFridge, true);
  assert.equal(item(cart, "tomato").inFridge, false);

  await call("fridgey", "/cart/fridge/butter", { method: "DELETE" });
  cart = await cartOf("fridgey");
  assert.deepEqual(cart.fridge.map((f) => f.key), ["egg"]);
  assert.equal(item(cart, "butter").inFridge, false);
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

test("what others add to your cart and shared lists is new for you until you look", async () => {
  await signUp("hana");
  await signUp("ivo");
  const updatesOf = async (who) => (await call(who, "/me/updates")).body.updates;

  // Cart: ivo joins hana's household
  await cartOf("hana");
  const { token } = (await call("hana", "/household/invite", { method: "POST" })).body.invite;
  await call("ivo", `/household-invites/${token}/accept`, { method: "POST" });
  const curry = await saveRecipe("hana", "Curry", ["1 onion"]);
  await call("hana", `/cart/recipes/${curry}`, { method: "PUT" });

  assert.deepEqual(await updatesOf("hana"), { cart: 0, lists: 0 }, "what you add isn't new for you");
  assert.equal((await updatesOf("ivo")).cart, 1);
  assert.equal((await cartOf("ivo")).recipes[0].isNew, true);
  assert.equal((await cartOf("hana")).recipes[0].isNew, false);
  assert.equal((await call("ivo", "/cart/seen", { method: "POST" })).status, 204);
  assert.equal((await updatesOf("ivo")).cart, 0);
  assert.equal((await cartOf("ivo")).recipes[0].isNew, false);

  // Lists: ivo joins hana's list as an editor and adds a recipe
  const list = (await call("hana", "/lists", { method: "POST", body: { name: "Weeknights" } })).body.list;
  const invite = (await call("hana", `/lists/${list.id}/invite`, { method: "POST" })).body;
  await call("ivo", `/invites/${invite.token}/accept`, { method: "POST" });
  await call("hana", `/lists/${list.id}/members/${ids.ivo}`, { method: "PATCH", body: { role: "editor" } });
  const stew = await saveRecipe("ivo", "Stew", ["2 carrots"]);
  assert.equal((await call("ivo", `/lists/${list.id}/recipes/${stew}`, { method: "PUT" })).status, 201);

  assert.equal((await updatesOf("ivo")).lists, 0);
  assert.equal((await updatesOf("hana")).lists, 1);
  const mine = (await call("hana", "/lists")).body.lists.find((l) => l.id === list.id);
  assert.equal(mine.newCount, 1);
  const opened = (await call("hana", `/lists/${list.id}`)).body.list;
  assert.deepEqual(
    opened.recipes.map((r) => [r.title, r.isNew, r.addedBy]),
    [["Stew", true, "ivo"]],
  );

  assert.equal((await call("hana", `/lists/${list.id}/seen`, { method: "POST" })).status, 204);
  assert.equal((await updatesOf("hana")).lists, 0);
  assert.equal((await call("hana", `/lists/${list.id}`)).body.list.recipes[0].isNew, false);
  // Only people in the list can mark it
  await signUp("jo");
  assert.equal((await call("jo", `/lists/${list.id}/seen`, { method: "POST" })).status, 404);
});

test("write a recipe yourself, then fill in or fix your own recipes", async () => {
  await signUp("kim");
  await signUp("lou");
  const blank = { timesMinutes: { prep: null, cook: null, total: null }, ingredients: [], instructions: [] };

  assert.equal((await call("kim", "/recipes/manual", { method: "POST", body: { recipe: { ...blank, title: " " } } })).status, 400);
  const created = await call("kim", "/recipes/manual", {
    method: "POST",
    body: { recipe: { ...blank, title: "Grandma's pie", yield: "8" } },
  });
  assert.equal(created.status, 201);
  const pie = created.body.recipe;
  assert.equal(pie.title, "Grandma's pie");
  assert.equal(pie.sourceUrl, null);
  assert.deepEqual(pie.data.ingredients, []);
  assert.equal(pie.data.extractionMethod, "manual");
  // No link, so two recipes with the same name are two recipes
  const again = await call("kim", "/recipes/manual", { method: "POST", body: { recipe: { ...blank, title: "Grandma's pie" } } });
  assert.notEqual(again.body.recipe.id, pie.id);

  // Fill in what's missing: the rest stays
  const patched = await call("kim", `/recipes/${pie.id}`, {
    method: "PATCH",
    body: { recipe: { ingredients: ["2 cups flour", "1 cup butter"], timesMinutes: { prep: 20, cook: 45, total: 65 } } },
  });
  assert.equal(patched.status, 200);
  assert.deepEqual(patched.body.recipe.data.ingredients, ["2 cups flour", "1 cup butter"]);
  assert.equal(patched.body.recipe.data.yield, "8");
  assert.equal(patched.body.recipe.data.timesMinutes.cook, 45);
  const summary = (await call("kim", "/recipes")).body.recipes.find((r) => r.id === pie.id);
  assert.equal(summary.ingredientsCount, 2);

  // The cart reads the new ingredients
  await call("kim", `/cart/recipes/${pie.id}`, { method: "PUT" });
  assert.ok(item(await cartOf("kim"), "flour"));

  // Only your own
  assert.equal((await call("lou", `/recipes/${pie.id}`, { method: "PATCH", body: { recipe: { title: "Mine now" } } })).status, 404);
  assert.equal((await call("kim", `/recipes/${pie.id}`, { method: "PATCH", body: { recipe: { title: "" } } })).status, 400);
});

test("upload, replace and remove your own recipe's photo", async () => {
  await signUp("hal");
  await signUp("ivy");
  const id = await saveRecipe("hal", "Pie", ["1 crust"]);
  const put = (who, bytes) =>
    fetch(`${base}/recipes/${id}/image`, {
      method: "PUT",
      headers: { origin: "http://localhost:3001", cookie: jars[who], "content-type": "image/png" },
      body: bytes,
    });
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32, 1)]);
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32, 2)]);

  const first = await put("hal", png);
  assert.equal(first.status, 200);
  const firstPath = (await first.json()).recipe.image;
  assert.ok(firstPath.startsWith(`/recipes/${id}/image?v=`), firstPath);
  assert.match(firstPath, /\?v=\d+$/);
  let img = await fetch(base + firstPath);
  assert.equal(img.headers.get("content-type"), "image/png");
  assert.deepEqual(Buffer.from(await img.arrayBuffer()), png);

  // Replacing it gives a new address (browsers cache the old one) and the new bytes
  await new Promise((r) => setTimeout(r, 5));
  const secondPath = (await (await put("hal", jpeg)).json()).recipe.image;
  assert.notEqual(secondPath, firstPath);
  img = await fetch(base + secondPath);
  assert.equal(img.headers.get("content-type"), "image/jpeg");
  assert.equal((await call("hal", `/recipes/${id}`)).body.recipe.data.image, secondPath);

  // Not a photo, or not your recipe
  assert.equal((await put("hal", Buffer.from("<svg onload=alert(1)>"))).status, 400);
  assert.equal((await put("ivy", png)).status, 404);
  assert.equal((await call("ivy", `/recipes/${id}/image`, { method: "DELETE" })).status, 404);

  const removed = await call("hal", `/recipes/${id}/image`, { method: "DELETE" });
  assert.equal(removed.status, 200);
  assert.equal(removed.body.recipe.image, null);
  assert.equal((await fetch(`${base}/recipes/${id}/image`)).status, 404);
});

test("scan a recipe from photos: images go to Claude in order, nothing is saved", async () => {
  // Reuse an account (Better Auth limits how many sign-ups a test run can do in a few seconds)
  if (!jars.hal) await signUp("hal");
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 3)]);
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 4)]);
  let sent;
  let isRecipe = true;
  setAnthropicClient({
    beta: {
      messages: {
        parse: async (params) => {
          sent = params;
          return {
            stop_reason: "end_turn",
            model: "claude-opus-5-5",
            usage: { input_tokens: 10, output_tokens: 10 },
            parsed_output: {
              isRecipe, title: "Nana's scones", description: null, servings: null, yield: "8 scones",
              prepMinutes: 10, cookMinutes: 15, totalMinutes: null,
              ingredients: isRecipe ? ["2 cups flour", "1/2 cup butter"] : [], instructions: ["Mix.", "Bake."], tips: [],
            },
          };
        },
      },
    },
  });
  config.ai.enabled = true;
  const scan = (who, files) => {
    const form = new FormData();
    for (const [bytes, type] of files) form.append("photos", new Blob([bytes], { type }), "page.jpg");
    return fetch(`${base}/recipes/scan`, {
      method: "POST",
      headers: { origin: "http://localhost:3001", ...(jars[who] ? { cookie: jars[who] } : {}) },
      body: form,
    });
  };
  const savedBefore = (await call("hal", "/recipes")).body.recipes.length;
  try {
    const res = await scan("hal", [[jpeg, "image/jpeg"], [png, "image/png"]]);
    assert.equal(res.status, 200);
    const { recipe } = await res.json();
    assert.equal(recipe.title, "Nana's scones");
    assert.deepEqual(recipe.ingredients, ["2 cups flour", "1/2 cup butter"]);
    assert.equal(recipe.timesMinutes.total, 25);
    const blocks = sent.messages[0].content;
    assert.deepEqual(blocks.map((b) => b.type), ["image", "image", "text"]);
    assert.equal(blocks[0].source.media_type, "image/jpeg");
    assert.equal(blocks[1].source.media_type, "image/png", "the type comes from the bytes");
    assert.equal(Buffer.from(blocks[1].source.data, "base64").equals(png), true);
    assert.equal((await call("hal", "/recipes")).body.recipes.length, savedBefore, "scanning saves nothing");

    // Not a recipe, not a photo, no photos, too many, not signed in
    isRecipe = false;
    assert.equal((await scan("hal", [[jpeg, "image/jpeg"]])).status, 422);
    assert.equal((await scan("hal", [[Buffer.from("hello"), "image/jpeg"]])).status, 400);
    assert.equal((await scan("hal", [])).status, 400);
    assert.equal((await scan("hal", Array(5).fill([jpeg, "image/jpeg"]))).status, 400);
    assert.equal((await scan("nobody", [[jpeg, "image/jpeg"]])).status, 401);
  } finally {
    setAnthropicClient(null);
    config.ai.enabled = false;
  }
});

test("search recipes on the web: resumes a paused search, cleans links, caches, validates", async () => {
  if (!jars.hal) await signUp("hal");
  const requests = [];
  let results = [
    { title: "GF Pancakes", url: "https://site.com/gf-pancakes", siteName: "Site", description: "Fluffy.", totalMinutes: 20, matches: ["Gluten Free"] },
    { title: "Same again", url: "https://site.com/gf-pancakes/", siteName: "Site", description: "Dup.", totalMinutes: null, matches: [] },
    { title: "Bad link", url: "javascript:alert(1)", siteName: "x", description: "x", totalMinutes: null, matches: [] },
    { title: "Oat pancakes", url: "https://other.org/oat", siteName: "", description: "Oaty.", totalMinutes: 0, matches: [] },
  ];
  setAnthropicClient({
    beta: {
      messages: {
        create: async (params) => {
          requests.push(structuredClone(params));
          const usage = { input_tokens: 100, output_tokens: 50, server_tool_use: { web_search_requests: 1 } };
          // First call pauses mid-search, the resumed one answers with the tool
          if (requests.length === 1) {
            return { stop_reason: "pause_turn", model: "claude-opus-5-5", usage, content: [{ type: "server_tool_use", id: "s1", name: "web_search", input: {} }] };
          }
          return {
            stop_reason: "tool_use",
            model: "claude-opus-5-5",
            usage,
            content: [{ type: "tool_use", id: "t1", name: "show_results", input: { results } }],
          };
        },
      },
    },
  });
  config.ai.enabled = true;
  const search = (body) => call("hal", "/recipes/web-search", { method: "POST", body });
  try {
    const res = await search({ query: "pancakes", diets: ["gluten free"] });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.results.map((r) => r.title), ["GF Pancakes", "Oat pancakes"]);
    assert.equal(res.body.results[0].matches[0], "gluten free");
    assert.equal(res.body.results[1].siteName, "other.org", "a missing site name comes from the link");
    assert.equal(res.body.results[1].totalMinutes, null);
    assert.equal(requests.length, 2);
    assert.deepEqual(requests[1].messages.map((m) => m.role), ["user", "assistant"], "the paused turn is sent back");
    assert.match(requests[0].messages[0].content, /<keywords>pancakes<\/keywords>\s*<filters>gluten free<\/filters>/);
    assert.ok(requests[0].tools.some((t) => t.type === "web_search_20260209"));
    assert.ok(requests[0].tools.some((t) => t.name === "show_results" && t.strict));

    // Same search again (any case, any filter order): from the cache, no new AI call
    const again = await search({ query: " Pancakes ", diets: ["gluten free"] });
    assert.equal(again.body.cached, true);
    assert.equal(requests.length, 2);

    results = [];
    assert.equal((await search({ query: "nothing matches", diets: [] })).status, 422);
    assert.equal((await search({ query: "x", diets: [] })).status, 400, "too short");
    assert.equal((await search({ query: "soup", diets: ["keto-ish"] })).status, 400, "unknown filter");
    assert.equal((await call("nobody", "/recipes/web-search", { method: "POST", body: { query: "soup" } })).status, 401);
  } finally {
    setAnthropicClient(null);
    config.ai.enabled = false;
  }
});
