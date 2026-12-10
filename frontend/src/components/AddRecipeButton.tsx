import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { cn } from "cn";
import { AnimatePresence, motion } from "motion/react";
import { SketchIcon, type SketchGeometry } from "sketchicon";
import { PlusSignIcon, Link04Icon, Search01Icon, ScanImageIcon, PencilEdit02Icon } from "@sketchicon/hugeicons";
import { ScanPhotoDrawer } from "@/components/ScanPhotoDrawer";
import { PasteLinkDrawer } from "@/components/PasteLinkDrawer";

/** How hand-drawn the icons look: 0 = clean, 1.5 = default, ~3 = very wobbly. */
const ICON_ROUGHNESS = 3;

/** The choices in the "+" menu. The FIRST one ends up closest to the button (the list is flex-col-reverse). */
const MENU_ITEMS: {
  label: string;
  icon: SketchGeometry;
  /** A doodle pastel class from styles.css. */
  color: string;
  /** Not built yet: shows a "soon" tag. */
  soon?: boolean;
  /** What tapping it opens: the paste-link sheet, the "New recipe" page, the scan-a-photo sheet, or "Find recipes". */
  opens?: "paste-link" | "write" | "scan" | "find";
}[] = [
  {
    label: "Write it myself",
    icon: PencilEdit02Icon,
    color: "bg-doodle-sky",
    opens: "write",
  },
  {
    label: "Scan a photo",
    icon: ScanImageIcon,
    color: "bg-doodle-mint",
    opens: "scan",
  },
  {
    label: "Search recipes",
    icon: Search01Icon,
    color: "bg-doodle-lemon",
    opens: "find",
  },
  { label: "Paste a link", icon: Link04Icon, color: "bg-doodle-lilac", opens: "paste-link" },
];

const parentVariant = {
  open: {
    transition: {
      staggerChildren: 0.02,
      delayChildren: 0.1,
    },
  },
  closed: {
    transition: { staggerChildren: 0.06, staggerDirection: -1 },
  },
};

const childVariant = {
  open: { opacity: 1, y: 0, scale: 1 },
  closed: { opacity: 0, y: 12, scale: 0.8 },
};

const textVariant = {
  open: { opacity: 1 },
  closed: { opacity: 0 },
};

/**
 * Round "+" button and its menu of ways to add a recipe.
 * The open state lives in AppNav, which also dims the bar and shows the backdrop.
 */
export function AddRecipeButton({
  open,
  onOpenChange,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
}) {
  const [pasteLinkOpen, setPasteLinkOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const navigate = useNavigate();

  const choose = (opens: "paste-link" | "write" | "scan" | "find" | undefined) => {
    if (!opens) return;
    onOpenChange(false);
    if (opens === "paste-link") setPasteLinkOpen(true);
    else if (opens === "scan") setScanOpen(true);
    else if (opens === "find") navigate({ to: "/find" });
    else navigate({ to: "/recipes/new" });
  };

  return (
    <div className="relative ">
      <PasteLinkDrawer open={pasteLinkOpen} onOpenChange={setPasteLinkOpen} />
      <ScanPhotoDrawer open={scanOpen} onOpenChange={setScanOpen} />

      <AnimatePresence>
        {open && (
          // Pinned above the "+" so it grows up; w-max keeps it from widening the page
          <motion.div
            variants={parentVariant}
            initial="closed"
            animate="open"
            exit="closed"
            className="absolute bottom-full left-1/2 mb-4 w-max -translate-x-1/2"
          >
            <ul className="flex flex-col-reverse items-stretch gap-3">
              {MENU_ITEMS.map(({ label, icon, soon, color, opens }, index) => {
                const pair = index % 2 === 0 ? "even" : "odd";
                return (
                  <motion.li
                    variants={childVariant}
                    whileHover={{ rotate: pair === "even" ? -2 : 2 }}
                    key={label}
                    style={{ zIndex: MENU_ITEMS.length - index }}
                    className={pair === "even" ? "-translate-x-4" : "translate-x-4"}
                  >
                    {/* relative: anchors the "soon" tag */}
                    <button
                      type="button"
                      onClick={() => choose(opens)}
                      className={`relative flex w-full items-center gap-3 rounded-sm border-2 border-ink ${color} px-5 py-3 font-semibold text-ink shadow-doodle transition-transform hover:scale-[1.03] active:scale-98`}
                    >
                      <SketchIcon icon={icon} size={26} roughness={ICON_ROUGHNESS} aria-hidden />
                      <motion.span variants={textVariant}>{label}</motion.span>

                      {soon && (
                        <motion.span
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          transition={{ duration: 0.2 }}
                          className="ml-auto absolute rotate-10 -top-2 -right-4 rounded-full border border-ink bg-paper px-2 text-[10px] uppercase"
                        >
                          soon
                        </motion.span>
                      )}
                    </button>
                  </motion.li>
                );
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        aria-label="Add a recipe"
        aria-expanded={open}
        title="Add a recipe"
        onClick={() => onOpenChange(!open)}
        className={cn(
          "shadow-doodle-round grid size-16 shrink-0 place-items-center sm:size-20 rounded-full bg-doodle-action text-paper ring-2 ring-ink outline-none transition-all duration-200 hover:bg-doodle-action-hover focus-visible:scale-110 hover:scale-98 active:bg-doodle-action-active active:scale-90",
          className,
        )}
      >
        <motion.span
          animate={{ rotate: open ? 135 : 0 }}
          transition={{
            type: "spring",
            stiffness: 400,
            damping: 30,
          }}
        >
          <SketchIcon icon={PlusSignIcon} size={28} roughness={ICON_ROUGHNESS} aria-hidden />
        </motion.span>
      </button>
    </div>
  );
}
