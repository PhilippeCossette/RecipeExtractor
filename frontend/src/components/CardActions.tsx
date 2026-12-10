import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { SketchIcon, type SketchGeometry } from "sketchicon";
import { ArrowDown01Icon } from "@sketchicon/hugeicons";
import { cn } from "cn";

/** How hand-drawn the icons look: 0 = clean, 1.5 = default, ~3 = very wobbly. */
const ICON_ROUGHNESS = 3;

export type CardAction = {
  /** Read by screen readers and shown on hover ("Edit recipe"). */
  label: string;
  icon: SketchGeometry;
  onClick: () => void;
  /** Red on hover/focus: deleting, removing. */
  destructive?: boolean;
  disabled?: boolean;
};

/**
 * A card's actions in its top-right corner: a round button with a down arrow. Tapping it grows the
 * button downwards into a pill showing one round icon per action, and the arrow turns to point up
 * (tap it again, tap outside or press Escape to fold it back). Choosing an action folds it too.
 *
 *   <CardActions
 *     label="Options for Banana bread"
 *     actions={[
 *       { label: "Edit recipe", icon: PencilEdit02Icon, onClick: edit },
 *       { label: "Delete recipe", icon: Delete02Icon, onClick: remove, destructive: true },
 *     ]}
 *   />
 */
export function CardActions({
  label,
  actions,
  className,
}: {
  label: string;
  actions: CardAction[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const listId = useId();
  const reduceMotion = useReducedMotion();

  // Fold back on a tap outside or Escape
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const spring = reduceMotion ? { duration: 0 } : { type: "spring" as const, visualDuration: 0.25, bounce: 0.3 };

  return (
    <div
      ref={ref}
      className={cn(
        "flex w-9 flex-col items-center overflow-hidden rounded-full border-2 border-ink bg-paper text-ink shadow-doodle-sm",
        className,
      )}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        className="grid size-8 shrink-0 place-items-center rounded-full outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/40"
      >
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={spring} className="grid place-items-center">
          <SketchIcon icon={ArrowDown01Icon} size={18} roughness={ICON_ROUGHNESS} aria-hidden />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.ul
            id={listId}
            key="actions"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={spring}
            className="flex flex-col items-center"
          >
            {actions.map((action) => (
              <li key={action.label} className="pb-0.5 first:pt-0.5">
                <button
                  type="button"
                  aria-label={action.label}
                  title={action.label}
                  disabled={action.disabled}
                  onClick={() => {
                    setOpen(false);
                    action.onClick();
                  }}
                  className={cn(
                    "grid size-8 place-items-center rounded-full outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-40",
                    action.destructive
                      ? "hover:bg-destructive hover:text-paper focus-visible:bg-destructive focus-visible:text-paper"
                      : "hover:bg-doodle-sky focus-visible:bg-doodle-sky",
                  )}
                >
                  <SketchIcon icon={action.icon} size={18} roughness={ICON_ROUGHNESS} aria-hidden />
                </button>
              </li>
            ))}
          </motion.ul>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
