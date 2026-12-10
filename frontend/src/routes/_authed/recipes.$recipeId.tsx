import { useState } from "react";
import { toast } from "sonner";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { motion } from "motion/react";
import { Delete02Icon, PencilEdit02Icon } from "@sketchicon/hugeicons";
import { z } from "zod";
import { TopBar } from "@/components/TopBar";
import { AddToCartButton } from "@/components/cart/AddToCartButton";
import { AddToListDialog } from "@/components/lists/AddToListDialog";
import { MoreMenu, MoreMenuItem } from "@/components/MoreMenu";
import { RecipeResult, type FillPart } from "@/components/RecipeResult";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { savedRecipeQuery, useDeleteRecipes, useSavedRecipe } from "@/hooks/useSavedRecipes";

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

/**
 * One saved recipe: photo, stats, ingredients and steps, with "Save to list" / "Add to cart" under
 * the title. Your own recipe also has a "⋯" (edit, delete) and
 * "Add your own..." where something is missing.
 */
function SavedRecipePage() {
  const { recipeId } = Route.useParams();
  const { already } = Route.useSearch();
  const recipe = useSavedRecipe(recipeId);
  const navigate = Route.useNavigate();
  const [deleting, setDeleting] = useState(false);
  const data = recipe.data;
  const lists = data?.lists ?? [];
  const edit = (focus?: FillPart) =>
    navigate({ to: "/recipes/$recipeId/edit", params: { recipeId }, search: { focus } });

  return (
    <div className="flex flex-col gap-4">
      <TopBar title="Recipe" backTo="/recipes" />
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 lg:max-w-6xl">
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

        {data ? (
          <RecipeResult
            recipe={data.data}
            onFill={data.isMine ? edit : undefined}
            actions={
              // Fixed spots: the buttons keep their size whatever they say
              <div className="flex items-start gap-2">
                <div className={data.isMine ? "grid min-w-0 flex-1 grid-cols-2 gap-2" : "grid min-w-0 flex-1 grid-cols-1"}>
                  {/* Someone else's recipe, opened through a list shared with you: only its owner saves it to lists */}
                  {data.isMine ? (
                    <AddToListDialog
                      recipeId={data.id}
                      recipeImage={data.image}
                      inLists={lists}
                      showLabel
                      buttonSize="lg"
                    />
                  ) : null}
                  {/* Any recipe you can open can go in the household's cart */}
                  <AddToCartButton recipeId={data.id} showLabel />
                </div>
                {data.isMine ? (
                  <MoreMenu label="Recipe options" className="size-10">
                    <MoreMenuItem icon={PencilEdit02Icon} onSelect={() => edit()}>
                      Edit recipe
                    </MoreMenuItem>
                    <DropdownMenuSeparator />
                    <MoreMenuItem icon={Delete02Icon} destructive onSelect={() => setDeleting(true)}>
                      Delete recipe
                    </MoreMenuItem>
                  </MoreMenu>
                ) : null}
              </div>
            }
          />
        ) : null}
        {data?.isMine ? (
          <DeleteRecipeDialog recipeId={data.id} title={data.title} open={deleting} onOpenChange={setDeleting} />
        ) : null}
      </div>
    </div>
  );
}

/** "Delete recipe" from the "⋯": asks first, then back to the recipes. */
function DeleteRecipeDialog({
  recipeId,
  title,
  open,
  onOpenChange,
}: {
  recipeId: string;
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const del = useDeleteRecipes();
  const navigate = useNavigate();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) del.reset();
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete "{title}"?</DialogTitle>
          <DialogDescription>
            It's removed from your recipes, your lists and the cart. This can't be undone.
          </DialogDescription>
        </DialogHeader>
        {del.isError ? <p className="text-sm text-destructive">{del.error.message}</p> : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive-solid"
            disabled={del.isPending}
            onClick={async () => {
              // Leave first, so the deleted recipe's page isn't refetched (it would be a 404).
              // This dialog is gone by then, so the outcome shows as a toast.
              await navigate({ to: "/recipes", replace: true });
              del.mutate([recipeId], {
                onSuccess: () => toast.success("Recipe deleted"),
                onError: (err) => toast.error(`Couldn't delete "${title}": ${err.message}`),
              });
            }}
          >
            {del.isPending ? "Deleting..." : "Delete recipe"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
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
