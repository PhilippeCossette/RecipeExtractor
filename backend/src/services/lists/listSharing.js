import { randomBytes } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";
import { httpError } from "../../utils/index.js";
import { getListIfAllowed } from "./listAccess.js";

/** A new invite link token: 128 random bits, URL-safe (22 characters). Unguessable, so the link is the key. */
const newInviteToken = () => randomBytes(16).toString("base64url");

/**
 * The list's invite link token, made on first use (owner only). Anyone signed in who opens the link
 * can join the list as a viewer. Null if the list isn't found / the user isn't its owner.
 */
export async function getOrCreateInvite(userId, listId) {
  const list = await getListIfAllowed(userId, listId, "manage");
  if (!list) return null;
  if (list.shareId) return { token: list.shareId };
  const token = newInviteToken();
  await getDb().update(schema.recipeList).set({ shareId: token }).where(eq(schema.recipeList.id, listId));
  return { token };
}

/**
 * Turn the invite link off (owner only): the old link stops working, people who already joined stay.
 * Making a new link afterwards gives a different one. False if not found / not allowed.
 */
export async function revokeInvite(userId, listId) {
  const list = await getListIfAllowed(userId, listId, "manage");
  if (!list) return false;
  await getDb().update(schema.recipeList).set({ shareId: null }).where(eq(schema.recipeList.id, listId));
  return true;
}

/** The list an invite token opens (the full row), or null when the link is wrong or was turned off. */
async function listForToken(token) {
  const [list] = await getDb().select().from(schema.recipeList).where(eq(schema.recipeList.shareId, token)).limit(1);
  return list ?? null;
}

/**
 * What the invite page shows before joining: the list's name, colour, owner and recipe count, and
 * whether the user is already in it. Null when the link is wrong or was turned off.
 */
export async function getInvite(userId, token) {
  const list = await listForToken(token);
  if (!list) return null;
  const { user, recipeListMember } = schema;
  const db = getDb();
  const [owner] = await db.select({ name: user.name, image: user.image }).from(user).where(eq(user.id, list.ownerId));
  const [member] = await db
    .select({ role: recipeListMember.role })
    .from(recipeListMember)
    .where(and(eq(recipeListMember.listId, list.id), eq(recipeListMember.userId, userId)));
  const [{ recipeCount }] = await db
    .select({ recipeCount: sql`count(*)::int`.mapWith(Number) })
    .from(schema.recipeListItem)
    .where(eq(schema.recipeListItem.listId, list.id));
  return {
    list: { id: list.id, name: list.name, description: list.description, color: list.color, recipeCount },
    owner,
    role: list.ownerId === userId ? "owner" : (member?.role ?? null),
  };
}

/**
 * Join a list through its invite link, as a viewer (the owner can make them an editor). Joining again,
 * or the owner opening their own link, changes nothing. Returns { listId, joined } or null for a bad link.
 */
export async function acceptInvite(userId, token) {
  const list = await listForToken(token);
  if (!list) return null;
  if (list.ownerId === userId) return { listId: list.id, joined: false };
  const inserted = await getDb()
    .insert(schema.recipeListMember)
    .values({ listId: list.id, userId, role: "viewer" })
    .onConflictDoNothing()
    .returning({ userId: schema.recipeListMember.userId });
  return { listId: list.id, joined: inserted.length > 0 };
}

/** Make a member a viewer or an editor (owner only). Null if the list or the member isn't found. */
export async function setMemberRole(userId, listId, memberId, role) {
  const list = await getListIfAllowed(userId, listId, "manage");
  if (!list) return null;
  const { recipeListMember } = schema;
  const [updated] = await getDb()
    .update(recipeListMember)
    .set({ role })
    .where(and(eq(recipeListMember.listId, listId), eq(recipeListMember.userId, memberId)))
    .returning();
  return updated ?? null;
}

/**
 * Take someone out of a list: the owner can remove any member, and a member can remove themselves
 * (leave). The owner can't leave their own list (they delete it instead). Their recipes added to the
 * list stay in it. False if not found / not allowed.
 */
export async function removeMember(userId, listId, memberId) {
  const leaving = memberId === userId;
  const list = await getListIfAllowed(userId, listId, leaving ? "view" : "manage");
  if (!list) return false;
  if (list.ownerId === memberId) throw httpError(400, "The owner can't leave their own list. Delete it instead.");
  const { recipeListMember } = schema;
  const removed = await getDb()
    .delete(recipeListMember)
    .where(and(eq(recipeListMember.listId, listId), eq(recipeListMember.userId, memberId)))
    .returning({ userId: recipeListMember.userId });
  return removed.length > 0;
}
