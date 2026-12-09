import { cn } from "cn";
import illustration from "@/assets/no-image-illustration.png";

/**
 * Stand-in for a recipe without a photo: the "friends around a table" line drawing on a pastel.
 * The drawing is ink on transparent, so it sits on any background colour.
 */
export function NoRecipeImage({ className }: { className?: string }) {
  return (
    <div className={cn("relative w-full overflow-hidden", className)}>
      <img
        src={illustration}
        alt=""
        draggable={false}
        decoding="async"
        className="absolute inset-0 size-full object-contain object-bottom px-[6%] pt-[6%] select-none"
      />
    </div>
  );
}
