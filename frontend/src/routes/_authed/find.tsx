import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { SketchIcon } from "sketchicon";
import { ArrowUpRight01Icon, Clock01Icon, Download04Icon, Search01Icon } from "@sketchicon/hugeicons";
import { cn } from "cn";
import { PasteLinkDrawer } from "@/components/PasteLinkDrawer";
import { FilterChip } from "@/components/SearchField";
import { TopBar } from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { SEARCH_DIETS, searchWebRecipes, type SearchDiet, type WebRecipeResult } from "@/api/recipeSearch";
import { formatMinutes } from "@/utils";

const DIET_VALUES = SEARCH_DIETS.map((d) => d.value) as [SearchDiet, ...SearchDiet[]];

// The search lives in the URL (?q=&diets=), so going back to it shows the same results (cached)
const SearchSchema = z.object({
  q: z.string().optional().catch(undefined),
  diets: z.array(z.enum(DIET_VALUES)).optional().catch(undefined),
});

export const Route = createFileRoute("/_authed/find")({
  validateSearch: SearchSchema,
  component: FindRecipesPage,
});

/** Ideas shown before the first search: tapping one searches it. */
const EXAMPLES = ["Chicken curry", "Banana bread", "Leftover rice", "Salmon and broccoli"];

/**
 * "Search recipes" (the "+" menu): find recipes on the web by keywords (a dish, ingredients you have)
 * and diet filters. The AI searches the web (Claude web search, a few cents a search, cached an hour);
 * "Save recipe" reads that page like a pasted link and saves it.
 */
function FindRecipesPage() {
  const { q, diets = [] } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [text, setText] = useState(q ?? "");
  const [picked, setPicked] = useState<SearchDiet[]>(diets);
  const [saving, setSaving] = useState<string | null>(null);

  const query = q?.trim() ?? "";
  const results = useQuery({
    queryKey: ["web-search", query.toLowerCase(), [...diets].sort()],
    queryFn: () => searchWebRecipes(query, diets),
    enabled: query.length >= 2,
    staleTime: 60 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    retry: false,
  });

  const search = (words = text, filters = picked) => {
    const trimmed = words.trim();
    if (trimmed.length < 2) return;
    setText(trimmed);
    navigate({ search: { q: trimmed, diets: filters.length ? filters : undefined }, replace: Boolean(q) });
  };
  const toggle = (diet: SearchDiet) =>
    setPicked((prev) => (prev.includes(diet) ? prev.filter((d) => d !== diet) : [...prev, diet]));
  // Filters changed since the results on screen: the button says so
  const filtersChanged = query && [...picked].sort().join() !== [...diets].sort().join();

  return (
    <div className="flex flex-col gap-4">
      <TopBar title="Find recipes" backTo="/recipes" />
      <PasteLinkDrawer open={saving !== null} onOpenChange={(open) => !open && setSaving(null)} startUrl={saving} />

      <form
        className="page-narrow flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          search();
        }}
      >
        <div className="flex items-center gap-2">
          <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full border-2 border-ink bg-paper pr-1.5 pl-4 text-ink shadow-doodle-sm transition-shadow focus-within:ring-3 focus-within:ring-ring/30">
            <SketchIcon icon={Search01Icon} size={20} roughness={2} aria-hidden className="shrink-0 text-ink/70" />
            <input
              type="search"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              aria-label="Recipe name or ingredients"
              placeholder="Dish or ingredients, e.g. chicken pasta"
              value={text}
              maxLength={200}
              onChange={(e) => setText(e.target.value)}
              className="h-full min-w-0 flex-1 bg-transparent text-base font-semibold outline-none placeholder:font-medium placeholder:text-ink/45 md:text-sm"
            />
          </label>
          <Button
            type="submit"
            size="lg"
            pill
            className="h-12 shrink-0"
            disabled={text.trim().length < 2 || results.isFetching}
          >
            {filtersChanged ? "Update" : "Search"}
          </Button>
        </div>

        {/* One scrolling row on phones (edge to edge), wraps on wider screens */}
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
          {SEARCH_DIETS.map((diet) => (
            <FilterChip
              key={diet.value}
              color={diet.color}
              active={picked.includes(diet.value)}
              onClick={() => toggle(diet.value)}
            >
              {diet.label}
            </FilterChip>
          ))}
        </div>
      </form>

      <div className="page-narrow flex flex-col gap-3">
        {!query ? (
          <div className="flex flex-col gap-3 rounded-2xl border-2 border-dashed border-ink/30 px-4 py-8 text-center">
            <p className="font-heading text-lg font-semibold">What do you feel like cooking?</p>
            <p className="text-sm font-semibold text-ink/70">
              Type a dish or what's in your fridge, pick any filters, and we'll find recipes on the web.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {EXAMPLES.map((example) => (
                <Button key={example} variant="outline" size="sm" pill onClick={() => search(example)}>
                  {example}
                </Button>
              ))}
            </div>
          </div>
        ) : results.isFetching ? (
          <>
            <p className="flex items-center gap-2 text-sm font-semibold" aria-live="polite">
              <Spinner /> Searching the web for recipes... this can take half a minute.
            </p>
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-32 animate-pulse rounded-2xl border-2 border-ink/20 bg-muted" />
            ))}
          </>
        ) : results.isError ? (
          <div className="flex flex-col items-start gap-3 rounded-2xl border-2 border-ink bg-paper p-4 shadow-doodle">
            <p role="alert" className="text-sm font-semibold text-destructive">
              {results.error.message}
            </p>
            <Button variant="outline" onClick={() => results.refetch()}>
              Try again
            </Button>
          </div>
        ) : results.data ? (
          <>
            <p className="text-sm font-semibold text-ink/70">
              {results.data.length} {results.data.length === 1 ? "recipe" : "recipes"} for "{query}"
              {diets.length ? ` · ${diets.join(", ")}` : ""}
            </p>
            {results.data.map((result) => (
              <ResultCard key={result.url} result={result} onSave={() => setSaving(result.url)} />
            ))}
          </>
        ) : null}
      </div>
    </div>
  );
}

/** One recipe found on the web: site, title, what it is, time and the filters it meets; save or open it. */
function ResultCard({ result, onSave }: { result: WebRecipeResult; onSave: () => void }) {
  const time = formatMinutes(result.totalMinutes);
  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-2xl border-2 border-ink bg-paper p-4 text-ink shadow-doodle">
      <div className="flex flex-col gap-1.5">
        <span className="w-fit max-w-full -rotate-1 truncate rounded-full border-2 border-ink bg-doodle-lemon px-2.5 py-0.5 text-xs font-bold">
          {result.siteName}
        </span>
        <h2 className="text-lg leading-snug text-wrap break-words">{result.title}</h2>
        {result.description ? <p className="text-sm text-ink/70">{result.description}</p> : null}
      </div>
      {time || result.matches.length ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {time ? (
            <span className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-doodle-sky px-2 py-0.5 text-xs font-bold">
              <SketchIcon icon={Clock01Icon} size={14} aria-hidden />
              {time}
            </span>
          ) : null}
          {result.matches.map((match) => (
            <span
              key={match}
              className={cn(
                "rounded-full border-2 border-ink px-2 py-0.5 text-xs font-bold capitalize",
                SEARCH_DIETS.find((d) => d.value === match)?.color ?? "bg-muted",
              )}
            >
              {match}
            </span>
          ))}
        </div>
      ) : null}
      {/* Two equal columns: always side by side, even on the smallest phones */}
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={onSave} pill className="min-w-0 px-3">
          <SketchIcon icon={Download04Icon} size={18} aria-hidden className="shrink-0" />
          <span className="truncate">Save recipe</span>
        </Button>
        <Button asChild variant="outline" pill className="min-w-0 px-3">
          <a href={result.url} target="_blank" rel="noopener noreferrer">
            <span className="truncate">Open site</span>
            <SketchIcon icon={ArrowUpRight01Icon} size={16} aria-hidden className="shrink-0" />
          </a>
        </Button>
      </div>
    </article>
  );
}
