import { Link, createFileRoute } from "@tanstack/react-router";
import { TopBar } from "@/components/TopBar";
import { motion } from "motion/react";
import { z } from "zod";
import { AddToCartButton } from "@/components/cart/AddToCartButton";
import { AddToListDialog } from "@/components/lists/AddToListDialog";
import { RecipeResult } from "@/components/RecipeResult";
import { savedRecipeQuery, useSavedRecipe } from "@/hooks/useSavedRecipes";

const SearchSchema = z.object({
  already: z.boolean().optional().catch(undefined), // set when the link had been saved before
});

export const Route = createFileRoute("/_authed/recipes/$recipeId")({
  validateSearch: SearchSchema,
  // Load the data before the page shows (instant when cached), so it never opens on "Loading...".
  // .catch: if it fails, the page still opens and shows its own error.
  loader: ({ context: { queryClient }, params }) =>
    queryClient.ensureQueryData(savedRecipeQuery(params.recipeId)).catch(() => undefined),
  component: SavedRecipePage,
});

/** One saved recipe: photo, stats, ingredients and steps, with "Save to list" and the lists it's in. */
function SavedRecipePage() {
  const { recipeId } = Route.useParams();
  const { already } = Route.useSearch();
  const recipe = useSavedRecipe(recipeId);
  const lists = recipe.data?.lists ?? [];

  return (
    <div className="flex flex-col gap-4">
      <TopBar title="Recipe" backTo="/recipes" />
      <div className="page-narrow flex flex-col gap-4">
        {already ? (
          <motion.p
            role="status"
            initial={{ opacity: 0, y: -8, rotate: -2 }}
            animate={{ opacity: 1, y: 0, rotate: -1 }}
            transition={{ type: "spring", visualDuration: 0.3, bounce: 0.4 }}
            className="w-fit rounded-xl border-2 border-ink bg-doodle-lemon px-3 py-2 text-sm font-semibold shadow-doodle-sm"
          >
            You already saved this recipe, so here it is.
          </motion.p>
        ) : null}

        {recipe.isPending ? <RecipeSkeleton /> : null}
        {recipe.isError ? (
          <div className="flex flex-col items-start gap-3">
            <p className="text-sm font-semibold text-destructive">{recipe.error.message}</p>
          </div>
        ) : null}

        {recipe.data ? (
          <RecipeResult
            recipe={recipe.data.data}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {/* Someone else's recipe, opened through a list shared with you: only its owner saves it to lists */}
                {recipe.data.isMine ? (
                  <AddToListDialog
                    recipeId={recipe.data.id}
                    recipeImage={recipe.data.image}
                    inLists={lists}
                    showLabel
                    buttonSize="lg"
                  />
                ) : null}
                {/* Any recipe you can open can go in the household's cart */}
                <AddToCartButton recipeId={recipe.data.id} showLabel />
                {lists.map((list) => (
                  <Link
                    key={list.id}
                    to="/lists/$listId"
                    params={{ listId: list.id }}
                    className="rounded-full border-2 border-ink bg-paper px-3 py-1 text-xs font-bold shadow-doodle-sm transition-transform hover:-translate-y-0.5"
                  >
                    {list.name}
                  </Link>
                ))}
              </div>
            }
          />
        ) : null}
      </div>
    </div>
  );
}

/** Pulsing shapes in the page's layout while the recipe loads. */
function RecipeSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-label="Loading recipe">
      <div className="aspect-4/3 animate-pulse rounded-3xl border-2 border-ink/20 bg-muted sm:aspect-video" />
      <div className="flex flex-col gap-2">
        <div className="h-9 w-3/4 animate-pulse rounded-lg bg-muted" />
        <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
    </div>
  );
}
