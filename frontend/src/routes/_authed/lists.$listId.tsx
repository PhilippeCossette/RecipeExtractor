import { useCallback } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { RemoveCircleIcon } from "@sketchicon/hugeicons";
import { StackPage } from "@/components/CardStack";
import { ListMenu } from "@/components/lists/ListMenu";
import { listColorClass, listColorKey } from "@/components/lists/listColors";
import { MoreMenuItem } from "@/components/MoreMenu";
import { NewSticker } from "@/components/NewSticker";
import { RecipeCard } from "@/components/RecipeCard";
import { useMarkListSeen } from "@/hooks/useUpdates";
import { listQuery, listsQuery, useList, useLists, useSetRecipeInList } from "@/hooks/useLists";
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
 * One list, opened from its card on /lists: its recipes as cards. The "⋯" next to the search bar
 * has Share (everyone), Edit and Delete (the owner); each recipe's "⋯" has Remove (people who can edit).
 */
function ListPage() {
  const { listId } = Route.useParams();
  const { session } = Route.useRouteContext();
  const list = useList(listId);
  const remove = useSetRecipeInList();
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  const goToLists = useNavigate();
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
  // Opening the list: what others added stops being new (the stickers stay for this visit)
  useMarkListSeen(listId, Boolean(l));
  // The list's own colour, or the one for its position (same as its card on /lists).
  const color = l?.color ?? summary?.color;
  const shown = filterRecipes(l?.recipes ?? [], filters);
  const menu =
    l && session ? (
      <ListMenu
        list={l}
        color={listColorKey(color, index >= 0 ? index : 1)}
        manage={l.permissions.manage}
        currentUserId={session.user.id}
        onDeleted={() => goToLists({ to: "/lists" })}
      />
    ) : null;

  return (
    <StackPage
      backTo="/lists"
      title={l?.name ?? summary?.name ?? "List"}
      // The recipe count is on the filter bar, so only say who shared it
      subtitle={l && !l.permissions.isOwner ? `Shared by ${l.people[0]?.name ?? "someone"}` : undefined}
      color={listColorClass(color, index >= 0 ? index : 1)}
      // No recipes means no search bar: the menu sits on its own row then
      actions={l && l.recipes.length === 0 ? menu : null}
    >
      {list.isError ? <p className="text-destructive text-sm">{list.error.message}</p> : null}
      {list.isPending ? <p className="text-sm font-semibold text-ink/70">Loading recipes...</p> : null}

      {l?.recipes.length === 0 ? (
        <p className="text-sm font-semibold text-ink/70">
          No recipes in this list yet. Open "All recipes" and use "Add to list".
        </p>
      ) : null}

      {l && l.recipes.length > 0 ? (
        <RecipeFilterBar value={filters} onChange={setFilters} recipes={l.recipes} shown={shown.length} actions={menu} />
      ) : null}
      {l && l.recipes.length > 0 && shown.length === 0 ? (
        <NoMatches onClear={() => setFilters({ q: undefined, source: undefined, time: undefined })} />
      ) : null}

      <div className="grid-cards">
        {shown.map((recipe) => (
          <RecipeCard
            key={recipe.id}
            recipe={recipe}
            badge={recipe.isNew ? <NewSticker by={recipe.addedBy} /> : null}
            menu={
              l?.permissions.edit ? (
                <MoreMenuItem
                  icon={RemoveCircleIcon}
                  destructive
                  disabled={remove.isPending && remove.variables?.recipeId === recipe.id}
                  onSelect={() => remove.mutate({ listId, recipeId: recipe.id, inList: false })}
                >
                  Remove from list
                </MoreMenuItem>
              ) : null
            }
          />
        ))}
      </div>
    </StackPage>
  );
}
