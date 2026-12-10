import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

/** On page changes, wait this long before covering the screen, so quick ones don't flash it (ms). */
const SHOW_AFTER = 150;
/** Once shown, keep it at least this long, so it doesn't blink in and out (ms). */
const MIN_VISIBLE = 500;

const DOTS = ["bg-doodle-pink", "bg-doodle-sky", "bg-doodle-mint"];

/**
 * Full-screen loader that slides up out of the way once the page is ready.
 * It's in the first HTML the server sends, so the app opens on it instead of a blank or half-drawn
 * page; after that it comes back (sliding down) only when a page change takes a while.
 * Mounted once in the root layout; it follows the router's pending state.
 */
export function LoadingSheet() {
  const pending = useRouterState({ select: (s) => s.status === "pending" });
  const visible = useLoaderVisible(pending);
  const reduceMotion = useReducedMotion();

  return (
    // initial={false}: the server already drew it, so the first render doesn't slide it in again
    <AnimatePresence initial={false}>
      {visible ? (
        <motion.div
          key="loading"
          role="status"
          aria-live="polite"
          aria-label="Loading"
          initial={{ y: "-100%" }}
          animate={{ y: 0 }}
          exit={{ y: "-100%" }}
          transition={{ type: "spring", visualDuration: 0.45, bounce: 0.15 }}
          className="fixed inset-0 z-60 flex flex-col items-center justify-center gap-5 border-b-2 border-ink bg-doodle-sun text-ink"
        >
          <span className="flex items-end gap-2.5" aria-hidden>
            {DOTS.map((color, i) => (
              <motion.span
                key={color}
                className={`size-5 rounded-full border-2 border-ink shadow-doodle-sm ${color}`}
                animate={reduceMotion ? undefined : { y: [0, -14, 0] }}
                transition={{ duration: 0.65, repeat: Infinity, ease: "easeInOut", delay: i * 0.13 }}
              />
            ))}
          </span>
          <span className="font-heading text-2xl font-semibold">Loading...</span>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/**
 * Whether to show the loader. True at first (covers the app while it starts), then follows `pending`:
 * shown only after SHOW_AFTER ms of loading, and then for at least MIN_VISIBLE ms.
 */
function useLoaderVisible(pending: boolean) {
  const [visible, setVisible] = useState(true);
  const [shownAt, setShownAt] = useState(() => Date.now());

  useEffect(() => {
    if (pending && !visible) {
      const timer = setTimeout(() => {
        setVisible(true);
        setShownAt(Date.now());
      }, SHOW_AFTER);
      return () => clearTimeout(timer);
    }
    if (!pending && visible) {
      const timer = setTimeout(() => setVisible(false), Math.max(0, MIN_VISIBLE - (Date.now() - shownAt)));
      return () => clearTimeout(timer);
    }
  }, [pending, visible, shownAt]);

  return visible;
}
