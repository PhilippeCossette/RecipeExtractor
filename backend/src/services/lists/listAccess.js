import { and, eq } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";

/**
 * The only place that decides who can do what with a list.
 * - owner: everything (rename, delete, invite link, members, recipes)
 * - "editor" member: view the list and its recipes, add and remove recipes
 * - "viewer" member: view the list and its recipes
 * Callers just ask for "view", "edit" or "manage".
 *
 * @param {{ ownerId: string, memberRole?: string | null }} list `memberRole` is set by getListIfAllowed
 * @param {string | null} userId
 * @returns {{ view: boolean, edit: boolean, manage: boolean, isOwner: boolean, role: "owner" | "editor" | "viewer" | null }}
 */
export function listPermissions(list, userId) {
  const isOwner = Boolean(userId) && list.ownerId === userId;
  const memberRole = list.memberRole ?? null;
  const role = isOwner ? "owner" : memberRole === "editor" || memberRole === "viewer" ? memberRole : null;
  return { view: role !== null, edit: role === "owner" || role === "editor", manage: isOwner, isOwner, role };
}

/**
 * The list (with the user's `memberRole`, null if they aren't a member) if `userId` may do `action`
 * on it, else null. Callers answer 404 either way, so a list you can't see looks the same as one that
 * doesn't exist.
 * @param {"view" | "edit" | "manage"} action
 */
export async function getListIfAllowed(userId, listId, action) {
  const { recipeList, recipeListMember } = schema;
  const [row] = await getDb()
    .select({ list: recipeList, memberRole: recipeListMember.role })
    .from(recipeList)
    .leftJoin(recipeListMember, and(eq(recipeListMember.listId, recipeList.id), eq(recipeListMember.userId, userId ?? "")))
    .where(eq(recipeList.id, listId))
    .limit(1);
  if (!row) return null;
  const list = { ...row.list, memberRole: row.memberRole ?? null };
  return listPermissions(list, userId)[action] ? list : null;
}
