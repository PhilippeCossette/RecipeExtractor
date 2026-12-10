import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { AnimatePresence, motion } from "motion/react";
import { SketchIcon } from "sketchicon";
import { Cancel01Icon, CheckListIcon, Delete02Icon, PencilEdit02Icon } from "@sketchicon/hugeicons";
import { MoreMenu, MoreMenuItem } from "@/components/MoreMenu";
import { DemoNotice } from "@/components/DemoNotice";
import { TopBar } from "@/components/TopBar";
import { Link, createFileRoute } from "@tanstack/react-router";
import { AddToCartButton } from "@/components/cart/AddToCartButton";
import { AddToListDialog } from "@/components/lists/AddToListDialog";
import { RecipeCard } from "@/components/RecipeCard";
import { NoMatches, RecipeFilterBar } from "@/components/RecipeFilterBar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { savedRecipesQuery, useDeleteRecipes, useSavedRecipes } from "@/hooks/useSavedRecipes";
import { filterRecipes, RecipeFiltersSearchSchema, type RecipeFilters } from "@/utils/recipeFilters";
import { isDemoEmail } from "@/lib/demo";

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
  const { session } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const setFilters = useCallback(
    (patch: Partial<RecipeFilters>) =>
      // replace: typing in the search box shouldn't fill the back button's history
      navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true, resetScroll: false }),
    [navigate],
  );
  const all = recipes.data ?? [];
  const shown = filterRecipes(all, filters);

  // Select mode: null when off, otherwise the ids picked (to delete)
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const [confirming, setConfirming] = useState(false);
  // The recipe whose card "⋯" > "Delete recipe" was picked (asks first, like deleting several)
  const [deletingOne, setDeletingOne] = useState<string | null>(null);
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allShownSelected = selected !== null && shown.length > 0 && shown.every((r) => selected.has(r.id));

  // Escape leaves select mode (unless the confirm dialog is open: it closes first)
  useEffect(() => {
    if (!selected || confirming) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSelected(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, confirming]);

  return (
    <div className="flex flex-col gap-4">
      <TopBar title="Recipes" />
      {isDemoEmail(session.user.email) ? <DemoNotice /> : null}

      {recipes.isPending ? <p className="text-sm font-semibold text-ink/70">Loading...</p> : null}
      {recipes.isError ? <p className="text-sm font-semibold text-destructive">{recipes.error.message}</p> : null}
      {recipes.data?.length === 0 ? (
        <p className="text-sm font-semibold text-ink/70">
          Nothing saved yet.{" "}
          <Link to="/home" className="text-primary underline">
            Get a recipe
          </Link>
        </p>
      ) : null}

      {all.length > 0 ? (
        <RecipeFilterBar
          value={filters}
          onChange={setFilters}
          recipes={all}
          shown={shown.length}
          actions={
            <MoreMenu label="Recipes options">
              <MoreMenuItem icon={CheckListIcon} onSelect={() => setSelected(selected ? null : new Set())}>
                {selected ? "Stop selecting" : "Select recipes"}
              </MoreMenuItem>
            </MoreMenu>
          }
        />
      ) : null}

      {all.length > 0 && shown.length === 0 ? (
        <NoMatches onClear={() => setFilters({ q: undefined, source: undefined, time: undefined })} />
      ) : (
        <div className="grid-cards">
          {shown.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              selection={
                selected ? { selected: selected.has(recipe.id), onToggle: () => toggle(recipe.id) } : undefined
              }
              actions={
                <>
                  <AddToListDialog recipeId={recipe.id} recipeImage={recipe.image} buttonSize="icon-xl" />
                  <AddToCartButton recipeId={recipe.id} />
                </>
              }
              menu={[
                {
                  label: "Edit recipe",
                  icon: PencilEdit02Icon,
                  onClick: () => navigate({ to: "/recipes/$recipeId/edit", params: { recipeId: recipe.id } }),
                },
                { label: "Delete recipe", icon: Delete02Icon, destructive: true, onClick: () => setDeletingOne(recipe.id) },
              ]}
            />
          ))}
        </div>
      )}

      <SelectionBar
        selected={selected}
        allShownSelected={allShownSelected}
        onSelectAll={() =>
          setSelected(allShownSelected ? new Set() : new Set([...(selected ?? []), ...shown.map((r) => r.id)]))
        }
        onDelete={() => setConfirming(true)}
        onDone={() => setSelected(null)}
      />
      <DeleteRecipesDialog
        ids={deletingOne ? [deletingOne] : [...(selected ?? [])]}
        open={confirming || deletingOne !== null}
        onOpenChange={(open) => {
          if (open) return;
          setConfirming(false);
          setDeletingOne(null);
        }}
        onDeleted={() => {
          // A single delete (from a card's "⋯") leaves select mode as it was
          if (!deletingOne) setSelected(null);
          setConfirming(false);
          setDeletingOne(null);
        }}
      />
    </div>
  );
}

/** Floating bar above the bottom nav while selecting: done, how many, select all, delete. */
function SelectionBar({
  selected,
  allShownSelected,
  onSelectAll,
  onDelete,
  onDone,
}: {
  selected: Set<string> | null;
  allShownSelected: boolean;
  onSelectAll: () => void;
  onDelete: () => void;
  onDone: () => void;
}) {
  if (typeof document === "undefined") return null;
  const count = selected?.size ?? 0;

  // In <body>: the page transition transforms the page, which would break position: fixed
  return createPortal(
    <AnimatePresence>
      {selected ? (
        <motion.div
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 24, opacity: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="pointer-events-none fixed inset-x-0 bottom-28 z-40 px-4"
        >
          <div
            role="toolbar"
            aria-label="Selected recipes"
            className="pointer-events-auto mx-auto flex max-w-md items-center gap-2 rounded-full border-2 border-ink bg-paper p-2 text-ink shadow-doodle-lg"
          >
            <Button variant="ghost" pill size="icon" aria-label="Stop selecting" onClick={onDone} className="size-10 shrink-0">
              <SketchIcon icon={Cancel01Icon} size={18} aria-hidden />
            </Button>
            <span className="min-w-0 flex-1 truncate text-sm font-bold" aria-live="polite">
              {count === 0 ? "Tap recipes to select" : `${count} selected`}
            </span>
            <Button variant="ghost" pill onClick={onSelectAll} className="h-10 shrink-0 px-3">
              {allShownSelected ? "Unselect all" : "Select all"}
            </Button>
            <Button
              variant="destructive-solid"
              pill
              disabled={count === 0}
              onClick={onDelete}
              className="h-10 shrink-0 px-4"
            >
              <SketchIcon icon={Delete02Icon} size={18} aria-hidden />
              Delete
            </Button>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

function DeleteRecipesDialog({
  ids,
  open,
  onOpenChange,
  onDeleted,
}: {
  ids: string[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
}) {
  const del = useDeleteRecipes();
  const many = ids.length === 1 ? "this recipe" : `these ${ids.length} recipes`;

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
          <DialogTitle>Delete {many}?</DialogTitle>
          <DialogDescription>
            {ids.length === 1 ? "It's" : "They're"} removed from your recipes, your lists and the cart. This can't be
            undone.
          </DialogDescription>
        </DialogHeader>
        {del.isError ? <p className="text-sm text-destructive">{del.error.message}</p> : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive-solid"
            disabled={del.isPending || ids.length === 0}
            onClick={() =>
              del.mutate(ids, {
                onSuccess: (deleted) => {
                  toast.success(deleted.length === 1 ? "Recipe deleted" : `${deleted.length} recipes deleted`);
                  onDeleted();
                },
              })
            }
          >
            {del.isPending ? "Deleting..." : ids.length === 1 ? "Delete recipe" : `Delete ${ids.length} recipes`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
