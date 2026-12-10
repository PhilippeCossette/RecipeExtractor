import { useState } from "react";
import { AnimatePresence, motion, type Variants } from "motion/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { SketchIcon } from "sketchicon";
import { BookmarkCheck02Icon, PlusSignIcon, SaveIcon, Tick02Icon } from "@sketchicon/hugeicons";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { createList, addRecipeToList } from "@/api/lists";
import { getSavedRecipe } from "@/api/savedRecipes";
import { useLists, useSetRecipeInList } from "@/hooks/useLists";
import type { ListRef } from "@/types/list";
import { recipesLabel } from "@/utils";
import { ListForm } from "./ListForm";
import { ListIcon } from "./ListIcon";
import { listColorClass } from "./listColors";

/** How hand-drawn the icons look: 0 = clean, 1.5 = default, ~3 = very wobbly. */
const ICON_ROUGHNESS = 3;

/** Rows slide in one after the other when the sheet opens (once, like the "+" menu). Opacity + y only, so it stays smooth. */
const listVariants: Variants = {
  open: { transition: { staggerChildren: 0.03, delayChildren: 0.08 } },
  closed: {},
};
const rowVariants: Variants = {
  open: { opacity: 1, y: 0, transition: { type: "spring", visualDuration: 0.25, bounce: 0.2 } },
  closed: { opacity: 0, y: 8 },
};

/** A tiny buzz on phones that support it, so a tap feels physical. */
const buzz = () => navigator.vibrate?.(8);

const listsLabel = (n: number) => (n === 1 ? "1 list" : `${n} lists`);

/**
 * "Save to list" sheet for one recipe: slides up from the bottom with one compact row per list.
 * Tap a row to put the recipe in or take it out: the tick and the count change straight away,
 * then the server catches up (on an error the row goes back and a message shows).
 * "New list" opens a small form under the rows; the recipe goes into the new list right away.
 * `inLists`: the lists the recipe is already in. Leave it out when you don't have them (e.g. on a
 * recipe card): they're loaded when the sheet opens.
 * `showLabel`: a wide "Save to list" / "Saved in 2 lists" button instead of just the icon.
 */
export function AddToListDialog({
  recipeId,
  recipeImage,
  inLists,
  buttonSize = "xl",
  showLabel = false,
}: {
  recipeId: string;
  inLists?: ListRef[];
  /** The recipe's photo: ticking a list shows it as the list's cover right away (no photo: the cover stays). */
  recipeImage?: string | null;
  buttonSize?: "sm" | "lg" | "xl" | "icon-lg" | "icon-xl";
  showLabel?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /**
   * Taps the server hasn't confirmed yet, shown instead of the server's answer: listId -> the tick and
   * the recipe count right after the tap. The count is frozen too, because the lists and the recipe
   * refresh separately and mixing an old one with a new one would show a wrong number for a moment.
   */
  const [pending, setPending] = useState<Record<string, { inList: boolean; count: number }>>({});
  const lists = useLists();
  const setInList = useSetRecipeInList();
  const queryClient = useQueryClient();
  // Same key as useSavedRecipe, so it refreshes after a tap (useSetRecipeInList refreshes "saved-recipes")
  const recipe = useQuery({
    queryKey: ["saved-recipes", recipeId],
    queryFn: () => getSavedRecipe(recipeId),
    enabled: open && !inLists,
  });
  const currentLists = inLists ?? recipe.data?.lists;
  const serverIds = new Set((currentLists ?? []).map((l) => l.id));
  const isIn = (listId: string) => pending[listId]?.inList ?? serverIds.has(listId);
  const countOf = (list: { id: string; recipeCount: number }) => pending[list.id]?.count ?? list.recipeCount;
  // The newest recipe with a photo is a list's cover, so adding this one makes its photo the cover;
  // without a photo the cover doesn't change. Once the server answers, its cover is this same photo.
  const coverOf = (list: { id: string; coverImages: string[] }) =>
    pending[list.id]?.inList && recipeImage ? [recipeImage, ...list.coverImages] : list.coverImages;
  // Lists you can add to: your own, and shared ones where you're an editor. `index` is the list's place on
  // the Lists page, so a list without its own colour gets the same one as there.
  const editable = (lists.data ?? []).map((list, index) => ({ list, index })).filter(({ list }) => list.role !== "viewer");
  const savedCount = editable.filter(({ list }) => isIn(list.id)).length;
  const ready = !lists.isPending && !!currentLists;
  const noLists = !lists.isPending && editable.length === 0;

  const toggle = (list: { id: string; name: string; recipeCount: number }) => {
    const listId = list.id;
    const next = !isIn(listId);
    buzz();
    setError(null);
    setPending((p) => ({ ...p, [listId]: { inList: next, count: Math.max(countOf(list) + (next ? 1 : -1), 0) } }));
    // mutateAsync, not mutate: mutate's own callbacks only run for the LAST call, so quick taps on
    // two lists would leave the first one stuck. The hook's onSuccess refreshes the lists before this resolves.
    setInList
      .mutateAsync({ listId, recipeId, inList: next })
      .then(() =>
        toast.success(next ? `Saved to ${list.name}` : `Removed from ${list.name}`, { id: `list-${listId}-${recipeId}` }),
      )
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Couldn't update the list."))
      .finally(() =>
        setPending(({ [listId]: _settled, ...rest }) => rest),
      );
  };

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setCreating(false);
      setError(null);
    }
  };

  const savedOnServer = currentLists?.length ?? 0;

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerTrigger asChild>
        {showLabel ? (
          // Full width of its spot, so "Save to list" / "In 2 lists" never resizes it
          <Button
            variant={savedOnServer > 0 ? "soft" : "default"}
            size={buttonSize}
            className="w-full min-w-0 gap-1.5 px-2.5 sm:gap-2 sm:px-5"
            aria-label={savedOnServer > 0 ? `Saved in ${listsLabel(savedOnServer)}` : "Save to list"}
          >
            <SketchIcon
              icon={savedOnServer > 0 ? BookmarkCheck02Icon : SaveIcon}
              size={22}
              roughness={ICON_ROUGHNESS}
              aria-hidden
            />
            {/* Short enough for small phones: the bookmark-tick icon already says it's saved */}
            <span className="truncate">{savedOnServer > 0 ? `In ${listsLabel(savedOnServer)}` : "Save to list"}</span>
          </Button>
        ) : (
          <Button variant="soft" size={buttonSize} aria-label="Save to list" className="@max-[17rem]/card:size-11">
            <SketchIcon icon={SaveIcon} size={28} roughness={ICON_ROUGHNESS} aria-hidden />
          </Button>
        )}
      </DrawerTrigger>

      <DrawerContent className="bg-background text-ink">
        <div className="flex min-h-0 w-full flex-1 flex-col gap-3 overflow-y-auto overscroll-contain *:shrink-0 px-4 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6">
          {/* Stays at the top while the lists scroll under it */}
          <div className="sticky -top-2 z-10 -mx-4 -mt-2 flex items-end gap-3 bg-background px-4 pt-2 pb-1 sm:-mx-6 sm:px-6">
            <div className="min-w-0 flex-1">
              <DrawerTitle className="font-heading text-xl leading-tight font-semibold text-ink">
                Save to list
              </DrawerTitle>
              {/* Plain text, no animation: the number just changes in place */}
              <DrawerDescription className="text-xs font-semibold text-ink/70 tabular-nums">
                {!ready ? "Loading your lists..." : savedCount > 0 ? `In ${listsLabel(savedCount)}` : "Not in any list yet"}
              </DrawerDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>

          <div className="overflow-hidden rounded-2xl border-2 border-ink bg-paper shadow-doodle">
            {!ready ? (
              <RowsSkeleton />
            ) : (
              <motion.ul variants={listVariants} initial="closed" animate="open">
                {editable.map(({ list, index }) => {
                  const checked = isIn(list.id);
                  return (
                    <motion.li key={list.id} variants={rowVariants} className="border-b-2 border-dashed border-ink/15">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        onClick={() => toggle(list)}
                        className="flex h-14 w-full items-center gap-3 px-3 text-left outline-none transition-colors hover:bg-muted focus-visible:bg-muted active:bg-muted"
                      >
                        <span
                          aria-hidden
                          className={cn(
                            "grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg border-2 border-ink",
                            listColorClass(list.color, index),
                          )}
                        >
                          {/* No key: the same image swaps its photo once the new one has loaded (no flash of colour) */}
                          <ListIcon coverImages={coverOf(list)} size={16} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold">{list.name}</span>
                          <span className="block text-xs font-semibold text-ink/65 tabular-nums">
                            {recipesLabel(countOf(list))}
                            {list.role === "editor" ? ` · ${list.ownerName}'s list` : null}
                          </span>
                        </span>
                        <TickCircle checked={checked} />
                      </button>
                    </motion.li>
                  );
                })}

                {/* New list: a row that opens into the form (CSS grid-rows: smooth, no layout jumps) */}
                <motion.li variants={rowVariants}>
                  {noLists ? null : (
                    <button
                      type="button"
                      aria-expanded={creating}
                      onClick={() => setCreating((c) => !c)}
                      className="flex h-14 w-full items-center gap-3 px-3 text-left text-sm font-bold text-primary outline-none transition-colors hover:bg-muted focus-visible:bg-muted"
                    >
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg border-2 border-dashed border-primary/60">
                        <SketchIcon
                          icon={PlusSignIcon}
                          size={16}
                          roughness={ICON_ROUGHNESS}
                          aria-hidden
                          className={cn("transition-transform duration-200", creating && "rotate-45")}
                        />
                      </span>
                      {creating ? "Cancel" : "New list"}
                    </button>
                  )}
                  <div
                    className={cn(
                      "grid transition-[grid-template-rows] duration-300 ease-out",
                      creating || noLists ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                    )}
                  >
                    <div className="overflow-hidden" inert={!(creating || noLists)}>
                      <div className="px-3 pt-1 pb-3">
                        {noLists ? (
                          <p className="mb-2 text-sm font-semibold text-ink/70">No lists yet. Make your first one:</p>
                        ) : null}
                        <ListForm
                          compact
                          submitLabel="Create"
                          onSave={async ({ name, color }) => {
                            const list = await createList({ name, color });
                            await addRecipeToList(list.id, recipeId);
                            await Promise.all([
                              queryClient.invalidateQueries({ queryKey: ["lists"] }),
                              queryClient.invalidateQueries({ queryKey: ["saved-recipes"] }),
                            ]);
                            toast.success(`Made ${list.name} and saved the recipe to it`);
                          }}
                          onDone={() => {
                            buzz();
                            setCreating(false);
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </motion.li>
              </motion.ul>
            )}
          </div>

          {error ? (
            <p role="alert" className="text-sm font-semibold text-destructive">
              {error}
            </p>
          ) : null}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

/** The round tick on the right of a row: empty ring, or a blue disc with a tick that pops in. */
export function TickCircle({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-full border-2 border-ink transition-colors duration-150",
        checked ? "bg-doodle-action text-paper" : "bg-paper",
      )}
    >
      <AnimatePresence initial={false}>
        {checked ? (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0, transition: { duration: 0.1 } }}
            transition={{ type: "spring", visualDuration: 0.2, bounce: 0.5 }}
            className="grid"
          >
            <SketchIcon icon={Tick02Icon} size={16} roughness={2} />
          </motion.span>
        ) : null}
      </AnimatePresence>
    </span>
  );
}

/** Placeholder rows, the same height as the real ones, so the sheet doesn't jump when the lists arrive. */
function RowsSkeleton() {
  return (
    <ul aria-hidden>
      {[0, 1, 2].map((i) => (
        <li key={i} className="flex h-14 items-center gap-3 border-b-2 border-dashed border-ink/15 px-3 last:border-b-0">
          <span className="size-8 animate-pulse rounded-lg bg-muted" />
          <span className="h-3 w-1/3 animate-pulse rounded bg-muted" />
        </li>
      ))}
    </ul>
  );
}
