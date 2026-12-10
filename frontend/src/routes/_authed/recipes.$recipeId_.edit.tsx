import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { z } from "zod";
import { RecipeEditor } from "@/components/RecipeEditor";
import { TopBar } from "@/components/TopBar";
import { savedRecipeQuery, useSaveRecipePhoto, useSavedRecipe, useUpdateRecipe } from "@/hooks/useSavedRecipes";
import type { RecipeFields, SavedRecipe } from "@/types/recipe";

const SearchSchema = z.object({
  // The part to open at ("Add your own ingredients" opens the ingredients)
  focus: z.enum(["details", "ingredients", "steps"]).optional().catch(undefined),
});

export const Route = createFileRoute("/_authed/recipes/$recipeId_/edit")({
  validateSearch: SearchSchema,
  loader: ({ context: { queryClient }, params }) =>
    queryClient.ensureQueryData(savedRecipeQuery(params.recipeId)).catch(() => undefined),
  component: EditRecipePage,
});

/** The fields the editor shows, from a saved recipe (older ones may have "servings" instead of a yield). */
function fieldsOf(recipe: SavedRecipe): RecipeFields {
  const data = recipe.data;
  return {
    title: data.title ?? recipe.title,
    description: data.description ?? null,
    yield: data.yield ?? (data.servings ? String(data.servings) : null),
    timesMinutes: {
      prep: data.timesMinutes?.prep ?? null,
      cook: data.timesMinutes?.cook ?? null,
      total: data.timesMinutes?.total ?? null,
    },
    ingredients: data.ingredients ?? [],
    instructions: (data.instructions ?? []).map((s) => ({ section: s.section ?? null, text: s.text })),
  };
}

/** Fill in or fix your own recipe, then back to it. */
function EditRecipePage() {
  const { recipeId } = Route.useParams();
  const { focus } = Route.useSearch();
  const recipe = useSavedRecipe(recipeId);
  const update = useUpdateRecipe(recipeId);
  const savePhoto = useSaveRecipePhoto();
  const navigate = Route.useNavigate();
  const back = () => navigate({ to: "/recipes/$recipeId", params: { recipeId }, replace: true });

  return (
    <div className="flex flex-col gap-4">
      <TopBar title="Edit recipe" backTo="/recipes/$recipeId" />
      <div className="page-narrow">
        {recipe.isPending ? <p className="text-sm font-semibold text-ink/70">Loading...</p> : null}
        {recipe.isError ? <p className="text-sm font-semibold text-destructive">{recipe.error.message}</p> : null}
        {recipe.data && !recipe.data.isMine ? (
          <p className="text-sm font-semibold text-ink/70">Only the person who saved this recipe can change it.</p>
        ) : null}
        {recipe.data?.isMine ? (
          <RecipeEditor
            initial={fieldsOf(recipe.data)}
            initialImage={recipe.data.image}
            focus={focus}
            submitLabel="Save changes"
            onSave={async (fields, photo) => {
              await update.mutateAsync(fields);
              await savePhoto.mutateAsync({ id: recipeId, photo });
              toast.success(
                photo.kind === "new" ? "Changes and photo saved" : photo.kind === "remove" ? "Changes saved, photo removed" : "Changes saved",
              );
              await back();
            }}
            onCancel={back}
          />
        ) : null}
      </div>
    </div>
  );
}
