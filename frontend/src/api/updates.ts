import { apiRequest } from "./apiRequest";

/** How many recipes other people added to your cart and lists since you last opened them. */
export type Updates = { cart: number; lists: number };

/** GET /me/updates */
export async function getUpdates(): Promise<Updates> {
  return (await apiRequest<{ updates: Updates }>("/me/updates")).updates;
}

/** POST /cart/seen: you opened the cart. */
export async function markCartSeen(): Promise<void> {
  await apiRequest<null>("/cart/seen", { method: "POST" });
}

/** POST /lists/:id/seen: you opened the list. */
export async function markListSeen(listId: string): Promise<void> {
  await apiRequest<null>(`/lists/${encodeURIComponent(listId)}/seen`, { method: "POST" });
}
