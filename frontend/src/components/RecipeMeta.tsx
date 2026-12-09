import type { SketchGeometry } from "sketchicon";
import { SketchIcon } from "sketchicon";
import {
  CheckListIcon,
  CircleQuestionMarkIcon,
  Clock01Icon,
  UserGroupIcon,
} from "@sketchicon/hugeicons";
import { cn } from "@/lib/utils";
import type { SavedRecipeSummary } from "@/types/recipe";

/** "75" -> "1 h 15 min". Null when there's no real value. */
function formatMinutes(minutes: number | null | undefined) {
  if (minutes == null || minutes <= 0) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

/** Total time, or prep + cook when the source only gave those. */
function totalMinutes(times: SavedRecipeSummary["timesMinutes"] | null | undefined) {
  if (!times) return null;
  if (times.total) return times.total;
  const sum = (times.prep ?? 0) + (times.cook ?? 0);
  return sum > 0 ? sum : null;
}

function formatIngredients(count: number | null | undefined) {
  if (count == null || count <= 0) return null;
  return `${count} ingredient${count > 1 ? "s" : ""}`;
}

function formatYield(value: string | null | undefined) {
  const v = value?.trim();
  return v ? v : null;
}

type RecipeMetaItemProps = {
  icon: SketchGeometry;
  /** Shown as "<label> ?" when the value is missing, and used for a11y. */
  label: string;
  value: string | null;
};

/** One small stat pill. Missing values get a dashed, faded "unknown" look. */
function RecipeMetaItem({ icon, label, value }: RecipeMetaItemProps) {
  const unknown = value === null;

  return (
    <div
      title={unknown ? `${label} wasn't found in the source` : label}
      aria-label={unknown ? `${label}: unknown` : `${label}: ${value}`}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border-2 px-2.5 py-1 text-xs font-medium",
        unknown
          ? "border-dashed border-muted-foreground/40 text-muted-foreground/70"
          : "border-black text-foreground",
      )}
    >
      <SketchIcon
        icon={unknown ? CircleQuestionMarkIcon : icon}
        size={16}
        roughness={3}
        className="shrink-0"
        aria-hidden
      />
      <span className={cn(unknown && "italic")}>
        {unknown ? `${label} ?` : value}
      </span>
    </div>
  );
}

/** Yield, ingredient count and total time for a recipe card. */
export function RecipeMeta({
  recipe,
}: {
  recipe: Pick<SavedRecipeSummary, "yield" | "ingredientsCount" | "timesMinutes">;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <RecipeMetaItem
        icon={UserGroupIcon}
        label="Yield"
        value={formatYield(recipe.yield)}
      />
      <RecipeMetaItem
        icon={CheckListIcon}
        label="Ingredients"
        value={formatIngredients(recipe.ingredientsCount)}
      />
      <RecipeMetaItem
        icon={Clock01Icon}
        label="Time"
        value={formatMinutes(totalMinutes(recipe.timesMinutes))}
      />
    </div>
  );
}
