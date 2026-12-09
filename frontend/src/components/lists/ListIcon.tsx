import { SketchIcon } from "sketchicon";
import { ChefHatIcon, LeftToRightListBulletIcon } from "@sketchicon/hugeicons";

/** A list's cover image for the round icon, or a list icon when it has none. */
export function ListIcon({ coverImage }: { coverImage?: string | null }) {
  return coverImage ? (
    <img src={coverImage} alt="" className="size-full object-cover" />
  ) : (
    <SketchIcon icon={LeftToRightListBulletIcon} size={22} roughness={3} aria-hidden />
  );
}

/** Background of the "All recipes" card and page. */
export const ALL_RECIPES_COLOR = "bg-paper";

/** Icon for the "All recipes" card and page. */
export function AllRecipesIcon() {
  return <SketchIcon icon={ChefHatIcon} size={22} roughness={3} aria-hidden />;
}
