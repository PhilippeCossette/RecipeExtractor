import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";

/**
 * Delete several of a user's saved recipes at once. Ids that don't exist or aren't theirs are skipped.
 * Their photos, list entries and cart entries go with them (foreign keys cascade).
 * @returns {Promise<string[]>} the ids that were deleted
 */
export async function deleteRecipes(userId, ids) {
  if (!ids.length) return [];
  const { recipe } = schema;
  const deleted = await getDb()
    .delete(recipe)
    .where(and(eq(recipe.userId, userId), inArray(recipe.id, ids)))
    .returning({ id: recipe.id });
  return deleted.map((r) => r.id);
}
