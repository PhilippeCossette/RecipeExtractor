import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { SketchIcon } from "sketchicon";
import { ArrowRight02Icon, ChefHatIcon } from "@sketchicon/hugeicons";
import { cn } from "cn";
import { STACK_COLORS } from "@/components/CardStack";
import { RecipeImage } from "@/components/RecipeImage";
import { RecipeMeta } from "@/components/RecipeMeta";
import { Button } from "@/components/ui/button";
import type { SavedRecipeSummary } from "@/types/recipe";

type RecipeCardRecipe = Pick<
  SavedRecipeSummary,
  "id" | "title" | "image" | "siteName" | "yield" | "ingredientsCount" | "timesMinutes"
>;

/** A pastel picked from the recipe id, so a recipe without a photo always gets the same colour. */
function placeholderColor(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return STACK_COLORS[Math.abs(hash) % STACK_COLORS.length];
}

/**
 * A recipe as a doodle card: photo (or a pastel chef-hat placeholder) with the site as a sticker,
 * title, yield / ingredients / time, then a footer with `actions` and "View recipe".
 * The whole card opens the recipe; `actions` stay clickable on their own.
 * Used on /recipes (with "Add to list") and on a list's page (with "Remove").
 */
export function RecipeCard({ recipe, actions }: { recipe: RecipeCardRecipe; actions?: ReactNode }) {
  return (
    <article className="group/recipe @container/card relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border-2 border-ink bg-paper text-ink shadow-doodle transition-[box-shadow,translate] duration-150 has-[a[data-card-link]:hover]:-translate-y-0.5 has-[a[data-card-link]:hover]:shadow-doodle-lg has-[a[data-card-link]:focus-visible]:ring-3 has-[a[data-card-link]:focus-visible]:ring-ring/40">
      <div className="relative border-b-2 border-ink">
        <RecipeImage
          src={recipe.image}
          alt=""
          className="aspect-video w-full object-cover"
          fallback={
            <div
              className={cn(
                "grid aspect-video w-full place-items-center",
                placeholderColor(recipe.id),
              )}
            >
              <span className="grid size-16 place-items-center rounded-full border-2 border-ink bg-paper shadow-doodle-sm">
                <SketchIcon icon={ChefHatIcon} size={32} roughness={3} aria-hidden />
              </span>
            </div>
          }
        />

        {recipe.siteName ? (
          <span className="absolute top-3 left-3 max-w-[70%] -rotate-2 truncate rounded-full border-2 border-ink bg-paper px-2.5 py-0.5 text-xs font-bold shadow-doodle-sm">
            {recipe.siteName}
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-3 px-5 pt-4 pb-5">
        <h3 className="line-clamp-2 text-xl break-words">
          {/* Stretched link: its ::after covers the card, so tapping anywhere opens the recipe. */}
          <Link
            to="/recipes/$recipeId"
            params={{ recipeId: recipe.id }}
            data-card-link
            className="outline-none after:absolute after:inset-0 after:content-['']"
          >
            {recipe.title}
          </Link>
        </h3>
        <RecipeMeta recipe={recipe} />
      </div>

      {/* relative z-10: sits above the stretched link so the buttons get their own clicks. */}
      <footer className="relative z-10 flex items-center gap-2 border-t-2 border-ink bg-muted px-4 py-3">
        <div className="flex items-center gap-2">{actions}</div>
        {/* Narrow cards (small phones): just the arrow, so it fits next to the actions */}
        <Button asChild variant="outline" size="xl" className="ml-auto px-4 @min-[19rem]/card:px-6">
          <Link to="/recipes/$recipeId" params={{ recipeId: recipe.id }} tabIndex={-1} aria-label="View recipe">
            <span className="hidden @min-[19rem]/card:inline">View recipe</span>
            <SketchIcon
              icon={ArrowRight02Icon}
              size={24}
              aria-hidden
              className="transition-transform group-hover/recipe:translate-x-0.5"
            />
          </Link>
        </Button>
      </footer>
    </article>
  );
}
