import { randomBytes } from "node:crypto";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";
import { httpError } from "../../utils/index.js";

/** A new invite link token: 128 random bits, URL-safe. Unguessable, so the link is the key. */
const newInviteToken = () => randomBytes(16).toString("base64url");

/** The user's household membership row ({ householdId, role }), or null. */
async function membershipOf(userId, db = getDb()) {
  const [row] = await db
    .select({ householdId: schema.householdMember.householdId, role: schema.householdMember.role })
    .from(schema.householdMember)
    .where(eq(schema.householdMember.userId, userId))
    .limit(1);
  return row ?? null;
}

/**
 * The user's household ({ householdId, role }), made on first use with only them in it.
 * Safe when two requests make it at once: the unique user_id keeps one, the other's empty household goes.
 */
export async function ensureHousehold(userId) {
  const existing = await membershipOf(userId);
  if (existing) return existing;

  const db = getDb();
  const [created] = await db.insert(schema.household).values({}).returning({ id: schema.household.id });
  const [joined] = await db
    .insert(schema.householdMember)
    .values({ householdId: created.id, userId, role: "owner" })
    .onConflictDoNothing()
    .returning();
  if (joined) return { householdId: created.id, role: "owner" };

  // Lost the race: use the other one
  await db.delete(schema.household).where(eq(schema.household.id, created.id));
  return membershipOf(userId);
}

/** The household's name, invite token and people (owner first, then by join date). */
export async function getHousehold(householdId) {
  const db = getDb();
  const { household, householdMember, user } = schema;
  const [row] = await db.select().from(household).where(eq(household.id, householdId));
  const people = await db
    .select({ id: user.id, name: user.name, image: user.image, role: householdMember.role })
    .from(householdMember)
    .innerJoin(user, eq(user.id, householdMember.userId))
    .where(eq(householdMember.householdId, householdId))
    .orderBy(sql`${householdMember.role} = 'owner' desc`, asc(householdMember.joinedAt));
  return { id: row.id, name: row.name, inviteToken: row.inviteToken, people };
}

/** Rename the household (owner only). */
export async function renameHousehold(userId, name) {
  const me = await ensureHousehold(userId);
  if (me.role !== "owner") throw httpError(403, "Only the household's owner can rename it");
  await getDb().update(schema.household).set({ name }).where(eq(schema.household.id, me.householdId));
  return getHousehold(me.householdId);
}

/** The household's invite link token, made on first use. Anyone in the household can share it. */
export async function getOrCreateHouseholdInvite(userId) {
  const me = await ensureHousehold(userId);
  const current = await getHousehold(me.householdId);
  if (current.inviteToken) return { token: current.inviteToken };
  const token = newInviteToken();
  await getDb().update(schema.household).set({ inviteToken: token }).where(eq(schema.household.id, me.householdId));
  return { token };
}

/** Turn the invite link off (owner only). People who joined stay. */
export async function revokeHouseholdInvite(userId) {
  const me = await ensureHousehold(userId);
  if (me.role !== "owner") throw httpError(403, "Only the household's owner can turn the link off");
  await getDb().update(schema.household).set({ inviteToken: null }).where(eq(schema.household.id, me.householdId));
}

/** The household an invite token opens, or null when the link is wrong or was turned off. */
async function householdForToken(token) {
  const [row] = await getDb().select().from(schema.household).where(eq(schema.household.inviteToken, token)).limit(1);
  return row ?? null;
}

/** What the join page shows: the household's name and people, and whether the user is in it already. */
export async function getHouseholdInvite(userId, token) {
  const row = await householdForToken(token);
  if (!row) return null;
  const { people } = await getHousehold(row.id);
  return {
    household: { id: row.id, name: row.name },
    people: people.map(({ id, name, image }) => ({ id, name, image })),
    joined: people.some((p) => p.id === userId),
  };
}

/**
 * Take the user out of their household. If nobody is left, the household goes, but its cart moves to
 * `moveCartTo` when given (joining another household brings your cart along). If the owner leaves,
 * the person who joined first becomes the owner.
 */
async function leaveCurrent(userId, moveCartTo = null) {
  const db = getDb();
  const me = await membershipOf(userId);
  if (!me) return;
  const { householdMember, cartRecipe, household } = schema;
  const others = await db
    .select({ userId: householdMember.userId })
    .from(householdMember)
    .where(and(eq(householdMember.householdId, me.householdId), ne(householdMember.userId, userId)))
    .orderBy(asc(householdMember.joinedAt));

  if (others.length === 0) {
    if (moveCartTo) {
      const recipes = await db
        .select({ recipeId: cartRecipe.recipeId, addedBy: cartRecipe.addedBy, addedAt: cartRecipe.addedAt })
        .from(cartRecipe)
        .where(eq(cartRecipe.householdId, me.householdId));
      if (recipes.length) {
        await db
          .insert(cartRecipe)
          .values(recipes.map((r) => ({ ...r, householdId: moveCartTo })))
          .onConflictDoNothing();
      }
    }
    await db.delete(household).where(eq(household.id, me.householdId)); // members, cart and ticks go with it
    return;
  }
  await db
    .delete(householdMember)
    .where(and(eq(householdMember.householdId, me.householdId), eq(householdMember.userId, userId)));
  if (me.role === "owner") {
    await db
      .update(householdMember)
      .set({ role: "owner" })
      .where(and(eq(householdMember.householdId, me.householdId), eq(householdMember.userId, others[0].userId)));
  }
}

/**
 * Join a household through its invite link. You leave your current one (your cart comes along when
 * you were alone in it). Returns the household id, or null when the link is wrong or was turned off.
 */
export async function acceptHouseholdInvite(userId, token) {
  const row = await householdForToken(token);
  if (!row) return null;
  const me = await membershipOf(userId);
  if (me?.householdId === row.id) return { householdId: row.id };
  await leaveCurrent(userId, row.id);
  await getDb()
    .insert(schema.householdMember)
    .values({ householdId: row.id, userId, role: "member" })
    .onConflictDoNothing();
  return { householdId: row.id };
}

/**
 * Take someone out of the household: yourself (leave; you get your own empty household next time),
 * or anyone else if you're the owner. False when they aren't in your household.
 */
export async function removeHouseholdMember(userId, targetUserId) {
  const me = await ensureHousehold(userId);
  if (targetUserId === userId) {
    const { people } = await getHousehold(me.householdId);
    if (people.length < 2) throw httpError(400, "You're the only one in this household");
    await leaveCurrent(userId);
    return true;
  }
  if (me.role !== "owner") throw httpError(403, "Only the household's owner can remove people");
  const removed = await getDb()
    .delete(schema.householdMember)
    .where(and(eq(schema.householdMember.householdId, me.householdId), eq(schema.householdMember.userId, targetUserId)))
    .returning();
  return removed.length > 0;
}
