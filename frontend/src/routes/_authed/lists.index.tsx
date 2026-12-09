import { useCallback } from "react";
import { TopBar } from "@/components/TopBar";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { CardStack, StackCard } from "@/components/CardStack";
import { ALL_RECIPES_COLOR, AllRecipesIcon, ListIcon } from "@/components/lists/ListIcon";
import { listColorClass } from "@/components/lists/listColors";
import { FilterChip, SearchField } from "@/components/SearchField";
import { Button } from "@/components/ui/button";
import { listsQuery, useLists } from "@/hooks/useLists";
import { savedRecipesQuery, useSavedRecipes } from "@/hooks/useSavedRecipes";
import type { RecipeList } from "@/types/list";
import { recipesLabel } from "@/utils";

/** Search and "mine / shared" filter, kept in the URL (?q=asian&show=shared) so going back keeps them. */
const SearchSchema = z.object({
  q: z.string().max(100).optional().catch(undefined),
  show: z.enum(["mine", "shared"]).optional().catch(undefined),
});
type ListFilters = z.infer<typeof SearchSchema>;

export const Route = createFileRoute("/_authed/lists/")({
  validateSearch: SearchSchema,
  // Load the data before the page shows (instant when cached), so it never opens on "Loading...".
  // .catch: if it fails, the page still opens and shows its own error.
  loader: ({ context: { queryClient } }) =>
    Promise.all([queryClient.ensureQueryData(listsQuery()), queryClient.ensureQueryData(savedRecipesQuery())]).catch(
      () => undefined,
    ),
  component: ListsPage,
});

/** Lowercase, without accents, so "dejeuner" finds "Déjeuner". */
const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const peopleLabel = (n: number) => (n === 1 ? "1 person" : `${n} people`);

/** "4 recipes", plus who shared it / how many people it's shared with. */
function listSubtitle(list: RecipeList) {
  if (list.role !== "owner") return `${recipesLabel(list.recipeCount)} · Shared by ${list.ownerName}`;
  if (list.memberCount > 0) return `${recipesLabel(list.recipeCount)} · Shared with ${peopleLabel(list.memberCount)}`;
  return recipesLabel(list.recipeCount);
}

/**
 * The user's lists as a stack of cards, with a search box and (when some lists are shared) a
 * "Mine / Shared with me" filter. "All recipes" (pinned on top) opens /recipes; each list opens its page.
 */
function ListsPage() {
  const lists = useLists();
  const saved = useSavedRecipes();
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  const setFilters = useCallback(
    (patch: Partial<ListFilters>) =>
      navigate({
        search: (prev) => ({ ...prev, ...patch }),
        replace: true,
        resetScroll: false,
      }),
    [navigate],
  );
  const setQuery = useCallback((q: string) => setFilters({ q: q || undefined }), [setFilters]);

  // Each list keeps its colour from its place in the full list, even when others are hidden
  const all = (lists.data ?? []).map((list, index) => ({ list, index }));
  const hasShared = all.some(({ list }) => list.role !== "owner");
  const words = normalize(filters.q ?? "")
    .split(/\s+/)
    .filter(Boolean);
  const shown = all.filter(({ list }) => {
    if (filters.show === "mine" && list.role !== "owner") return false;
    if (filters.show === "shared" && list.role === "owner") return false;
    const haystack = normalize(`${list.name} ${list.description ?? ""} ${list.ownerName}`);
    return words.every((word) => haystack.includes(word));
  });
  const filtering = words.length > 0 || Boolean(filters.show);

  return (
    <div className="flex flex-col gap-4">
      <TopBar title="Lists" />
      <div className="page-narrow flex flex-col gap-4">
        {all.length > 0 ? (
          <div className="flex flex-col gap-3">
            <SearchField value={filters.q ?? ""} onChange={setQuery} placeholder="Search lists" label="Search lists" />
            {hasShared ? (
              <div className="flex gap-2" role="group" aria-label="Show">
                <FilterChip active={!filters.show} onClick={() => setFilters({ show: undefined })}>
                  All
                </FilterChip>
                <FilterChip
                  color="bg-doodle-mint"
                  active={filters.show === "mine"}
                  onClick={() =>
                    setFilters({
                      show: filters.show === "mine" ? undefined : "mine",
                    })
                  }
                >
                  Mine
                </FilterChip>
                <FilterChip
                  color="bg-doodle-pink"
                  active={filters.show === "shared"}
                  onClick={() =>
                    setFilters({
                      show: filters.show === "shared" ? undefined : "shared",
                    })
                  }
                >
                  Shared with me
                </FilterChip>
              </div>
            ) : null}
          </div>
        ) : null}

        <CardStack>
          {/* "All recipes" is a shortcut, not a list: hidden while searching or filtering */}
          {filtering ? null : (
            <StackCard
              link={{ to: "/recipes" }}
              title="All recipes"
              subtitle={saved.data ? recipesLabel(saved.data.length) : "Loading..."}
              color={ALL_RECIPES_COLOR}
              leading={<AllRecipesIcon />}
            />
          )}
          {shown.map(({ list, index }) => (
            <StackCard
              key={list.id}
              link={{ to: "/lists/$listId", params: { listId: list.id } }}
              title={list.name}
              subtitle={listSubtitle(list)}
              color={listColorClass(list.color, index)}
              leading={<ListIcon coverImages={list.coverImages} />}
            />
          ))}
        </CardStack>

        {filtering && shown.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-ink/30 px-4 py-10 text-center">
            <p className="font-heading text-lg font-semibold">No lists match</p>
            <Button variant="outline" onClick={() => setFilters({ q: undefined, show: undefined })}>
              Clear search
            </Button>
          </div>
        ) : null}

        {lists.isPending ? <p className="text-sm font-semibold text-ink/60">Loading lists...</p> : null}
        {lists.isError ? <p className="text-sm font-semibold text-destructive">{lists.error.message}</p> : null}
        {lists.data?.length === 0 ? (
          <p className="text-sm font-semibold text-ink/60">
            No lists yet. Open "All recipes" and use the save button to make one.
          </p>
        ) : null}
      </div>
    </div>
  );
}
