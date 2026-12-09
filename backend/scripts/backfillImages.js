/**
 * Keep our own copy of the photo of recipes saved before photos were copied.
 *   npm run db:backfill-images
 * Safe to run again (recipes that already have a copy are skipped).
 * Expired TikTok links get a fresh cover from TikTok's free oEmbed endpoint; YouTube covers are rebuilt
 * from the video id. Expired Instagram links can't be refreshed for free: those recipes are listed.
 */
import { and, isNotNull, notLike } from "drizzle-orm";
import { getDb, schema } from "../src/db/index.js";
import { storeRecipeImage } from "../src/services/recipes/index.js";
import { fetchTikTokOEmbed } from "../src/services/tiktok/fetchTikTokOEmbed.js";

const db = getDb();
if (!db) {
  console.error("DATABASE_URL isn't set in .env.");
  process.exit(1);
}

/** Other places to get the same cover when the saved link has expired. */
async function freshImageUrls(row) {
  const key = row.sourceKey ?? "";
  if (key.startsWith("tiktok:") && row.sourceUrl) {
    try {
      const { thumbnail } = await fetchTikTokOEmbed(row.sourceUrl);
      return thumbnail ? [thumbnail] : [];
    } catch {
      return [];
    }
  }
  if (key.startsWith("youtube:")) {
    const id = key.slice("youtube:".length);
    return [`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`, `https://i.ytimg.com/vi/${id}/hqdefault.jpg`];
  }
  return [];
}

const { recipe } = schema;
const rows = await db
  .select({ id: recipe.id, title: recipe.title, image: recipe.image, data: recipe.data, sourceKey: recipe.sourceKey, sourceUrl: recipe.sourceUrl })
  .from(recipe)
  .where(and(isNotNull(recipe.image), notLike(recipe.image, "/recipes/%")));

let stored = 0;
const failed = [];
for (const row of rows) {
  let done = await storeRecipeImage(row, row.image);
  for (const url of done ? [] : await freshImageUrls(row)) {
    done = await storeRecipeImage(row, url);
    if (done) break;
  }
  if (done) stored++;
  else failed.push(`${row.id} (${row.title})`);
}
console.log(`Recipes with an outside photo link: ${rows.length}. Copies kept: ${stored}.`);
if (failed.length) console.log(`No working photo found for:\n  ${failed.join("\n  ")}`);
process.exit(0);
