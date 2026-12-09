import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { SketchIcon } from "sketchicon";
import { ArrowRight02Icon } from "@sketchicon/hugeicons";
import { RecipeMeta } from "@/components/RecipeMeta";
import { Button } from "@/components/ui/button";
import type { SavedRecipeSummary } from "@/types/recipe";

type RecipeCardRecipe = Pick<
  SavedRecipeSummary,
  "id" | "title" | "image" | "yield" | "ingredientsCount" | "timesMinutes"
>;

/**
 * A recipe as a card: image, title, yield / ingredients / time, then `actions` and "View recipe".
 * Used on /recipes (with "Add to list") and on a list's page (with "Remove").
 */
export function RecipeCard({ recipe, actions }: { recipe: RecipeCardRecipe; actions?: ReactNode }) {
  return (
    <div className="rounded-md border-3 h-full flex flex-col overflow-hidden border-black bg-paper">
      <header>
        {recipe.image ? (
          <img
            src={recipe.image}
            alt=""
            className="w-full aspect-video border-b-3 border-black object-cover"
          />
        ) : null}
      </header>
      <div className="py-6 px-5 flex flex-col h-full gap-8">
        <div className="flex flex-col flex-1 gap-2">
          <h2 className="font-medium">{recipe.title}</h2>
          <RecipeMeta recipe={recipe} />
        </div>
        <div className="flex gap-2 items-center justify-end">
          {actions}
          <Button variant="outline" size="xl">
            <Link
              to="/recipes/$recipeId"
              params={{ recipeId: recipe.id }}
              className="flex gap-2 items-center"
            >
              View recipe
              <SketchIcon icon={ArrowRight02Icon} className="size-10" aria-hidden />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
