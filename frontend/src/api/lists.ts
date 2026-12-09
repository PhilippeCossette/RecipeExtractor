import type { ListInvite, RecipeList, RecipeListDetail } from "@/types/list";
import { apiRequest } from "./apiRequest";

export type ListInput = { name: string; description?: string | null; color?: string | null };

const listPath = (id: string) => `/lists/${encodeURIComponent(id)}`;

/** GET /lists */
export async function getLists(): Promise<RecipeList[]> {
  return (await apiRequest<{ lists: RecipeList[] }>("/lists")).lists;
}

/** GET /lists/:id */
export async function getList(id: string): Promise<RecipeListDetail> {
  return (await apiRequest<{ list: RecipeListDetail }>(listPath(id))).list;
}

/** POST /lists. Throws "You already have a list called ..." (409) for a taken name. */
export async function createList(input: ListInput): Promise<RecipeList> {
  return (await apiRequest<{ list: RecipeList }>("/lists", { method: "POST", body: input })).list;
}

/** PATCH /lists/:id */
export async function updateList(id: string, changes: Partial<ListInput>): Promise<RecipeList> {
  return (await apiRequest<{ list: RecipeList }>(listPath(id), { method: "PATCH", body: changes })).list;
}

/** DELETE /lists/:id (recipes stay saved) */
export async function deleteList(id: string): Promise<void> {
  await apiRequest<null>(listPath(id), { method: "DELETE" });
}

/** PUT /lists/:id/recipes/:recipeId */
export async function addRecipeToList(listId: string, recipeId: string): Promise<void> {
  await apiRequest(`${listPath(listId)}/recipes/${encodeURIComponent(recipeId)}`, { method: "PUT" });
}

/** DELETE /lists/:id/recipes/:recipeId */
export async function removeRecipeFromList(listId: string, recipeId: string): Promise<void> {
  await apiRequest<null>(`${listPath(listId)}/recipes/${encodeURIComponent(recipeId)}`, { method: "DELETE" });
}

/** POST /lists/:id/invite (owner): the invite link token, made on first use. */
export async function createInvite(listId: string): Promise<string> {
  return (await apiRequest<{ token: string }>(`${listPath(listId)}/invite`, { method: "POST" })).token;
}

/** DELETE /lists/:id/invite (owner): the link stops working; people who joined stay. */
export async function revokeInvite(listId: string): Promise<void> {
  await apiRequest<null>(`${listPath(listId)}/invite`, { method: "DELETE" });
}

/** PATCH /lists/:id/members/:userId (owner) */
export async function setMemberRole(listId: string, userId: string, role: "viewer" | "editor"): Promise<void> {
  await apiRequest(`${listPath(listId)}/members/${encodeURIComponent(userId)}`, { method: "PATCH", body: { role } });
}

/** DELETE /lists/:id/members/:userId: the owner removes someone, or you leave (your own id). */
export async function removeMember(listId: string, userId: string): Promise<void> {
  await apiRequest<null>(`${listPath(listId)}/members/${encodeURIComponent(userId)}`, { method: "DELETE" });
}

const invitePath = (token: string) => `/invites/${encodeURIComponent(token)}`;

/** GET /invites/:token */
export async function getInvite(token: string): Promise<ListInvite> {
  return (await apiRequest<{ invite: ListInvite }>(invitePath(token))).invite;
}

/** POST /invites/:token/accept: join the list (as a viewer). */
export async function acceptInvite(token: string): Promise<{ listId: string; joined: boolean }> {
  return apiRequest(`${invitePath(token)}/accept`, { method: "POST" });
}

/** The address people open to join a list. */
export const inviteUrl = (token: string) => `${window.location.origin}/invite/${token}`;
