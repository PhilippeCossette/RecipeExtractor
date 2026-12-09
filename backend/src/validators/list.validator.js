import { z } from "zod";

const name = z.string().trim().min(1, "Give the list a name").max(50, "At most 50 characters");
const description = z.string().trim().max(300, "At most 300 characters").transform((d) => d || null);

/** The doodle pastels a list can use (same keys as the frontend's listColors.ts). */
export const LIST_COLORS = ["pink", "sky", "mint", "lemon", "lilac"];
const color = z.enum(LIST_COLORS, "Pick one of the list colours");

/** POST /lists */
export const CreateListSchema = z.object({
  name,
  description: description.nullish(),
  color: color.nullish(),
});

/** PATCH /lists/:id: send what changes */
export const UpdateListSchema = z
  .object({ name: name.optional(), description: description.nullish(), color: color.nullish() })
  .refine(
    (v) => v.name !== undefined || v.description !== undefined || v.color !== undefined,
    "Send a name, a description or a color to change",
  );

/** /lists/:id */
export const ListIdSchema = z.object({ id: z.uuid("Not a list id") });

/** /lists/:id/members/:userId (Better Auth user ids are random strings, not UUIDs) */
export const ListMemberParamsSchema = z.object({
  id: z.uuid("Not a list id"),
  userId: z.string().min(1).max(100),
});

/** PATCH /lists/:id/members/:userId */
export const MemberRoleSchema = z.object({ role: z.enum(["viewer", "editor"], "The role is viewer or editor") });

/** /invites/:token (the list's invite link) */
export const InviteTokenSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/, "Not an invite link"),
});

/** /lists/:id/recipes/:recipeId */
export const ListRecipeParamsSchema = z.object({
  id: z.uuid("Not a list id"),
  recipeId: z.uuid("Not a recipe id"),
});
