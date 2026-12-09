import { SketchIcon } from "sketchicon";
import { RecipeImage } from "@/components/RecipeImage";
import { ChefHatIcon, LeftToRightListBulletIcon } from "@sketchicon/hugeicons";

/**
 * A list's cover photo, or a list icon when it has none.
 * `coverImages`: the list's newest recipe photos, newest first; if one doesn't load the next is tried,
 * and the icon only shows when none of them load.
 * `size`: the icon's size in px (22 for the round 44px icons, smaller for small squares).
 */
export function ListIcon({ coverImages, size = 22 }: { coverImages?: readonly string[] | null; size?: number }) {
  return (
    <RecipeImage
      src={coverImages ?? []}
      alt=""
      className="size-full object-cover"
      fallback={<SketchIcon icon={LeftToRightListBulletIcon} size={size} roughness={3} aria-hidden />}
    />
  );
}

/** Background of the "All recipes" card and page. */
export const ALL_RECIPES_COLOR = "bg-paper";

/** Icon for the "All recipes" card and page. */
export function AllRecipesIcon() {
  return <SketchIcon icon={ChefHatIcon} size={22} roughness={3} aria-hidden />;
}
