import { useCallback } from "react";
import { TopBar } from "@/components/TopBar";
import { Link, createFileRoute } from "@tanstack/react-router";
import { AddToCartButton } from "@/components/cart/AddToCartButton";
import { AddToListDialog } from "@/components/lists/AddToListDialog";
import { RecipeCard } from "@/components/RecipeCard";
import { NoMatches, RecipeFilterBar } from "@/components/RecipeFilterBar";
import { savedRecipesQuery, useSavedRecipes } from "@/hooks/useSavedRecipes";
import { filterRecipes, RecipeFiltersSearchSchema, type RecipeFilters } from "@/utils/recipeFilters";

export const Route = createFileRoute("/_authed/recipes/")({
  // Search, filters and sort live in the URL (?q=&source=&time=&sort=), so going back keeps them
  validateSearch: RecipeFiltersSearchSchema,
  // Load the data before the page shows (instant when cached), so it never opens on "Loading...".
  // .catch: if it fails, the page still opens and shows its own error.
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(savedRecipesQuery()).catch(() => undefined),
  component: RecipesPage,
});

/** The signed-in user's saved recipes, with search, filters and sort. The "All recipes" card on /lists opens this page too. */
function RecipesPage() {
  const recipes = useSavedRecipes();
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  const setFilters = useCallback(
    (patch: Partial<RecipeFilters>) =>
      // replace: typing in the search box shouldn't fill the back button's history
      navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true, resetScroll: false }),
    [navigate],
  );
  const all = recipes.data ?? [];
  const shown = filterRecipes(all, filters);

  return (
    <div className="flex flex-col gap-4">
      <TopBar title="Recipes" />

      {recipes.isPending ? <p className="text-sm font-semibold text-ink/60">Loading...</p> : null}
      {recipes.isError ? <p className="text-sm font-semibold text-destructive">{recipes.error.message}</p> : null}
      {recipes.data?.length === 0 ? (
        <p className="text-sm font-semibold text-ink/60">
          Nothing saved yet.{" "}
          <Link to="/home" className="text-primary underline">
            Get a recipe
          </Link>
        </p>
      ) : null}

      {all.length > 0 ? (
        <RecipeFilterBar value={filters} onChange={setFilters} recipes={all} shown={shown.length} />
      ) : null}

      {all.length > 0 && shown.length === 0 ? (
        <NoMatches onClear={() => setFilters({ q: undefined, source: undefined, time: undefined })} />
      ) : (
        <div className="grid-cards">
          {shown.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              actions={
                <>
                  <AddToListDialog recipeId={recipe.id} recipeImage={recipe.image} buttonSize="icon-xl" />
                  <AddToCartButton recipeId={recipe.id} />
                </>
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
