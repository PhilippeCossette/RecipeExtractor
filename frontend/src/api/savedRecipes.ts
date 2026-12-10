import type { RecipeFields, RecipeResponse, SavedRecipe, SavedRecipeSummary } from "@/types/recipe";
import { API_BASE_URL } from "@/utils/apiBaseUrl";
import { apiRequest } from "./apiRequest";

/** GET /recipes: the signed-in user's saved recipes, newest first. */
export async function listSavedRecipes(): Promise<SavedRecipeSummary[]> {
  const { recipes } = await apiRequest<{ recipes: SavedRecipeSummary[] }>("/recipes?limit=100");
  return recipes;
}

/** GET /recipes/:id */
export async function getSavedRecipe(id: string): Promise<SavedRecipe> {
  const { recipe } = await apiRequest<{ recipe: SavedRecipe }>(`/recipes/${encodeURIComponent(id)}`);
  return recipe;
}

/**
 * POST /recipes { recipe }. If this post or page was already saved, the API returns that recipe
 * with alreadySaved: true instead of making a copy.
 */
export function saveRecipe(recipe: RecipeResponse): Promise<{ recipe: SavedRecipe; alreadySaved: boolean }> {
  return apiRequest("/recipes", { method: "POST", body: { recipe } });
}

/** DELETE /recipes/:id */
export async function deleteSavedRecipe(id: string): Promise<void> {
  await apiRequest<null>(`/recipes/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/** POST /recipes/delete { ids }: delete several saved recipes at once. Returns the ids that were deleted. */
export async function deleteSavedRecipes(ids: string[]): Promise<string[]> {
  const { deleted } = await apiRequest<{ deleted: string[] }>("/recipes/delete", { method: "POST", body: { ids } });
  return deleted;
}

/** POST /recipes/manual: a recipe written from scratch. */
export async function createManualRecipe(recipe: RecipeFields): Promise<SavedRecipe> {
  return (await apiRequest<{ recipe: SavedRecipe }>("/recipes/manual", { method: "POST", body: { recipe } })).recipe;
}

/** PATCH /recipes/:id: change some fields of your own recipe. */
export async function updateSavedRecipe(id: string, recipe: Partial<RecipeFields>): Promise<SavedRecipe> {
  return (
    await apiRequest<{ recipe: SavedRecipe }>(`/recipes/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: { recipe },
    })
  ).recipe;
}

/** PUT /recipes/:id/image: set or replace your own recipe's photo (the file itself as the body). */
export async function uploadRecipeImage(id: string, photo: Blob): Promise<SavedRecipe> {
  const res = await fetch(`${API_BASE_URL}/recipes/${encodeURIComponent(id)}/image`, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": photo.type || "application/octet-stream" },
    body: photo,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error || `Couldn't upload the photo (HTTP ${res.status})`);
  return body.recipe;
}

/** DELETE /recipes/:id/image: take the photo off your own recipe. */
export async function removeRecipeImage(id: string): Promise<SavedRecipe> {
  return (await apiRequest<{ recipe: SavedRecipe }>(`/recipes/${encodeURIComponent(id)}/image`, { method: "DELETE" }))
    .recipe;
}

/**
 * POST /recipes/scan: read one recipe from photos (cookbook pages, a handwritten card), in any order.
 * Nothing is saved: the result goes to the editor to check first.
 */
export async function scanRecipe(photos: Blob[], signal?: AbortSignal): Promise<RecipeResponse> {
  const form = new FormData();
  photos.forEach((photo, i) => form.append("photos", photo, `page-${i + 1}.jpg`));
  const res = await fetch(`${API_BASE_URL}/recipes/scan`, {
    method: "POST",
    credentials: "include",
    body: form,
    signal,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error || `Couldn't read the photos (HTTP ${res.status})`);
  return body.recipe;
}
