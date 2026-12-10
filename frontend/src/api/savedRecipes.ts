import type { RecipeFields, RecipeResponse, SavedRecipe, SavedRecipeSummary } from "@/types/recipe";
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
  return (await apiRequest<{ recipe: SavedRecipe }>(`/recipes/${encodeURIComponent(id)}`, { method: "PATCH", body: { recipe } }))
    .recipe;
}
