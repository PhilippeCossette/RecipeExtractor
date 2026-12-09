import { customType, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth.schema.js";

/**
 * Recipes a signed-in user saved. The few columns you'd list or search by are their own columns;
 * the full extracted recipe (ingredients, steps, times...) is kept as-is in `data`.
 */
export const recipe = pgTable(
  "recipe",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }), // deleting a user deletes their recipes
    title: text("title").notNull(),
    sourceUrl: text("source_url"),
    // "tiktok:<id>", "instagram:<shortcode>", "youtube:<id>" or "web:<canonical url>" (services/recipes/sourceKey.js).
    // Unique per user, so the same post or page can't be saved twice. Null when unknown (never blocks a save).
    sourceKey: text("source_key"),
    siteName: text("site_name"),
    image: text("image"),
    data: jsonb("data").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("recipe_user_id_created_at_idx").on(t.userId, t.createdAt),
    uniqueIndex("recipe_user_id_source_key_unique").on(t.userId, t.sourceKey),
  ]
);

/** Postgres bytea as a Node Buffer (Drizzle has no built-in bytea column). */
const bytea = customType({
  dataType: () => "bytea",
  fromDriver: (value) => Buffer.from(value),
});

/**
 * Our own copy of a recipe's photo, taken when the recipe is saved. TikTok and Instagram photo links
 * are signed and stop working after a few days, so the app shows this copy (GET /recipes/:id/image)
 * instead. Its own table, so listing recipes never loads the image bytes.
 */
export const recipeImage = pgTable("recipe_image", {
  recipeId: uuid("recipe_id")
    .primaryKey()
    .references(() => recipe.id, { onDelete: "cascade" }), // deleting the recipe deletes its photo
  contentType: text("content_type").notNull(),
  bytes: integer("bytes").notNull(),
  data: bytea("data").notNull(),
  // Where the copy came from, for debugging (the signed link itself is useless later).
  sourceUrl: text("source_url"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
