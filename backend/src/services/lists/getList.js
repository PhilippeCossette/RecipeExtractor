import { asc, desc, eq } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";
import { recipeSummaryFields } from "../recipes/recipeSummaryFields.js";
import { getListIfAllowed, listPermissions } from "./listAccess.js";

/**
 * A list with its recipes (newest added first), its people (owner first, then members by join date),
 * and what the user may do with it, or null if it doesn't exist or the user can't view it.
 * The invite link token is only sent to the owner.
 */
export async function getList(userId, listId) {
  const list = await getListIfAllowed(userId, listId, "view");
  if (!list) return null;

  const { recipe, recipeListItem, recipeListMember, user } = schema;
  const db = getDb();
  const recipes = await db
    .select({
      id: recipe.id,
      title: recipe.title,
      sourceUrl: recipe.sourceUrl,
      siteName: recipe.siteName,
      image: recipe.image,
      ...recipeSummaryFields(), // yield, ingredientsCount, timesMinutes: same card as /recipes
      createdAt: recipe.createdAt,
      addedAt: recipeListItem.addedAt,
    })
    .from(recipeListItem)
    .innerJoin(recipe, eq(recipe.id, recipeListItem.recipeId))
    .where(eq(recipeListItem.listId, listId))
    .orderBy(desc(recipeListItem.addedAt));

  // Names and avatars only: members never see each other's email addresses.
  const [owner] = await db.select({ id: user.id, name: user.name, image: user.image }).from(user).where(eq(user.id, list.ownerId));
  const members = await db
    .select({ id: user.id, name: user.name, image: user.image, role: recipeListMember.role, joinedAt: recipeListMember.joinedAt })
    .from(recipeListMember)
    .innerJoin(user, eq(user.id, recipeListMember.userId))
    .where(eq(recipeListMember.listId, listId))
    .orderBy(asc(recipeListMember.joinedAt));

  const permissions = listPermissions(list, userId);
  const { shareId, memberRole: _memberRole, ...publicFields } = list;
  return {
    ...publicFields,
    recipes,
    people: [{ ...owner, role: "owner", joinedAt: list.createdAt }, ...members],
    inviteToken: permissions.manage ? shareId : undefined,
    permissions,
  };
}
