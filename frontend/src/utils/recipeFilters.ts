import { z } from "zod";
import type { RecipeSource, SavedRecipeSummary } from "@/types/recipe";
import { detectSource } from "./detectSource";

/** Total time, or prep + cook when the source only gave those. Null when unknown. */
export function totalMinutes(times: SavedRecipeSummary["timesMinutes"] | null | undefined) {
  if (!times) return null;
  if (times.total) return times.total;
  const sum = (times.prep ?? 0) + (times.cook ?? 0);
  return sum > 0 ? sum : null;
}

/** Where a saved recipe came from, from its link (no link: a website). */
export const recipeSource = (recipe: { sourceUrl: string | null }): RecipeSource =>
  (recipe.sourceUrl ? detectSource(recipe.sourceUrl) : null) ?? "website";

export const RECIPE_SORTS = ["newest", "oldest", "az", "quickest"] as const;
export type RecipeSort = (typeof RECIPE_SORTS)[number];

/** "Under X min" choices. */
export const TIME_LIMITS = [15, 30, 60] as const;

const SOURCES = ["tiktok", "instagram", "youtube", "website"] as const;

/**
 * Search, filters and sort for a grid of recipes, kept in the page's URL (?q=pasta&source=tiktok&time=30&sort=az),
 * so going back to the page, or sharing it, keeps them. Bad values are dropped instead of breaking the page.
 */
export const RecipeFiltersSearchSchema = z.object({
  q: z.string().max(100).optional().catch(undefined),
  source: z.enum(SOURCES).optional().catch(undefined),
  time: z.coerce
    .number()
    .refine((n) => (TIME_LIMITS as readonly number[]).includes(n))
    .optional()
    .catch(undefined),
  sort: z.enum(RECIPE_SORTS).optional().catch(undefined),
});
export type RecipeFilters = z.infer<typeof RecipeFiltersSearchSchema>;

/** True when anything narrows the list (the sort alone doesn't). */
export const hasActiveFilters = (f: RecipeFilters) => Boolean(f.q?.trim() || f.source || f.time);

/** Lowercase, without accents, so "creme" finds "Crème brûlée". */
const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

type FilterableRecipe = Pick<SavedRecipeSummary, "title" | "siteName" | "sourceUrl" | "timesMinutes" | "createdAt"> & {
  /** When it was put in a list (on a list's page): "newest" means newest added there. */
  addedAt?: string;
};

/**
 * The recipes that match: every word of the search appears in the title or the site name (any order),
 * the source matches, and the total time is known and under the limit. Then sorted.
 */
export function filterRecipes<T extends FilterableRecipe>(recipes: readonly T[], f: RecipeFilters): T[] {
  const words = normalize(f.q ?? "").split(/\s+/).filter(Boolean);
  const matches = recipes.filter((recipe) => {
    if (f.source && recipeSource(recipe) !== f.source) return false;
    if (f.time) {
      const minutes = totalMinutes(recipe.timesMinutes);
      if (minutes === null || minutes > f.time) return false;
    }
    if (words.length) {
      const haystack = normalize(`${recipe.title} ${recipe.siteName ?? ""}`);
      if (!words.every((word) => haystack.includes(word))) return false;
    }
    return true;
  });

  const date = (r: T) => Date.parse(r.addedAt ?? r.createdAt);
  const sort = f.sort ?? "newest";
  return matches.sort((a, b) => {
    if (sort === "oldest") return date(a) - date(b);
    if (sort === "az") return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
    if (sort === "quickest") {
      // Unknown times go last
      const ta = totalMinutes(a.timesMinutes) ?? Infinity;
      const tb = totalMinutes(b.timesMinutes) ?? Infinity;
      if (ta !== tb) return ta - tb;
    }
    return date(b) - date(a);
  });
}

/** How many recipes come from each source (for the filter chips). */
export function countBySource(recipes: readonly { sourceUrl: string | null }[]) {
  const counts: Partial<Record<RecipeSource, number>> = {};
  for (const recipe of recipes) {
    const source = recipeSource(recipe);
    counts[source] = (counts[source] ?? 0) + 1;
  }
  return counts;
}
