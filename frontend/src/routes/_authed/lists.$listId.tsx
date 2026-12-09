import { useCallback, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { SketchIcon } from "sketchicon";
import { Delete02Icon, MoreHorizontalIcon, PencilEdit02Icon, UserGroupIcon } from "@sketchicon/hugeicons";
import { StackPage } from "@/components/CardStack";
import { ListForm } from "@/components/lists/ListForm";
import { ListIcon } from "@/components/lists/ListIcon";
import { AvatarStack } from "@/components/lists/PersonAvatar";
import { ShareListSheet } from "@/components/lists/ShareListSheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { listColorClass, listColorKey, type ListColor } from "@/components/lists/listColors";
import { RecipeCard } from "@/components/RecipeCard";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useDeleteList,
  listQuery,
  listsQuery,
  useList,
  useLists,
  useSetRecipeInList,
  useUpdateList,
} from "@/hooks/useLists";
import type { RecipeListDetail } from "@/types/list";
import { recipesLabel } from "@/utils";
import { filterRecipes, RecipeFiltersSearchSchema, type RecipeFilters } from "@/utils/recipeFilters";
import { NoMatches, RecipeFilterBar } from "@/components/RecipeFilterBar";

export const Route = createFileRoute("/_authed/lists/$listId")({
  // Search, filters and sort for the list's recipes live in the URL, so going back keeps them
  validateSearch: RecipeFiltersSearchSchema,
  // Load the data before the page shows (instant when cached), so it never opens on "Loading...".
  // .catch: if it fails, the page still opens and shows its own error.
  loader: ({ context: { queryClient }, params }) =>
    Promise.all([queryClient.ensureQueryData(listQuery(params.listId)), queryClient.ensureQueryData(listsQuery())]).catch(
      () => undefined,
    ),
  component: ListPage,
});

/**
 * One list, opened from its card on /lists: its recipes as cards, Share (everyone), Edit and Delete
 * (the owner), and Remove on each recipe (people who can edit).
 */
function ListPage() {
  const { listId } = Route.useParams();
  const { session } = Route.useRouteContext();
  const list = useList(listId);
  const remove = useSetRecipeInList();
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  const setFilters = useCallback(
    (patch: Partial<RecipeFilters>) =>
      navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true, resetScroll: false }),
    [navigate],
  );

  // Colour and cover come from the lists already loaded for /lists, so the page matches its card.
  const lists = useLists();
  const index = lists.data?.findIndex((l) => l.id === listId) ?? -1;
  const summary = index >= 0 ? lists.data?.[index] : undefined;
  const l = list.data;
  // The list's own colour, or the one for its position (same as its card on /lists).
  const color = l?.color ?? summary?.color;
  const shown = filterRecipes(l?.recipes ?? [], filters);

  return (
    <StackPage
      backTo="/lists"
      title={l?.name ?? summary?.name ?? "List"}
      subtitle={
        l
          ? l.permissions.isOwner
            ? recipesLabel(l.recipes.length)
            : `${recipesLabel(l.recipes.length)} · Shared by ${l.people[0]?.name ?? "someone"}`
          : "Loading..."
      }
      color={listColorClass(color, index >= 0 ? index : 1)}
      leading={<ListIcon coverImages={summary?.coverImages} />}
      actions={
        l && session ? (
          <ListMenu list={l} color={listColorKey(color, index >= 0 ? index : 1)} currentUserId={session.user.id} />
        ) : null
      }
    >
      {list.isError ? (
        <p className="text-destructive text-sm">{list.error.message}</p>
      ) : null}
      {list.isPending ? (
        <p className="text-sm font-semibold text-ink/70">Loading recipes...</p>
      ) : null}

      {l?.recipes.length === 0 ? (
        <p className="text-sm font-semibold text-ink/70">
          No recipes in this list yet. Open "All recipes" and use "Add to list".
        </p>
      ) : null}

      {l && l.recipes.length > 0 ? (
        <RecipeFilterBar value={filters} onChange={setFilters} recipes={l.recipes} shown={shown.length} />
      ) : null}
      {l && l.recipes.length > 0 && shown.length === 0 ? (
        <NoMatches onClear={() => setFilters({ q: undefined, source: undefined, time: undefined })} />
      ) : null}

      <div className="grid-cards">
        {shown.map((recipe) => (
          <RecipeCard
            key={recipe.id}
            recipe={recipe}
            actions={
              l?.permissions.edit ? (
                <Button
                  variant="destructive"
                  size="xl"
                  disabled={
                    remove.isPending && remove.variables?.recipeId === recipe.id
                  }
                  onClick={() =>
                    remove.mutate({
                      listId,
                      recipeId: recipe.id,
                      inList: false,
                    })
                  }
                >
                  Remove
                </Button>
              ) : null
            }
          />
        ))}
      </div>
    </StackPage>
  );
}

/** How hand-drawn the menu icons look: 0 = clean, 1.5 = default, ~3 = very wobbly. */
const ICON_ROUGHNESS = 3;

/**
 * The list's "⋯" menu (one round button, so the header never gets crowded on a phone):
 * Share / People for everyone, Edit and Delete for the owner. Each item opens its sheet or popup.
 */
function ListMenu({
  list,
  color,
  currentUserId,
}: {
  list: RecipeListDetail;
  color: ListColor;
  currentUserId: string;
}) {
  const [sharing, setSharing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const manage = list.permissions.manage;
  const members = list.people.length - 1; // not counting the owner

  return (
    <>
      {/* modal={false}: the sheet and popups opened from it get focus cleanly */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="List options"
            className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-ink bg-paper shadow-doodle-sm transition-transform outline-none hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/40 active:translate-y-0.5 active:shadow-none data-[state=open]:translate-y-0.5 data-[state=open]:shadow-none"
          >
            <SketchIcon icon={MoreHorizontalIcon} size={22} aria-hidden />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setSharing(true)}>
            <SketchIcon icon={UserGroupIcon} size={20} roughness={ICON_ROUGHNESS} aria-hidden />
            <span className="flex-1">{manage ? "Share" : "People"}</span>
            {members > 0 ? <AvatarStack people={list.people} /> : null}
          </DropdownMenuItem>
          {manage ? (
            <>
              <DropdownMenuItem onSelect={() => setEditing(true)}>
                <SketchIcon icon={PencilEdit02Icon} size={20} roughness={ICON_ROUGHNESS} aria-hidden />
                Edit list
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
                <SketchIcon icon={Delete02Icon} size={20} roughness={ICON_ROUGHNESS} aria-hidden />
                Delete list
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <ShareListSheet list={list} currentUserId={currentUserId} open={sharing} onOpenChange={setSharing} />
      {manage ? (
        <>
          <EditListDialog list={list} color={color} open={editing} onOpenChange={setEditing} />
          <DeleteListDialog listId={list.id} name={list.name} open={deleting} onOpenChange={setDeleting} />
        </>
      ) : null}
    </>
  );
}

/** Edit the list's name, description and colour (owner only). */
function EditListDialog({
  list,
  color,
  open,
  onOpenChange,
}: {
  list: RecipeListDetail;
  color: ListColor;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const update = useUpdateList(list.id);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit list</DialogTitle>
        </DialogHeader>
        <ListForm
          initial={{ name: list.name, description: list.description ?? "", color }}
          submitLabel="Save"
          onSave={(values) => update.mutateAsync(values)}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

/** Delete with a confirmation popup, then back to /lists. The recipes stay saved. */
function DeleteListDialog({
  listId,
  name,
  open,
  onOpenChange,
}: {
  listId: string;
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const del = useDeleteList({ leave: () => navigate({ to: "/lists" }) });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete "{name}"?</DialogTitle>
          <DialogDescription>
            The list goes away for everyone it's shared with. Its recipes stay in your saved recipes.
          </DialogDescription>
        </DialogHeader>
        {del.isError ? <p className="text-destructive text-sm">{del.error.message}</p> : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="destructive-solid" disabled={del.isPending} onClick={() => del.mutate(listId)}>
            {del.isPending ? "Deleting..." : "Delete list"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
