import { useRef, useState } from "react";
import { toast } from "sonner";
import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { RecipeEditor } from "@/components/RecipeEditor";
import { SCANNED_RECIPE_KEY } from "@/components/ScanPhotoDrawer";
import { TopBar } from "@/components/TopBar";
import { updateSavedRecipe } from "@/api/savedRecipes";
import { useCreateManualRecipe, useSaveRecipePhoto } from "@/hooks/useSavedRecipes";
import type { RecipeFields, RecipeResponse } from "@/types/recipe";

export const Route = createFileRoute("/_authed/recipes/scan")({
  component: CheckScannedRecipePage,
});

/** The scanned recipe as editor fields. */
function fieldsFromScan(recipe: RecipeResponse): RecipeFields {
  return {
    title: recipe.title ?? "",
    description: recipe.description ?? null,
    yield: recipe.yield ?? (recipe.servings ? String(recipe.servings) : null),
    timesMinutes: {
      prep: recipe.timesMinutes?.prep ?? null,
      cook: recipe.timesMinutes?.cook ?? null,
      total: recipe.timesMinutes?.total ?? null,
    },
    ingredients: recipe.ingredients ?? [],
    instructions: recipe.instructions ?? [],
  };
}

/**
 * After "Scan a photo" (ScanPhotoDrawer) has read a recipe: it opens here in the editor, to fix
 * anything the AI misread and add a photo of the dish, then save. Nothing is saved before that.
 */
function CheckScannedRecipePage() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const navigate = Route.useNavigate();
  // Read once: the editor keeps its own copy while you type
  const [scanned] = useState(() => {
    const recipe = queryClient.getQueryData<RecipeResponse>(SCANNED_RECIPE_KEY);
    return recipe ? fieldsFromScan(recipe) : null;
  });
  const create = useCreateManualRecipe();
  const savePhoto = useSaveRecipePhoto();
  // Set once the recipe exists: if its photo then fails to upload, trying again doesn't make a copy
  const createdId = useRef<string | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <TopBar title="Check the recipe" backTo="/recipes" />
      <div className="page-narrow flex flex-col gap-4">
        {scanned ? (
          <>
            <p className="rounded-2xl border-2 border-ink bg-doodle-mint px-4 py-3 text-sm font-semibold shadow-doodle-sm">
              Here's what we read. Fix anything that's off, add a photo of the dish if you like, then save.
            </p>
            <RecipeEditor
              initial={scanned}
              submitLabel="Save recipe"
              onSave={async (fields, photo) => {
                if (createdId.current) await updateSavedRecipe(createdId.current, fields);
                else createdId.current = (await create.mutateAsync(fields)).id;
                const recipeId = createdId.current;
                await savePhoto.mutateAsync({ id: recipeId, photo });
                toast.success(photo.kind === "new" ? "Recipe and photo saved" : "Recipe saved");
                queryClient.removeQueries({ queryKey: SCANNED_RECIPE_KEY });
                // replace: back from the new recipe skips this form
                await navigate({ to: "/recipes/$recipeId", params: { recipeId }, replace: true });
              }}
              onCancel={() => {
                queryClient.removeQueries({ queryKey: SCANNED_RECIPE_KEY });
                router.history.back();
              }}
            />
          </>
        ) : (
          // Opened from a refresh or an old link: the scan isn't kept
          <p className="text-sm font-semibold text-ink/70">
            Nothing scanned yet. Use <span className="font-bold">+ → Scan a photo</span> to read a recipe from a photo.{" "}
            <Link to="/recipes" className="text-primary underline">
              Back to recipes
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
