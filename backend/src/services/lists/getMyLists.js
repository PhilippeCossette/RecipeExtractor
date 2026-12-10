import { and, asc, eq, isNotNull, or, sql } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";
import { newInListCount } from "../updates/updates.js";

// Inside select fields Drizzle writes columns without their table ("id"), which is ambiguous in a subquery.
// So the subqueries use explicit aliases and name the outer list's id in full.
const LIST_ID = sql.raw(`"recipe_list"."id"`);
/** How many cover photos to send per list (the newest first). */
const COVER_CANDIDATES = 3;

/**
 * The user's lists and the lists shared with them, by name, each with how many recipes it has, a cover
 * image (the image of the most recently added recipe that has one, plus the next few as fallbacks),
 * the user's role ("owner", "editor" or "viewer"), the owner's name, how many people it's shared with,
 * and how many recipes are new for the user (added by someone else since they last opened it).
 */
export async function getMyLists(userId) {
  const { recipeList, recipeListMember, user } = schema;
  return getDb()
    .select({
      id: recipeList.id,
      name: recipeList.name,
      description: recipeList.description,
      visibility: recipeList.visibility,
      color: recipeList.color,
      createdAt: recipeList.createdAt,
      updatedAt: recipeList.updatedAt,
      recipeCount: sql`(select count(*)::int from recipe_list_item i where i.list_id = ${LIST_ID})`.mapWith(Number),
      coverImage: sql`(
        select r.image from recipe_list_item i
        join recipe r on r.id = i.recipe_id
        where i.list_id = ${LIST_ID} and r.image is not null
        order by i.added_at desc
        limit 1)`,
      // The newest few photos, so the app can fall back to the next one when a photo doesn't load
      // (old outside links can expire before their copy is kept).
      coverImages: sql`(
        select coalesce(array_agg(c.image order by c.added_at desc), '{}') from (
          select r.image, i.added_at from recipe_list_item i
          join recipe r on r.id = i.recipe_id
          where i.list_id = ${LIST_ID} and r.image is not null
          order by i.added_at desc
          limit ${COVER_CANDIDATES}) c)`,
      role: sql`case when ${recipeList.ownerId} = ${userId} then 'owner' else ${recipeListMember.role} end`,
      ownerName: user.name,
      memberCount: sql`(select count(*)::int from recipe_list_member m where m.list_id = ${LIST_ID})`.mapWith(Number),
      // Recipes other people added since the user last opened the list
      newCount: newInListCount(LIST_ID, userId).mapWith(Number),
    })
    .from(recipeList)
    .innerJoin(user, eq(user.id, recipeList.ownerId))
    .leftJoin(recipeListMember, and(eq(recipeListMember.listId, recipeList.id), eq(recipeListMember.userId, userId)))
    .where(or(eq(recipeList.ownerId, userId), isNotNull(recipeListMember.userId)))
    .orderBy(asc(sql`lower(${recipeList.name})`));
}
