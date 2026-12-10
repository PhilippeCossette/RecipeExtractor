import { motion } from "motion/react";
import { cn } from "cn";

/**
 * The red "New" sticker on something another person added since you last looked (a recipe in a
 * shared list or the cart, a list with new recipes). Same red as the dot on the tabs.
 *
 *   <NewSticker />                  "New"
 *   <NewSticker by="Sam" />         "New · Sam"
 *   <NewSticker label="2 new" />
 */
export function NewSticker({ label = "New", by, className }: { label?: string; by?: string | null; className?: string }) {
  return (
    <motion.span
      initial={{ scale: 0, rotate: -12 }}
      animate={{ scale: 1, rotate: -3 }}
      transition={{ type: "spring", visualDuration: 0.35, bounce: 0.5 }}
      className={cn(
        "inline-block max-w-full truncate rounded-full border-2 border-ink bg-destructive px-2 py-0.5 text-[11px] leading-tight font-bold text-paper shadow-doodle-sm",
        className,
      )}
    >
      {by ? `${label} · ${by}` : label}
    </motion.span>
  );
}
