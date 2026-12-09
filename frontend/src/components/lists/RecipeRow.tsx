import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { RecipeImage } from "@/components/RecipeImage";

/** One recipe as a white doodle card: tap it to open the recipe. `action` sits on the right (e.g. a button). */
export function RecipeRow({
  recipe,
  action,
}: {
  recipe: { id: string; title: string; siteName: string | null; image: string | null };
  action?: ReactNode;
}) {
  return (
    <li className="flex items-center gap-2 rounded-2xl border-2 border-ink bg-paper p-2 pr-3 shadow-doodle">
      <Link
        to="/recipes/$recipeId"
        params={{ recipeId: recipe.id }}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
      >
        <RecipeImage
          src={recipe.image}
          alt=""
          className="size-16 shrink-0 rounded-xl border-2 border-ink object-cover"
          fallback={<span className="size-16 shrink-0 rounded-xl border-2 border-ink bg-muted" />}
        />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 font-heading text-lg leading-tight font-semibold hover:underline">
            {recipe.title}
          </span>
          <span className="block truncate text-xs font-semibold text-ink/70">{recipe.siteName ?? "Recipe"}</span>
        </span>
      </Link>
      {action}
    </li>
  );
}
