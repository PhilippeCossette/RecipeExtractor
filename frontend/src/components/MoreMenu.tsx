import type { ReactNode } from "react";
import { SketchIcon, type SketchGeometry } from "sketchicon";
import { MoreHorizontalIcon } from "@sketchicon/hugeicons";
import { cn } from "cn";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** How hand-drawn the menu icons look: 0 = clean, 1.5 = default, ~3 = very wobbly. */
const ICON_ROUGHNESS = 3;

const TRIGGER = {
  /** Next to a page's search bar (same height as the search field). */
  page: { className: "size-12", icon: 22 },
  /** In the top-right corner of a card. */
  card: { className: "size-9", icon: 18 },
  /** In the corner of a small card (the cart's recipes). */
  small: { className: "size-8", icon: 16 },
} as const;

/**
 * The app's one "⋯" menu: a round paper button that opens a dropdown of actions. Every page and
 * card uses it, so editing, removing and deleting are always in the same place:
 *  - `size="page"`: next to the search bar, for the whole page (select, new list, share...).
 *  - `size="card"` / `"small"`: in a card's top-right corner, for that one thing.
 *
 *   <MoreMenu label="Recipe options" size="card">
 *     <MoreMenuItem icon={PencilEdit02Icon} onSelect={…}>Edit</MoreMenuItem>
 *     <DropdownMenuSeparator />
 *     <MoreMenuItem icon={Delete02Icon} destructive onSelect={…}>Delete</MoreMenuItem>
 *   </MoreMenu>
 *
 * Items that open a dialog or sheet: set its open state in onSelect, and render the dialog next to
 * the menu (not inside it). The menu is non-modal so the two don't fight over focus.
 */
export function MoreMenu({
  label,
  size = "page",
  onOpenChange,
  className,
  children,
}: {
  /** What the button says to screen readers ("List options"). */
  label: string;
  size?: keyof typeof TRIGGER;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  children: ReactNode;
}) {
  const trigger = TRIGGER[size];
  return (
    <DropdownMenu modal={false} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className={cn(
            "grid shrink-0 place-items-center rounded-full border-2 border-ink bg-paper text-ink shadow-doodle-sm transition-transform outline-none hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/40 active:translate-y-0.5 active:shadow-none data-[state=open]:translate-y-0.5 data-[state=open]:shadow-none",
            trigger.className,
            className,
          )}
        >
          <SketchIcon icon={MoreHorizontalIcon} size={trigger.icon} aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}

/** A row in a MoreMenu: icon, label, and an optional `extra` on the right (e.g. avatars). */
export function MoreMenuItem({
  icon,
  destructive,
  disabled,
  onSelect,
  extra,
  children,
}: {
  icon: SketchGeometry;
  destructive?: boolean;
  disabled?: boolean;
  onSelect: () => void;
  extra?: ReactNode;
  children: ReactNode;
}) {
  return (
    <DropdownMenuItem variant={destructive ? "destructive" : "default"} disabled={disabled} onSelect={onSelect}>
      <SketchIcon icon={icon} size={20} roughness={ICON_ROUGHNESS} aria-hidden />
      <span className="flex-1">{children}</span>
      {extra}
    </DropdownMenuItem>
  );
}
