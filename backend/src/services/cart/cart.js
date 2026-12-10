import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";
import { parseIngredient } from "../ingredients/index.js";
import { getRecipe } from "../recipes/getRecipe.js";
import { learnCanonicalNames, lookupCanonicalNames } from "./canonicalNames.js";
import { combineQuantities } from "./combineQuantities.js";
import { cartSeenSince } from "../updates/updates.js";
import { ensureHousehold, getHousehold } from "./household.js";
import { ingredientKey } from "./ingredientKey.js";

/** Every ingredient line of a recipe, parsed (quantity, unit, name, notes). */
function ingredientsOf(data) {
  const lines = Array.isArray(data?.ingredients) ? data.ingredients : [];
  return lines.filter((line) => typeof line === "string" && line.trim()).map(parseIngredient);
}

/** The rule-made key of every ingredient in these recipes (what the AI pass is asked about). */
const keysOf = (recipes) => recipes.flatMap((r) => ingredientsOf(r.data).map((i) => ingredientKey(i.name)));

/** The recipes in a household's cart, oldest first, with their full data. */
async function cartRecipes(householdId) {
  const { cartRecipe, recipe, user } = schema;
  return getDb()
    .select({
      id: recipe.id,
      title: recipe.title,
      image: recipe.image,
      siteName: recipe.siteName,
      data: recipe.data,
      addedAt: cartRecipe.addedAt,
      addedById: cartRecipe.addedBy,
      addedByName: user.name,
    })
    .from(cartRecipe)
    .innerJoin(recipe, eq(recipe.id, cartRecipe.recipeId))
    .leftJoin(user, eq(user.id, cartRecipe.addedBy))
    .where(eq(cartRecipe.householdId, householdId))
    .orderBy(asc(cartRecipe.addedAt));
}

/**
 * The shopping list: one item per ingredient, shared across recipes even when they name it differently.
 * Each item has its totals ("3 tablespoon") and where each part is used ("1 tablespoon · Focaccia").
 * Items keep the order of the first recipe that needs them; ticked items are flagged, not removed,
 * and so are items the household always has (`fridgeKeys`, shared names like the items' keys).
 */
export function buildShoppingList(recipes, aliases, checkedKeys, fridgeKeys = new Set()) {
  const items = new Map();
  for (const recipe of recipes) {
    for (const ingredient of ingredientsOf(recipe.data)) {
      const ruleKey = ingredientKey(ingredient.name);
      const key = aliases.get(ruleKey) ?? ruleKey;
      let item = items.get(key);
      if (!item) {
        item = { key, names: [], uses: [] };
        items.set(key, item);
      }
      item.names.push(ingredient.name);
      item.uses.push({
        recipeId: recipe.id,
        recipeTitle: recipe.title,
        raw: ingredient.raw,
        quantity: ingredient.quantity,
        quantityMax: ingredient.quantityMax,
        unit: ingredient.unit,
        notes: ingredient.notes,
      });
    }
  }
  return [...items.values()].map(({ key, names, uses }) => ({
    key,
    // As the recipes write it (shortest version: "olive oil" over "extra-virgin olive oil")
    name: names.reduce((a, b) => (b.length < a.length ? b : a)).toLowerCase(),
    totals: combineQuantities(uses),
    uses,
    checked: checkedKeys.has(key),
    inFridge: fridgeKeys.has(key),
  }));
}

/** The household's "Always in the fridge" entries, oldest first. */
async function fridgeItems(householdId) {
  const { fridgeItem } = schema;
  return getDb()
    .select({ key: fridgeItem.key, name: fridgeItem.name })
    .from(fridgeItem)
    .where(eq(fridgeItem.householdId, householdId))
    .orderBy(asc(fridgeItem.addedAt));
}

/** GET /cart: the user's household (made on first use), the recipes in its cart and the shopping list. */
export async function getCart(userId) {
  const me = await ensureHousehold(userId);
  const [household, recipes, checks, fridge, seenSince] = await Promise.all([
    getHousehold(me.householdId),
    cartRecipes(me.householdId),
    getDb()
      .select({ itemKey: schema.cartCheck.itemKey })
      .from(schema.cartCheck)
      .where(eq(schema.cartCheck.householdId, me.householdId)),
    fridgeItems(me.householdId),
    cartSeenSince(userId),
  ]);
  const aliases = await lookupCanonicalNames([...keysOf(recipes), ...fridge.map((f) => f.key)]);
  // Same shared names as the shopping list, so "Eggs" in the fridge covers "2 large eggs"
  const fridgeKeys = new Set(fridge.map((f) => aliases.get(f.key) ?? f.key));
  return {
    household: { ...household, role: me.role },
    recipes: recipes.map((r) => ({
      id: r.id,
      title: r.title,
      image: r.image,
      siteName: r.siteName,
      addedAt: r.addedAt,
      addedBy: r.addedByName ?? null,
      // Someone else put it in since the user last opened the cart
      isNew: Boolean(r.addedById && r.addedById !== userId && r.addedAt > seenSince),
    })),
    items: buildShoppingList(recipes, aliases, new Set(checks.map((c) => c.itemKey)), fridgeKeys),
    fridge,
  };
}

/**
 * Add something to the household's "Always in the fridge" list (adding it twice changes nothing).
 * A new name is grouped by the AI like recipe lines, so it matches them on the shopping list.
 */
export async function addFridgeItem(userId, name) {
  const me = await ensureHousehold(userId);
  const key = ingredientKey(name);
  await getDb()
    .insert(schema.fridgeItem)
    .values({ householdId: me.householdId, key, name: name.trim(), addedBy: userId })
    .onConflictDoNothing();
  await learnCanonicalNames([key]);
}

/** Take something off the "Always in the fridge" list, by its key. */
export async function removeFridgeItem(userId, key) {
  const me = await ensureHousehold(userId);
  const { fridgeItem } = schema;
  await getDb()
    .delete(fridgeItem)
    .where(and(eq(fridgeItem.householdId, me.householdId), eq(fridgeItem.key, key)));
}

/**
 * Put a recipe in the household's cart (adding it twice changes nothing). The user must be able to
 * open the recipe. New ingredient names are grouped by the AI before answering, so the list is right
 * straight away. False when the recipe isn't found.
 */
export async function addRecipeToCart(userId, recipeId) {
  const found = await getRecipe(userId, recipeId);
  if (!found) return false;
  const me = await ensureHousehold(userId);
  await getDb()
    .insert(schema.cartRecipe)
    .values({ householdId: me.householdId, recipeId, addedBy: userId })
    .onConflictDoNothing();
  await learnCanonicalNames(keysOf([found]));
  return true;
}

/** Take a recipe out of the household's cart. */
export async function removeRecipeFromCart(userId, recipeId) {
  const me = await ensureHousehold(userId);
  const { cartRecipe } = schema;
  await getDb()
    .delete(cartRecipe)
    .where(and(eq(cartRecipe.householdId, me.householdId), eq(cartRecipe.recipeId, recipeId)));
}

/** Tick or untick a shopping-list item ("got it"), by its key. */
export async function setItemChecked(userId, itemKey, checked) {
  const me = await ensureHousehold(userId);
  const { cartCheck } = schema;
  if (checked) {
    await getDb()
      .insert(cartCheck)
      .values({ householdId: me.householdId, itemKey, checkedBy: userId })
      .onConflictDoNothing();
  } else {
    await getDb()
      .delete(cartCheck)
      .where(and(eq(cartCheck.householdId, me.householdId), eq(cartCheck.itemKey, itemKey)));
  }
}

/** Empty the cart: every recipe and every tick. */
export async function clearCart(userId) {
  const me = await ensureHousehold(userId);
  const db = getDb();
  await db.delete(schema.cartRecipe).where(eq(schema.cartRecipe.householdId, me.householdId));
  await db.delete(schema.cartCheck).where(eq(schema.cartCheck.householdId, me.householdId));
}

/** Which of these recipes are in the user's household cart (for "In cart" buttons). */
export async function recipesInCart(userId, recipeIds) {
  if (!recipeIds.length) return new Set();
  const me = await ensureHousehold(userId);
  const rows = await getDb()
    .select({ recipeId: schema.cartRecipe.recipeId })
    .from(schema.cartRecipe)
    .where(and(eq(schema.cartRecipe.householdId, me.householdId), inArray(schema.cartRecipe.recipeId, recipeIds)));
  return new Set(rows.map((r) => r.recipeId));
}
