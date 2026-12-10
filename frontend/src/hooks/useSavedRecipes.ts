import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { deleteSavedRecipe, deleteSavedRecipes, getSavedRecipe, listSavedRecipes } from "@/api/savedRecipes";
import { CART_KEY } from "@/hooks/useCart";
import { LISTS_KEY } from "@/hooks/useLists";

const SAVED_RECIPES_KEY = ["saved-recipes"] as const;

/** The signed-in user's saved recipes (/recipes page). Also used by route loaders, so a page opens with its data. */
export const savedRecipesQuery = () => queryOptions({ queryKey: SAVED_RECIPES_KEY, queryFn: listSavedRecipes });

/** One saved recipe with all its data. */
export const savedRecipeQuery = (id: string) =>
  queryOptions({ queryKey: [...SAVED_RECIPES_KEY, id], queryFn: () => getSavedRecipe(id) });

export function useSavedRecipes() {
  return useQuery(savedRecipesQuery());
}

export function useSavedRecipe(id: string) {
  return useQuery(savedRecipeQuery(id));
}

/** Delete a saved recipe, then refresh the recipes list. */
export function useDeleteRecipe() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteSavedRecipe(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SAVED_RECIPES_KEY }),
  });
}

/** Delete several saved recipes at once. They also leave lists and the cart, so those refresh too. */
export function useDeleteRecipes() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => deleteSavedRecipes(ids),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: SAVED_RECIPES_KEY }),
        queryClient.invalidateQueries({ queryKey: LISTS_KEY }),
        queryClient.invalidateQueries({ queryKey: CART_KEY }),
      ]),
  });
}
