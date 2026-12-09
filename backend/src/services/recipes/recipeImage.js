import { eq } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";
import { safeFetch } from "../../utils/safeFetch.js";
import { config } from "../../config/index.js";

/** Biggest photo we keep. Recipe and social covers are usually 50-500 KB. */
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 10_000;
/** Formats every browser shows (HEIC isn't one: Chrome, Firefox and Edge can't display it). */
const IMAGE_TYPE_RE = /^image\/(jpeg|png|webp|gif|avif)$/;

/** Where the app gets a recipe's stored photo. A path: the frontend puts its API address in front. */
export const recipeImagePath = (recipeId) => `/recipes/${recipeId}/image`;

/** True for a path made by recipeImagePath (the photo is already ours). */
export const isStoredImagePath = (value) => typeof value === "string" && /^\/recipes\/[0-9a-f-]{36}\/image$/.test(value);

/** Download a photo (public hosts only, size and type checked). Throws when it isn't a usable image. */
export async function downloadImage(url) {
  const res = await safeFetch(url, {
    headers: { "User-Agent": config.requestHeaders["User-Agent"], Accept: "image/avif,image/webp,image/jpeg,image/png,image/*;q=0.8" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`image download returned HTTP ${res.status}`);
  const contentType = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!IMAGE_TYPE_RE.test(contentType)) throw new Error(`not an image a browser can show (${contentType || "no type"})`);
  if (Number(res.headers.get("content-length")) > MAX_IMAGE_BYTES) throw new Error("image is too large");
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length > MAX_IMAGE_BYTES) throw new Error("image is too large");
  if (buffer.length === 0) throw new Error("image download was empty");
  return { buffer, contentType };
}

/**
 * Keep a copy of a saved recipe's photo and point the recipe at it (image column and data.image;
 * the original link stays in data.originalImage). Never throws: if the photo can't be downloaded,
 * the recipe keeps its original link and null is returned.
 * @param {{ id: string, data: object }} row the saved recipe
 * @param {string} url the photo to copy
 * @returns {Promise<object | null>} the updated recipe row, or null
 */
export async function storeRecipeImage(row, url) {
  if (!url || isStoredImagePath(url)) return null;
  try {
    const { buffer, contentType } = await downloadImage(url);
    const db = getDb();
    await db
      .insert(schema.recipeImage)
      .values({ recipeId: row.id, contentType, bytes: buffer.length, data: buffer, sourceUrl: url })
      .onConflictDoUpdate({
        target: schema.recipeImage.recipeId,
        set: { contentType, bytes: buffer.length, data: buffer, sourceUrl: url, createdAt: new Date() },
      });
    const path = recipeImagePath(row.id);
    const [updated] = await db
      .update(schema.recipe)
      .set({ image: path, data: { ...row.data, image: path, originalImage: row.data?.originalImage ?? url } })
      .where(eq(schema.recipe.id, row.id))
      .returning();
    return updated ?? null;
  } catch (err) {
    console.warn(`[recipe image] couldn't keep a copy for ${row.id}: ${err.message}`);
    return null;
  }
}

/** A recipe's stored photo ({ contentType, data }), or null. */
export async function getRecipeImage(recipeId) {
  const db = getDb();
  if (!db) return null;
  const { recipeImage } = schema;
  const [image] = await db
    .select({ contentType: recipeImage.contentType, data: recipeImage.data })
    .from(recipeImage)
    .where(eq(recipeImage.recipeId, recipeId))
    .limit(1);
  return image ?? null;
}
