import type { Cart, Household, HouseholdInvite } from "@/types/cart";
import { apiRequest } from "./apiRequest";

const recipePath = (recipeId: string) => `/cart/recipes/${encodeURIComponent(recipeId)}`;

/** GET /cart: the household, the recipes in its cart and the shopping list. */
export async function getCart(): Promise<Cart> {
  return (await apiRequest<{ cart: Cart }>("/cart")).cart;
}

/** PUT /cart/recipes/:recipeId */
export async function addRecipeToCart(recipeId: string): Promise<void> {
  await apiRequest<null>(recipePath(recipeId), { method: "PUT" });
}

/** DELETE /cart/recipes/:recipeId */
export async function removeRecipeFromCart(recipeId: string): Promise<void> {
  await apiRequest<null>(recipePath(recipeId), { method: "DELETE" });
}

/** PUT /cart/checks: tick or untick a shopping-list item. */
export async function setCartItemChecked(key: string, checked: boolean): Promise<void> {
  await apiRequest<null>("/cart/checks", { method: "PUT", body: { key, checked } });
}

/** DELETE /cart: empty it. */
export async function clearCart(): Promise<void> {
  await apiRequest<null>("/cart", { method: "DELETE" });
}

/** POST /cart/fridge: add to the household's "Always in the fridge" list. */
export async function addFridgeItem(name: string): Promise<void> {
  await apiRequest<null>("/cart/fridge", { method: "POST", body: { name } });
}

/** DELETE /cart/fridge/:key */
export async function removeFridgeItem(key: string): Promise<void> {
  await apiRequest<null>(`/cart/fridge/${encodeURIComponent(key)}`, { method: "DELETE" });
}

/** PATCH /household (owner) */
export async function renameHousehold(name: string): Promise<Household> {
  return (await apiRequest<{ household: Household }>("/household", { method: "PATCH", body: { name } })).household;
}

/** POST /household/invite: the invite link token, made on first use. */
export async function createHouseholdInvite(): Promise<{ token: string }> {
  return (await apiRequest<{ invite: { token: string } }>("/household/invite", { method: "POST" })).invite;
}

/** DELETE /household/invite (owner) */
export async function revokeHouseholdInvite(): Promise<void> {
  await apiRequest<null>("/household/invite", { method: "DELETE" });
}

/** DELETE /household/members/:userId: remove someone (owner), or leave (your own id). */
export async function removeHouseholdMember(userId: string): Promise<void> {
  await apiRequest<null>(`/household/members/${encodeURIComponent(userId)}`, { method: "DELETE" });
}

/** GET /household-invites/:token */
export async function getHouseholdInvite(token: string): Promise<HouseholdInvite> {
  return (await apiRequest<{ invite: HouseholdInvite }>(`/household-invites/${encodeURIComponent(token)}`)).invite;
}

/** POST /household-invites/:token/accept */
export async function acceptHouseholdInvite(token: string): Promise<void> {
  await apiRequest(`/household-invites/${encodeURIComponent(token)}/accept`, { method: "POST" });
}

/** The page a household invite link opens in the app. */
export const householdInviteUrl = (token: string) => `${window.location.origin}/join/${token}`;
