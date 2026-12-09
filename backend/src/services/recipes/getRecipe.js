import { and, eq, or, sql } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";

/**
 * One saved recipe with its full data, or null if it doesn't exist or the user can't see it.
 * The user sees their own recipes, the recipes in lists they own or that are shared with them,
 * and the recipes in their household's cart (a family member added it).
 * `isMine` says whether it's the user's own (only those can be deleted or saved to lists).
 */
export async function getRecipe(userId, id) {
  const { recipe } = schema;
  // A list the user can view contains this recipe
  const inVisibleList = sql`exists (
    select 1 from recipe_list_item i
    join recipe_list l on l.id = i.list_id
    left join recipe_list_member m on m.list_id = l.id and m.user_id = ${userId}
    where i.recipe_id = ${recipe.id} and (l.owner_id = ${userId} or m.user_id is not null))`;
  // The user's household has this recipe in its cart
  const inHouseholdCart = sql`exists (
    select 1 from cart_recipe c
    join household_member hm on hm.household_id = c.household_id
    where c.recipe_id = ${recipe.id} and hm.user_id = ${userId})`;
  const [row] = await getDb()
    .select()
    .from(recipe)
    .where(and(eq(recipe.id, id), or(eq(recipe.userId, userId), inVisibleList, inHouseholdCart)))
    .limit(1);
  return row ? { ...row, isMine: row.userId === userId } : null;
}
