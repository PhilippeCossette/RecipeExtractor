import { sql } from "drizzle-orm";
import { index, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth.schema.js";
import { recipe } from "./recipes.schema.js";

/**
 * A user's recipe list ("Asian", "Quick"...). Access rules live in services/lists/listAccess.js.
 * `shareId` is the list's invite link token (null = no working link); `visibility` is still unused.
 */
export const recipeList = pgTable(
  "recipe_list",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    // A doodle pastel key ("pink", "sky"...). Null = the app picks one by position.
    color: text("color"),
    visibility: text("visibility").notNull().default("private"),
    shareId: text("share_id").unique(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("recipe_list_owner_id_idx").on(t.ownerId),
    // "Asian" and "asian" are the same list for one user
    uniqueIndex("recipe_list_owner_name_unique").on(t.ownerId, sql`lower(${t.name})`),
  ]
);

/** Which recipes are in which list. A recipe can be in many lists; deleting either side removes the link only. */
export const recipeListItem = pgTable(
  "recipe_list_item",
  {
    listId: uuid("list_id")
      .notNull()
      .references(() => recipeList.id, { onDelete: "cascade" }),
    recipeId: uuid("recipe_id")
      .notNull()
      .references(() => recipe.id, { onDelete: "cascade" }),
    // Who put it there (the owner or an editor of a shared list).
    addedBy: text("added_by").references(() => user.id, { onDelete: "set null" }),
    addedAt: timestamp("added_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.listId, t.recipeId] }), index("recipe_list_item_recipe_id_idx").on(t.recipeId)]
);

/** The roles a member can have. The owner isn't a member: they own the list (recipe_list.owner_id). */
export const LIST_MEMBER_ROLES = ["viewer", "editor"];

/**
 * People a list is shared with (they joined through its invite link). "viewer" sees the list and opens
 * its recipes; "editor" can also add and remove recipes. Only the owner renames, deletes or manages members.
 */
export const recipeListMember = pgTable(
  "recipe_list_member",
  {
    listId: uuid("list_id")
      .notNull()
      .references(() => recipeList.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("viewer"),
    joinedAt: timestamp("joined_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.listId, t.userId] }), index("recipe_list_member_user_id_idx").on(t.userId)]
);

/**
 * When someone (the owner or a member) last opened a list. Recipes other people added after it are
 * "new" for them. No row = never opened: new since they joined (members) or since it was made (owner).
 */
export const recipeListSeen = pgTable(
  "recipe_list_seen",
  {
    listId: uuid("list_id")
      .notNull()
      .references(() => recipeList.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    seenAt: timestamp("seen_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.listId, t.userId] })]
);
