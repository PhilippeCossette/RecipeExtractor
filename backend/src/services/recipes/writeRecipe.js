import { and, eq } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";
import { saveRecipe } from "./saveRecipe.js";

/**
 * Recipes people write or fix themselves. The fields (RecipeFieldsSchema) are the ones the app shows
 * and lets you edit: title, description, yield ("Serves"), times, ingredients and steps.
 */

/**
 * A recipe written from scratch ("Write it myself"). It has no link, so it's never "already saved".
 * @returns {Promise<object>} the saved row
 */
export async function createManualRecipe(userId, fields) {
  const { recipe } = await saveRecipe(userId, {
    found: true,
    extractionMethod: "manual",
    sourceUrl: null,
    siteName: null,
    image: null,
    author: null,
    servings: null,
    tips: [],
    ...fields,
  });
  return recipe;
}

/**
 * Change some fields of the user's own recipe (filling in what the extraction missed, fixing a step).
 * Fields left out stay as they are. Null when the recipe isn't the user's.
 * @returns {Promise<object | null>} the updated row
 */
export async function updateRecipe(userId, id, fields) {
  const { recipe } = schema;
  const db = getDb();
  const [row] = await db
    .select()
    .from(recipe)
    .where(and(eq(recipe.id, id), eq(recipe.userId, userId)))
    .limit(1);
  if (!row) return null;

  const data = { ...row.data, ...fields };
  // "Serves" is the yield the user typed: an old servings number would otherwise still show when it's cleared
  if ("yield" in fields) data.servings = null;
  const [updated] = await db
    .update(recipe)
    .set({ data, title: data.title || "Untitled recipe" })
    .where(eq(recipe.id, id))
    .returning();
  return updated;
}
