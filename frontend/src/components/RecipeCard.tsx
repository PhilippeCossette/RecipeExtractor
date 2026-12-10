import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { SketchIcon } from "sketchicon";
import { ArrowRight02Icon, Tick02Icon } from "@sketchicon/hugeicons";
import { cn } from "cn";
import { STACK_COLORS } from "@/components/CardStack";
import { CardActions, type CardAction } from "@/components/CardActions";
import { NoRecipeImage } from "@/components/NoRecipeImage";
import { RecipeImage } from "@/components/RecipeImage";
import { RecipeMeta } from "@/components/RecipeMeta";
import { Button } from "@/components/ui/button";
import type { SavedRecipeSummary } from "@/types/recipe";

type RecipeCardRecipe = Pick<
  SavedRecipeSummary,
  | "id"
  | "title"
  | "image"
  | "siteName"
  | "yield"
  | "ingredientsCount"
  | "timesMinutes"
>;

/** A pastel picked from the recipe id, so a recipe without a photo always gets the same colour. */
function placeholderColor(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return STACK_COLORS[Math.abs(hash) % STACK_COLORS.length];
}

/**
 * A recipe as a doodle card: photo (or the table illustration on a pastel) with the site as a sticker,
 * title, yield / ingredients / time, then a footer with `actions` and "View recipe".
 * The whole card opens the recipe; `actions` and `menu` stay clickable on their own.
 *
 * `menu`: the card's actions (edit, delete, remove...), behind the down-arrow button in its
 * top-right corner, which opens into a pill of icons. Cards never get their own delete button.
 *
 * `selection`: select mode (e.g. picking recipes to delete). Tapping the card toggles it instead of
 * opening it, and a tick shows on the photo.
 */
export function RecipeCard({
  recipe,
  actions,
  menu,
  badge,
  selection,
}: {
  recipe: RecipeCardRecipe;
  actions?: ReactNode;
  menu?: CardAction[];
  /** A sticker on the bottom-left of the photo (e.g. <NewSticker by="Sam" />). */
  badge?: ReactNode;
  selection?: { selected: boolean; onToggle: () => void };
}) {
  const selected = selection?.selected ?? false;
  return (
    <article
      className={cn(
        "group/recipe @container/card relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border-2 border-ink bg-paper text-ink shadow-doodle transition-[box-shadow,translate] duration-150 has-[a[data-card-link]:hover]:-translate-y-0.5 has-[a[data-card-link]:hover]:shadow-doodle-lg has-[a[data-card-link]:focus-visible]:ring-3 has-[a[data-card-link]:focus-visible]:ring-ring/40",
        selected && "-translate-y-0.5 shadow-doodle-lg ring-4 ring-primary",
      )}
    >
      <div className="relative border-b-2 border-ink">
        <RecipeImage
          src={recipe.image}
          alt=""
          className="aspect-video w-full object-cover"
          fallback={
            <NoRecipeImage
              className={cn("aspect-video", placeholderColor(recipe.id))}
            />
          }
        />

        {recipe.siteName ? (
          <span className="absolute top-3 left-3 max-w-[70%] -rotate-2 truncate rounded-full border-2 border-ink bg-paper px-2.5 py-0.5 text-xs font-bold shadow-doodle-sm">
            {recipe.siteName}
          </span>
        ) : null}

        {selection ? (
          <span
            aria-hidden
            className={cn(
              "absolute top-3 right-3 grid size-8 place-items-center rounded-full border-2 border-ink shadow-doodle-sm transition-colors",
              selected
                ? "bg-primary text-primary-foreground"
                : "bg-paper/90 text-transparent",
            )}
          >
            <SketchIcon icon={Tick02Icon} size={18} roughness={1} />
          </span>
        ) : null}

        {badge ? (
          <span className="absolute bottom-3 left-3 max-w-[70%]">{badge}</span>
        ) : null}

        {selection || !menu?.length ? null : (
          // z-10: above the stretched link, so a tap opens the actions and not the recipe
          <CardActions
            label={`Actions for ${recipe.title}`}
            actions={menu}
            className="absolute top-3 right-3 z-10"
          />
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 px-5 pt-4 pb-5">
        <h2 className="line-clamp-2 text-xl leading-snug text-wrap break-words">
          {/* Stretched link: its ::after covers the card, so tapping anywhere opens the recipe. */}
          <Link
            to="/recipes/$recipeId"
            params={{ recipeId: recipe.id }}
            data-card-link
            className="outline-none after:absolute after:inset-0 after:content-['']"
          >
            {recipe.title}
          </Link>
        </h2>
        <RecipeMeta recipe={recipe} />
      </div>

      {/*
        A plain row: actions on the left, "View recipe" pushed to the right.
        relative z-10: above the stretched link, so the buttons get their own clicks.
        The label only shows when the card is wide enough for it next to the actions (two 52px
        buttons + "View recipe" need ~21rem); below that it's just the arrow. min-w-0 lets the
        button shrink instead of ever pushing out of the card.
      */}
      <footer className="relative z-10 flex items-center gap-2 border-t-2 border-ink bg-muted px-4 py-3">
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
        <Button
          asChild
          variant="outline"
          size="xl"
          className="ml-auto min-w-0 shrink px-4 @min-[22rem]/card:px-5"
        >
          <Link
            to="/recipes/$recipeId"
            params={{ recipeId: recipe.id }}
            tabIndex={-1}
            aria-label="View recipe"
          >
            <span className="hidden truncate @min-[22rem]/card:inline">View recipe</span>
            <SketchIcon
              icon={ArrowRight02Icon}
              size={24}
              aria-hidden
              className="shrink-0 transition-transform group-hover/recipe:translate-x-0.5"
            />
          </Link>
        </Button>
      </footer>

      {/* Select mode: one button over the whole card (actions included) that toggles it */}
      {selection ? (
        <button
          type="button"
          aria-pressed={selected}
          aria-label={`Select ${recipe.title}`}
          onClick={selection.onToggle}
          className="absolute inset-0 z-20 cursor-pointer rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
        />
      ) : null}
    </article>
  );
}
