import { SketchIcon } from "sketchicon";
import { Tick02Icon } from "@sketchicon/hugeicons";
import { cn } from "@/lib/utils";
import { LIST_COLORS } from "@/components/lists/listColors";
import { useFieldContext } from "./formContext";

type Props = {
  label: string;
  hideLabel?: boolean;
  className?: string;
};

/** A row of doodle-pastel swatches wired to a TanStack Form field. Use as <field.ColorField />. */
export function ColorField({ label, hideLabel, className }: Props) {
  const field = useFieldContext<string>();

  return (
    <fieldset className={className ?? "flex flex-col gap-2"}>
      <legend className={cn("mb-2 text-sm font-medium", hideLabel && "sr-only")}>{label}</legend>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        {LIST_COLORS.map((color) => {
          const selected = field.state.value === color.value;
          return (
            <button
              key={color.value}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={color.label}
              title={color.label}
              onClick={() => field.handleChange(color.value)}
              onBlur={field.handleBlur}
              className={cn(
                "grid size-9 place-items-center rounded-full border-2 border-ink text-ink transition-transform outline-none",
                "hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/40",
                color.className,
                selected ? "shadow-doodle-sm ring-3 ring-primary ring-offset-2 ring-offset-background" : "shadow-doodle",
              )}
            >
              {selected ? <SketchIcon icon={Tick02Icon} size={18} roughness={2} aria-hidden /> : null}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
