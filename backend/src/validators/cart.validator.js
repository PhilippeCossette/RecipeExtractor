import { z } from "zod";

/** /cart/recipes/:recipeId */
export const CartRecipeParamsSchema = z.object({
  recipeId: z.uuid("Not a recipe id"),
});

/** PUT /cart/checks { key, checked }: tick or untick a shopping-list item. */
export const CartCheckSchema = z.object({
  key: z.string().trim().min(1).max(300),
  checked: z.boolean(),
});

/** PATCH /household { name } */
export const RenameHouseholdSchema = z.object({
  name: z.string().trim().min(1, "Give your household a name").max(60),
});

/** /household/members/:userId */
export const HouseholdMemberParamsSchema = z.object({
  userId: z.string().min(1).max(100),
});

/** /household-invites/:token (the household's invite link) */
export const HouseholdInviteTokenSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/, "Not an invite link"),
});
