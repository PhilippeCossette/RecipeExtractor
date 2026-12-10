import { and, eq } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";
import { safeFetch } from "../../utils/safeFetch.js";
import { config } from "../../config/index.js";

/** Biggest photo we keep. Recipe and social covers are usually 50-500 KB. */
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 10_000;
/** Formats every browser shows (HEIC isn't one: Chrome, Firefox and Edge can't display it). */
const IMAGE_TYPE_RE = /^image\/(jpeg|png|webp|gif|avif)$/;

/**
 * Where the app gets a recipe's stored photo. A path: the frontend puts its API address in front.
 * `version` (an uploaded photo's time) changes the address when the photo is replaced, since
 * browsers keep the old one for a long time.
 */
export const recipeImagePath = (recipeId, version) =>
  `/recipes/${recipeId}/image${version ? `?v=${version}` : ""}`;

/** True for a path made by recipeImagePath (the photo is already ours). */
export const isStoredImagePath = (value) =>
  typeof value === "string" && /^\/recipes\/[0-9a-f-]{36}\/image(\?v=\d+)?$/.test(value);

/**
 * The image type from the file's first bytes, or null when it isn't one browsers show.
 * Uploads are checked by their content, not by the type the browser says they are.
 */
export function sniffImageType(buffer) {
  const starts = (...bytes) => bytes.every((b, i) => buffer[i] === b);
  const ascii = (from, text) => buffer.subarray(from, from + text.length).toString("latin1") === text;
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (ascii(0, "GIF87a") || ascii(0, "GIF89a")) return "image/gif";
  if (ascii(0, "RIFF") && ascii(8, "WEBP")) return "image/webp";
  if (ascii(4, "ftypavif") || ascii(4, "ftypavis")) return "image/avif";
  return null;
}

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

/**
 * A photo the user uploaded for their own recipe (replaces any photo it had).
 * Null when the recipe isn't the user's. Throws a 400-style error when the file isn't a usable image.
 * @returns {Promise<object | null>} the updated recipe row
 */
export async function uploadRecipeImage(userId, recipeId, buffer) {
  const { recipe, recipeImage } = schema;
  const db = getDb();
  const [row] = await db
    .select()
    .from(recipe)
    .where(and(eq(recipe.id, recipeId), eq(recipe.userId, userId)))
    .limit(1);
  if (!row) return null;

  if (!buffer?.length) throw badImage("No photo was sent.");
  if (buffer.length > MAX_IMAGE_BYTES) throw badImage("That photo is too big (5 MB max).");
  const contentType = sniffImageType(buffer);
  if (!contentType) throw badImage("That file isn't a photo we can show (use JPEG, PNG, WebP, GIF or AVIF).");

  await db
    .insert(recipeImage)
    .values({ recipeId, contentType, bytes: buffer.length, data: buffer, sourceUrl: null })
    .onConflictDoUpdate({
      target: recipeImage.recipeId,
      set: { contentType, bytes: buffer.length, data: buffer, sourceUrl: null, createdAt: new Date() },
    });
  const path = recipeImagePath(recipeId, Date.now());
  const [updated] = await db
    .update(recipe)
    .set({ image: path, data: { ...row.data, image: path } })
    .where(eq(recipe.id, recipeId))
    .returning();
  return updated;
}

/** Take the photo off the user's own recipe. Null when the recipe isn't the user's. */
export async function removeRecipeImage(userId, recipeId) {
  const { recipe, recipeImage } = schema;
  const db = getDb();
  const [row] = await db
    .select()
    .from(recipe)
    .where(and(eq(recipe.id, recipeId), eq(recipe.userId, userId)))
    .limit(1);
  if (!row) return null;
  await db.delete(recipeImage).where(eq(recipeImage.recipeId, recipeId));
  const [updated] = await db
    .update(recipe)
    .set({ image: null, data: { ...row.data, image: null } })
    .where(eq(recipe.id, recipeId))
    .returning();
  return updated;
}

function badImage(message) {
  return Object.assign(new Error(message), { status: 400 });
}
