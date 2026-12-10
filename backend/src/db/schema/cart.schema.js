import { index, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth.schema.js";
import { recipe } from "./recipes.schema.js";

/**
 * People who shop together (a family living together). Everyone has one: it's made the first time they
 * open the cart, with only them in it. Others join through its invite link and then share its cart.
 * `inviteToken`: the invite link's token (null = no working link).
 */
export const household = pgTable("household", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().default("Home"),
  inviteToken: text("invite_token").unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** The roles in a household: the "owner" manages it (rename, invite link, remove people). */
export const HOUSEHOLD_ROLES = ["owner", "member"];

/** Who lives in which household. A user is in one household at a time (unique user_id). */
export const householdMember = pgTable(
  "household_member",
  {
    householdId: uuid("household_id")
      .notNull()
      .references(() => household.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("member"),
    joinedAt: timestamp("joined_at").notNull().defaultNow(),
    // When they last opened the cart: recipes others added after it are "new" (null = since they joined)
    cartSeenAt: timestamp("cart_seen_at"),
  },
  (t) => [primaryKey({ columns: [t.householdId, t.userId] }), uniqueIndex("household_member_user_unique").on(t.userId)]
);

/** The recipes in a household's cart. Their ingredients make the shopping list. */
export const cartRecipe = pgTable(
  "cart_recipe",
  {
    householdId: uuid("household_id")
      .notNull()
      .references(() => household.id, { onDelete: "cascade" }),
    recipeId: uuid("recipe_id")
      .notNull()
      .references(() => recipe.id, { onDelete: "cascade" }),
    addedBy: text("added_by").references(() => user.id, { onDelete: "set null" }),
    addedAt: timestamp("added_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.householdId, t.recipeId] }), index("cart_recipe_recipe_id_idx").on(t.recipeId)]
);

/** Shopping-list items ticked off ("got it"), by the item's key (services/cart/ingredientKey.js). */
export const cartCheck = pgTable(
  "cart_check",
  {
    householdId: uuid("household_id")
      .notNull()
      .references(() => household.id, { onDelete: "cascade" }),
    itemKey: text("item_key").notNull(),
    checkedBy: text("checked_by").references(() => user.id, { onDelete: "set null" }),
    checkedAt: timestamp("checked_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.householdId, t.itemKey] })]
);

/**
 * What the AI said an ingredient name is, so "scallions" and "green onions" land on one line.
 * `name`: the name after the fixed rules (services/cart/ingredientKey.js); `canonical`: the shared name.
 * Shared by everyone (it's about ingredients, not people), so each name is only asked about once.
 */
export const ingredientAlias = pgTable("ingredient_alias", {
  name: text("name").primaryKey(),
  canonical: text("canonical").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * The household's "Always in the fridge" list: things they always have, so they're not on the
 * shopping list. `key`: the name after the fixed rules (services/cart/ingredientKey.js), so "Eggs"
 * and "egg" are one entry; the shared AI name is looked up when the cart is read, like recipe lines.
 */
export const fridgeItem = pgTable(
  "fridge_item",
  {
    householdId: uuid("household_id")
      .notNull()
      .references(() => household.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    name: text("name").notNull(),
    addedBy: text("added_by").references(() => user.id, { onDelete: "set null" }),
    addedAt: timestamp("added_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.householdId, t.key] })]
);
