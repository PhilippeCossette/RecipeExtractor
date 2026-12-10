import { useCallback, type ReactNode } from "react";
import { SketchIcon, type SketchGeometry } from "sketchicon";
import {
  Clock01Icon,
  Globe02Icon,
  InstagramIcon,
  SortingIcon,
  Tick02Icon,
  TiktokIcon,
  YoutubeIcon,
} from "@sketchicon/hugeicons";
import { FilterChip, SearchField } from "@/components/SearchField";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { RecipeSource } from "@/types/recipe";
import { recipesLabel } from "@/utils";
import {
  countBySource,
  hasActiveFilters,
  RECIPE_SORTS,
  TIME_LIMITS,
  type RecipeFilters,
  type RecipeSort,
} from "@/utils/recipeFilters";

const SOURCE_CHIPS: { value: RecipeSource; label: string; icon: SketchGeometry; color: string }[] = [
  { value: "tiktok", label: "TikTok", icon: TiktokIcon, color: "bg-doodle-sky" },
  { value: "instagram", label: "Instagram", icon: InstagramIcon, color: "bg-doodle-pink" },
  { value: "youtube", label: "YouTube", icon: YoutubeIcon, color: "bg-doodle-lemon" },
  { value: "website", label: "Websites", icon: Globe02Icon, color: "bg-doodle-mint" },
];

const SORT_LABELS: Record<RecipeSort, string> = {
  newest: "Newest",
  oldest: "Oldest",
  az: "A to Z",
  quickest: "Quickest",
};

const timeLabel = (minutes: number) => (minutes >= 60 ? `Under ${minutes / 60} h` : `Under ${minutes} min`);

/**
 * Search box, sort menu, and filter chips (source, time) for a grid of recipes, with "3 of 12 recipes".
 * Controlled: the page keeps `value` (in its URL) and gets changes through `onChange`.
 * `recipes`: all of them (before filtering), to know which sources to offer.
 */
export function RecipeFilterBar({
  value,
  onChange,
  recipes,
  shown,
  actions,
}: {
  value: RecipeFilters;
  onChange: (patch: Partial<RecipeFilters>) => void;
  recipes: readonly { sourceUrl: string | null }[];
  /** How many match. */
  shown: number;
  /** Extra buttons after Sort, on the search row (e.g. a list's "⋯" menu). */
  actions?: ReactNode;
}) {
  const counts = countBySource(recipes);
  // Only offer sources the recipes come from, and only when there's more than one
  const sources = SOURCE_CHIPS.filter((s) => counts[s.value]);
  const filtered = hasActiveFilters(value);
  const setQuery = useCallback((q: string) => onChange({ q: q || undefined }), [onChange]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <SearchField
          value={value.q ?? ""}
          onChange={setQuery}
          placeholder="Search recipes"
          label="Search recipes"
          className="flex-1"
        />
        <SortMenu sort={value.sort ?? "newest"} onChange={(sort) => onChange({ sort: sort === "newest" ? undefined : sort })} />
        {actions}
      </div>

      {/* One scrolling row on phones (edge to edge), wraps on wider screens */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
        {sources.length > 1
          ? sources.map(({ value: source, label, icon, color }) => (
              <FilterChip
                key={source}
                color={color}
                active={value.source === source}
                onClick={() => onChange({ source: value.source === source ? undefined : source })}
              >
                <SketchIcon icon={icon} size={16} roughness={2} aria-hidden />
                {label}
                <span className="text-ink/65 tabular-nums">{counts[source]}</span>
              </FilterChip>
            ))
          : null}
        {sources.length > 1 ? <span aria-hidden className="w-px shrink-0 self-stretch bg-ink/15" /> : null}
        {TIME_LIMITS.map((minutes) => (
          <FilterChip
            key={minutes}
            color="bg-doodle-lilac"
            active={value.time === minutes}
            onClick={() => onChange({ time: value.time === minutes ? undefined : minutes })}
          >
            <SketchIcon icon={Clock01Icon} size={16} roughness={2} aria-hidden />
            {timeLabel(minutes)}
          </FilterChip>
        ))}
      </div>

      <div className="flex min-h-6 items-center gap-2 text-sm font-semibold text-ink/70" aria-live="polite">
        <span className="tabular-nums">
          {filtered ? `${shown} of ${recipesLabel(recipes.length)}` : recipesLabel(recipes.length)}
        </span>
        {filtered ? (
          <button
            type="button"
            onClick={() => onChange({ q: undefined, source: undefined, time: undefined })}
            className="font-bold text-primary underline-offset-2 hover:underline"
          >
            Clear filters
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Round button with the sort icon (and the current sort on wider screens) that opens the choices. */
function SortMenu({ sort, onChange }: { sort: RecipeSort; onChange: (sort: RecipeSort) => void }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="lg" pill aria-label={`Sort: ${SORT_LABELS[sort]}`} className="h-12 shrink-0 px-3.5 sm:px-4">
          <SketchIcon icon={SortingIcon} size={20} roughness={2} aria-hidden />
          <span className="hidden sm:inline">{SORT_LABELS[sort]}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        {RECIPE_SORTS.map((option) => (
          <DropdownMenuItem key={option} onSelect={() => onChange(option)}>
            <span className="flex-1">{SORT_LABELS[option]}</span>
            {option === sort ? <SketchIcon icon={Tick02Icon} size={16} roughness={2} aria-hidden /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Shown instead of the grid when nothing matches. */
export function NoMatches({ onClear }: { onClear: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-ink/30 px-4 py-10 text-center">
      <p className="font-heading text-lg font-semibold">No recipes match</p>
      <p className="text-sm font-semibold text-ink/70">Try another word, or fewer filters.</p>
      <Button variant="outline" onClick={onClear}>
        Clear filters
      </Button>
    </div>
  );
}
