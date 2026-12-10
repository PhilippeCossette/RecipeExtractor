import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, type LinkProps } from "@tanstack/react-router";
import { motion } from "motion/react";
import { SketchIcon } from "sketchicon";
import { ArrowUpRight01Icon, PlusSignIcon } from "@sketchicon/hugeicons";
import { cn } from "cn";
import { TopBar } from "@/components/TopBar";

/** The doodle pastels, in order. Cycle through them so neighbouring cards differ. */
export const STACK_COLORS = [
  "bg-doodle-pink",
  "bg-doodle-sky",
  "bg-doodle-mint",
  "bg-doodle-lemon",
  "bg-doodle-lilac",
] as const;

/** The pastel for the card at `index`, so a list keeps the same colour in the stack and on its page. */
export const stackColor = (index: number) => STACK_COLORS[Math.max(index, 0) % STACK_COLORS.length];

/** Corner radius (px) of a card in the stack. */
const RADIUS = 28;

export function CardStack({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={cn("flex flex-col", className)}>{children}</ul>;
}

/** The white circle on the left of a card: an icon or a cover image. */
function Leading({ children }: { children: ReactNode }) {
  return (
    <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-ink bg-paper">
      {children}
    </span>
  );
}

/**
 * One card in the stack. Tapping it opens `link` (e.g. a list's page).
 * `menu`: the card's "⋯" menu (a <MoreMenu size="card">, e.g. ListMenu), on its right in place of the arrow.
 */
export function StackCard({
  link,
  title,
  subtitle,
  leading,
  menu,
  badge,
  color = STACK_COLORS[1],
  className,
}: {
  link: LinkProps;
  title: ReactNode;
  /** Small line under the title (e.g. "4 recipes"). */
  subtitle?: ReactNode;
  /** Shown in the white circle on the left: an icon or an <img className="size-full object-cover" />. */
  leading?: ReactNode;
  menu?: ReactNode;
  /** A sticker after the title (e.g. <NewSticker label="2 new" />). */
  badge?: ReactNode;
  /** Background: a doodle pastel class (see STACK_COLORS). */
  color?: string;
  className?: string;
}) {
  return (
    // Every card is the same 88px with its content centred in it, the last one included. The next card
    // starts 12px early (-mt-3) and covers the bottom: enough to look stacked, still room under the content.
    // Later cards paint on top. (Checked side by side in screenshots: 16px of overlap felt cramped.)
    <motion.li whileHover={{ y: -4 }} className="relative h-22 not-first:-mt-3">
      <Link
        {...link}
        style={{ borderRadius: RADIUS }}
        className={cn(
          "relative flex size-full items-center gap-3 border-2 border-ink px-3 text-ink shadow-doodle outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
          color,
          className,
        )}
      >
        <span className="flex w-full items-center gap-3">
          {leading ? <Leading>{leading}</Leading> : null}
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="min-w-0 truncate font-heading text-lg leading-tight font-semibold">{title}</span>
              {badge ? <span className="shrink-0">{badge}</span> : null}
            </span>
            {subtitle ? <span className="block truncate text-xs font-semibold text-ink/70">{subtitle}</span> : null}
          </span>
          {menu ? (
            // Room for the "⋯" button, which sits over the card (a button can't go inside a link)
            <span aria-hidden className="size-9 shrink-0" />
          ) : (
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-paper">
              <SketchIcon icon={ArrowUpRight01Icon} size={22} aria-hidden />
            </span>
          )}
        </span>
      </Link>
      {menu ? (
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center *:pointer-events-auto">
          {menu}
        </span>
      ) : null}
    </motion.li>
  );
}

/**
 * The dashed card under a stack that makes a new one (e.g. "New list"). With nothing in the stack
 * it's the empty state too, so pass a friendlier title then.
 */
export function AddStackCard({
  title,
  subtitle,
  onClick,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  onClick: () => void;
}) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ y: -4 }}
      whileTap={{ y: 1, scale: 0.99 }}
      style={{ borderRadius: RADIUS }}
      className="flex h-22 w-full items-center gap-3 border-2 border-dashed border-ink/40 bg-paper/50 px-3 text-left text-ink transition-colors outline-none hover:border-ink hover:bg-paper focus-visible:ring-3 focus-visible:ring-ring/40"
    >
      <Leading>
        <SketchIcon icon={PlusSignIcon} size={22} roughness={2} aria-hidden />
      </Leading>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-heading text-lg leading-tight font-semibold">{title}</span>
        {subtitle ? <span className="block truncate text-xs font-semibold text-ink/60">{subtitle}</span> : null}
      </span>
    </motion.button>
  );
}

/**
 * A page opened from a stack card: the card's colour fills the screen, with the top bar
 * (back, title, profile), then a row with the `subtitle` and the `actions`, then the content.
 */
export function StackPage({
  backTo,
  title,
  subtitle,
  color = STACK_COLORS[1],
  actions,
  children,
}: {
  /** Where the back button goes when there's no previous page. */
  backTo: LinkProps["to"];
  title: ReactNode;
  subtitle?: ReactNode;
  color?: string;
  /** Buttons on the right of the header (e.g. Edit, Delete). */
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-5 text-ink">
      {/* Full-screen background in <body>, so it isn't moved by the page transition. Behind everything (-z-10). */}
      {typeof document === "undefined"
        ? null
        : createPortal(
            <motion.div
              aria-hidden
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.25 }}
              className={cn("fixed inset-0 -z-10", color)}
            />,
            document.body,
          )}

      <TopBar title={title} backTo={backTo} background={color} />
      {subtitle || actions ? (
        <div className="flex min-h-11 items-center gap-3">
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink/70">{subtitle}</span>
          {actions ? <div className="flex shrink-0 gap-2">{actions}</div> : null}
        </div>
      ) : null}

      {children}
    </div>
  );
}
