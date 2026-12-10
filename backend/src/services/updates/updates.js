import { eq, sql } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";
import { getListIfAllowed } from "../lists/listAccess.js";

/**
 * "New" means: added by someone else after the user last looked. What you add yourself is never new
 * for you, so the people you share with see it and you don't.
 *  - Cart: recipes added after the user last opened the cart (household_member.cart_seen_at,
 *    or since they joined the household).
 *  - Lists: recipes added after the user last opened that list (recipe_list_seen, or since they
 *    joined it / since it was made for the owner).
 */

/** Since when a list's additions are new for `userId`. `listId`: SQL for the list's id. */
export const listSeenSince = (listId, userId) => sql`coalesce(
  (select s.seen_at from recipe_list_seen s where s.list_id = ${listId} and s.user_id = ${userId}),
  (select m.joined_at from recipe_list_member m where m.list_id = ${listId} and m.user_id = ${userId}),
  (select l.created_at from recipe_list l where l.id = ${listId}))`;

/** How many recipes in a list are new for `userId`. `listId`: SQL for the list's id. */
export const newInListCount = (listId, userId) => sql`(
  select count(*)::int from recipe_list_item i
  where i.list_id = ${listId} and i.added_by is not null and i.added_by <> ${userId}
    and i.added_at > ${listSeenSince(listId, userId)})`;

const rowsOf = (result) => result.rows ?? result;

/** For the app's tabs: how many new recipes are in the user's cart and across their lists. */
export async function getUpdateCounts(userId) {
  const db = getDb();
  const [cart] = rowsOf(
    await db.execute(sql`
      select count(*)::int as n from cart_recipe c
      join household_member hm on hm.household_id = c.household_id and hm.user_id = ${userId}
      where c.added_by is not null and c.added_by <> ${userId}
        and c.added_at > coalesce(hm.cart_seen_at, hm.joined_at)`),
  );
  const [lists] = rowsOf(
    await db.execute(sql`
      select count(*)::int as n from recipe_list_item i
      join recipe_list l on l.id = i.list_id
      left join recipe_list_member m on m.list_id = l.id and m.user_id = ${userId}
      left join recipe_list_seen s on s.list_id = l.id and s.user_id = ${userId}
      where (l.owner_id = ${userId} or m.user_id is not null)
        and i.added_by is not null and i.added_by <> ${userId}
        and i.added_at > coalesce(s.seen_at, m.joined_at, l.created_at)`),
  );
  return { cart: Number(cart?.n ?? 0), lists: Number(lists?.n ?? 0) };
}

/** The user opened their cart: nothing in it is new anymore. */
export async function markCartSeen(userId) {
  await getDb()
    .update(schema.householdMember)
    .set({ cartSeenAt: new Date() })
    .where(eq(schema.householdMember.userId, userId));
}

/** The user opened a list: nothing in it is new anymore. False if they can't open it. */
export async function markListSeen(userId, listId) {
  const list = await getListIfAllowed(userId, listId, "view");
  if (!list) return false;
  const now = new Date();
  await getDb()
    .insert(schema.recipeListSeen)
    .values({ listId, userId, seenAt: now })
    .onConflictDoUpdate({
      target: [schema.recipeListSeen.listId, schema.recipeListSeen.userId],
      set: { seenAt: now },
    });
  return true;
}

/** Since when the cart's additions are new for the user (a Date). */
export async function cartSeenSince(userId) {
  const { householdMember } = schema;
  const [row] = await getDb()
    .select({ seen: householdMember.cartSeenAt, joined: householdMember.joinedAt })
    .from(householdMember)
    .where(eq(householdMember.userId, userId));
  return row ? (row.seen ?? row.joined) : new Date(0);
}
