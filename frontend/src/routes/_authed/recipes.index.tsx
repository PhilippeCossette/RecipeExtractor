import { Link, createFileRoute } from "@tanstack/react-router";
import { AddToListDialog } from "@/components/lists/AddToListDialog";
import { RecipeCard } from "@/components/RecipeCard";
import { useSavedRecipes } from "@/hooks/useSavedRecipes";

export const Route = createFileRoute("/_authed/recipes/")({
  component: RecipesPage,
});

/** The signed-in user's saved recipes. The "All recipes" card on /lists opens this page too. */
function RecipesPage() {
  const recipes = useSavedRecipes();

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Saved recipes</h1>

      {recipes.isPending ? (
        <p className="text-muted-foreground text-sm">Loading...</p>
      ) : null}
      {recipes.isError ? (
        <p className="text-destructive text-sm">{recipes.error.message}</p>
      ) : null}
      {recipes.data?.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Nothing saved yet.{" "}
          <Link to="/home" className="underline">
            Get a recipe
          </Link>
        </p>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
        {recipes.data?.map((recipe) => (
          <RecipeCard
            key={recipe.id}
            recipe={recipe}
            actions={<AddToListDialog recipeId={recipe.id} />}
          />
        ))}
      </div>
    </div>
  );
}
