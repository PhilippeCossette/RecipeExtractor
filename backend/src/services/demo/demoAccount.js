import { randomBytes, randomUUID } from "node:crypto";
import { and, asc, eq, inArray, like, lt, sql } from "drizzle-orm";
import { config } from "../../config/index.js";
import { getDb, schema } from "../../db/index.js";
import { getAuth } from "../auth/index.js";
import { addRecipeToCart } from "../cart/index.js";
import { addRecipeToList, createList } from "../lists/index.js";
import { createManualRecipe } from "../recipes/index.js";
import { isStoredImagePath, recipeImagePath } from "../recipes/recipeImage.js";
import { DEMO_EMAIL_DOMAIN } from "./demoEmail.js";
import { SAMPLE_LIST, SAMPLE_RECIPES } from "./sampleRecipes.js";

const MAX_TEMPLATE_RECIPES = 40;

/**
 * "Try the demo": a new account just for this visitor, so nobody sees or changes anyone else's demo.
 * It starts with the template account's recipes (or built-in samples) and is deleted after config.demo.ttlHours.
 * @returns {Promise<string[]>} the Set-Cookie headers that sign the visitor in
 */
export async function createDemoAccount() {
  await deleteExpiredDemoAccounts();

  const email = `demo-${randomUUID().slice(0, 13)}@${DEMO_EMAIL_DOMAIN}`;
  // Nobody ever types it: the visitor is signed in by the cookie, and the account is thrown away
  const password = randomBytes(24).toString("base64url");
  const response = await getAuth().api.signUpEmail({ body: { name: "Demo cook", email, password }, asResponse: true });
  if (!response.ok) throw new Error(`demo sign-up failed (${response.status})`);
  const { user } = await response.json();

  const template = await findTemplateUser();
  if (template) await copyTemplate(template.id, user.id);
  else await addSamples(user.id);

  return response.headers.getSetCookie();
}

/** Delete demo accounts older than config.demo.ttlHours (their recipes, lists and sessions go with them). */
export async function deleteExpiredDemoAccounts() {
  const db = getDb();
  const { user, household, householdMember } = schema;
  const cutoff = new Date(Date.now() - config.demo.ttlHours * 60 * 60 * 1000);
  const deleted = await db
    .delete(user)
    .where(and(like(user.email, `%@${DEMO_EMAIL_DOMAIN}`), lt(user.createdAt, cutoff)))
    .returning({ id: user.id });
  if (deleted.length) {
    // Their households are left with nobody in them (a household isn't tied to one user)
    await db
      .delete(household)
      .where(
        and(
          lt(household.createdAt, cutoff),
          sql`not exists (select 1 from ${householdMember} where ${householdMember.householdId} = ${household.id})`
        )
      );
  }
  return deleted.length;
}

async function findTemplateUser() {
  if (!config.demo.templateEmail) return null;
  const [row] = await getDb()
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(eq(schema.user.email, config.demo.templateEmail))
    .limit(1);
  return row ?? null;
}

/** The stored photo's address for the copy (same ?v= version), or the original link unchanged. */
const movedImage = (image, newId) => {
  if (!isStoredImagePath(image)) return image;
  const version = image.match(/\?v=(\d+)/)?.[1];
  return recipeImagePath(newId, version);
};

/** Copy the template's recipes (with their photos), its lists, and what's in its cart. */
async function copyTemplate(templateId, userId) {
  const db = getDb();
  const { recipe, recipeImage, recipeList, recipeListItem, householdMember, cartRecipe } = schema;

  const recipes = await db
    .select()
    .from(recipe)
    .where(eq(recipe.userId, templateId))
    .orderBy(asc(recipe.createdAt))
    .limit(MAX_TEMPLATE_RECIPES);
  if (!recipes.length) return addSamples(userId);

  const newIds = new Map(recipes.map((r) => [r.id, randomUUID()]));
  await db.insert(recipe).values(
    recipes.map((r) => {
      const id = newIds.get(r.id);
      return {
        id,
        userId,
        title: r.title,
        sourceUrl: r.sourceUrl,
        sourceKey: r.sourceKey,
        siteName: r.siteName,
        image: movedImage(r.image, id),
        data: { ...r.data, image: movedImage(r.data?.image, id) },
        createdAt: r.createdAt, // keeps the template's order
      };
    })
  );

  const photos = await db.select().from(recipeImage).where(inArray(recipeImage.recipeId, [...newIds.keys()]));
  if (photos.length) {
    await db.insert(recipeImage).values(
      photos.map(({ recipeId, contentType, bytes, data, sourceUrl }) => ({
        recipeId: newIds.get(recipeId),
        contentType,
        bytes,
        data,
        sourceUrl,
      }))
    );
  }

  const lists = await db.select().from(recipeList).where(eq(recipeList.ownerId, templateId)).orderBy(asc(recipeList.createdAt));
  for (const list of lists) {
    const [copy] = await db
      .insert(recipeList)
      .values({ ownerId: userId, name: list.name, description: list.description, color: list.color, createdAt: list.createdAt })
      .returning({ id: recipeList.id });
    const items = await db.select().from(recipeListItem).where(eq(recipeListItem.listId, list.id));
    const mine = items.filter((i) => newIds.has(i.recipeId));
    if (mine.length) {
      await db
        .insert(recipeListItem)
        .values(mine.map((i) => ({ listId: copy.id, recipeId: newIds.get(i.recipeId), addedBy: userId, addedAt: i.addedAt })));
    }
  }

  const inCart = await db
    .select({ recipeId: cartRecipe.recipeId })
    .from(cartRecipe)
    .innerJoin(householdMember, eq(householdMember.householdId, cartRecipe.householdId))
    .where(eq(householdMember.userId, templateId));
  await fillCart(
    userId,
    inCart.map((c) => newIds.get(c.recipeId)).filter(Boolean)
  );
}

/** The built-in sample recipes, one list and two recipes in the cart. */
async function addSamples(userId) {
  const saved = [];
  for (const fields of SAMPLE_RECIPES) saved.push(await createManualRecipe(userId, fields));
  const list = await createList(userId, { name: SAMPLE_LIST.name, description: SAMPLE_LIST.description });
  for (const i of SAMPLE_LIST.recipes) await addRecipeToList(userId, list.id, saved[i].id);
  await fillCart(userId, saved.slice(0, 2).map((r) => r.id));
}

/** A full cart makes the shopping list worth a look. A hiccup here never blocks the demo. */
async function fillCart(userId, recipeIds) {
  for (const id of recipeIds) {
    await addRecipeToCart(userId, id).catch((err) => console.warn(`demo cart: ${err.message}`));
  }
}
