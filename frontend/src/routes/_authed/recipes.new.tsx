import { createFileRoute, useRouter } from "@tanstack/react-router";
import { RecipeEditor } from "@/components/RecipeEditor";
import { TopBar } from "@/components/TopBar";
import { useCreateManualRecipe } from "@/hooks/useSavedRecipes";

export const Route = createFileRoute("/_authed/recipes/new")({
  component: NewRecipePage,
});

/** "Write it myself" (the "+" menu): a recipe from scratch, then its page. */
function NewRecipePage() {
  const create = useCreateManualRecipe();
  const navigate = Route.useNavigate();
  const router = useRouter();

  return (
    <div className="flex flex-col gap-4">
      <TopBar title="New recipe" backTo="/recipes" />
      <div className="page-narrow">
        <RecipeEditor
          submitLabel="Save recipe"
          onSave={async (fields) => {
            const recipe = await create.mutateAsync(fields);
            // replace: back from the new recipe skips the empty form
            await navigate({ to: "/recipes/$recipeId", params: { recipeId: recipe.id }, replace: true });
          }}
          onCancel={() => router.history.back()}
        />
      </div>
    </div>
  );
}
