import { and, asc, eq, or, sql } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";

/**
 * The lists the user can add recipes to (their own, and shared ones where they're an editor) that contain
 * this recipe ({ id, name }), for the "Save to list" ticks.
 */
export async function getListsForRecipe(userId, recipeId) {
  const { recipeList, recipeListItem, recipeListMember } = schema;
  return getDb()
    .select({ id: recipeList.id, name: recipeList.name })
    .from(recipeListItem)
    .innerJoin(recipeList, eq(recipeList.id, recipeListItem.listId))
    .leftJoin(recipeListMember, and(eq(recipeListMember.listId, recipeList.id), eq(recipeListMember.userId, userId)))
    .where(
      and(
        eq(recipeListItem.recipeId, recipeId),
        or(eq(recipeList.ownerId, userId), eq(recipeListMember.role, "editor")),
      ),
    )
    .orderBy(asc(sql`lower(${recipeList.name})`));
}
