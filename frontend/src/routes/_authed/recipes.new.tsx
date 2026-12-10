import { useRef } from "react";
import { toast } from "sonner";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { RecipeEditor } from "@/components/RecipeEditor";
import { TopBar } from "@/components/TopBar";
import { useCreateManualRecipe, useSaveRecipePhoto } from "@/hooks/useSavedRecipes";
import { updateSavedRecipe } from "@/api/savedRecipes";

export const Route = createFileRoute("/_authed/recipes/new")({
  component: NewRecipePage,
});

/** "Write it myself" (the "+" menu): a recipe from scratch, then its page. */
function NewRecipePage() {
  const create = useCreateManualRecipe();
  const savePhoto = useSaveRecipePhoto();
  // Set once the recipe exists: if the photo upload then fails, trying again updates it instead of making a copy
  const createdId = useRef<string | null>(null);
  const navigate = Route.useNavigate();
  const router = useRouter();

  return (
    <div className="flex flex-col gap-4">
      <TopBar title="New recipe" backTo="/recipes" />
      <div className="page-narrow">
        <RecipeEditor
          submitLabel="Save recipe"
          onSave={async (fields, photo) => {
            if (createdId.current) await updateSavedRecipe(createdId.current, fields);
            else createdId.current = (await create.mutateAsync(fields)).id;
            const recipeId = createdId.current;
            await savePhoto.mutateAsync({ id: recipeId, photo });
            toast.success(photo.kind === "new" ? "Recipe and photo saved" : "Recipe saved");
            // replace: back from the new recipe skips the empty form
            await navigate({ to: "/recipes/$recipeId", params: { recipeId }, replace: true });
          }}
          onCancel={() => router.history.back()}
        />
      </div>
    </div>
  );
}
