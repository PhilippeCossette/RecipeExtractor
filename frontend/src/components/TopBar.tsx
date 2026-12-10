import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { useRouteContext, type LinkProps } from "@tanstack/react-router";
import { cn } from "cn";
import { BackButton } from "@/components/BackButton";
import { ProfileMenu } from "@/components/ProfileMenu";

/** Scrolled this far (px) before scrolling down hides the bar. */
const HIDE_AFTER = 64;

/** Whether the bar should hide (scrolling down). */
function useHideOnScroll() {
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);

  useMotionValueEvent(scrollY, "change", (y) => {
    const delta = y - (scrollY.getPrevious() ?? y);
    if (Math.abs(delta) < 1) return; // ignore tiny jitters (iOS bounce, trackpads)
    setHidden(delta > 0 && y > HIDE_AFTER);
  });

  return hidden;
}

/**
 * The top of a signed-in page: back button on the left (only when `backTo` is given), the page's
 * title in the middle, the profile button on the right.
 *
 *   <TopBar title="Lists" />
 *   <TopBar title={list.name} backTo="/lists" />
 *
 * It stays fixed at the top of the screen: scrolling down slides it away, scrolling up brings it
 * back. A spacer keeps its place in the page, so nothing starts underneath it.
 *
 * `backTo`: where the back button goes when there's no previous page in the app (opened from a
 * link or a refresh); otherwise it goes back to wherever you came from.
 * `background`: the bar's colour (a page with a coloured background passes its own).
 */
export function TopBar({
  title,
  backTo,
  background = "bg-background",
}: {
  title: ReactNode;
  backTo?: LinkProps["to"];
  background?: string;
}) {
  const { session } = useRouteContext({ from: "/_authed" });
  const hidden = useHideOnScroll();

  const bar = (
    <motion.div
      className={cn(
        "fixed inset-x-0 top-0 z-40 shadow-[0_2px_0_var(--color-ink)]",
        background,
      )}
      initial={false}
      // -100% moves the bar itself off screen; its 2px line (drawn just below it) stays at the top edge
      animate={{ y: hidden ? "-100%" : "0%" }}
      transition={{ type: "spring", duration: 0.35, bounce: 0 }}
    >
      {/* Same width and top padding as <main>, so the bar sits exactly where the page's top was */}
      <header className="container-wide grid grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-center gap-2 py-3 md:py-4">
        {/* Same-width side columns keep the title centred whether or not there's a back button */}
        <div>{backTo ? <BackButton to={backTo} history /> : null}</div>
        <h1 className="truncate text-center text-xl">{title}</h1>
        <ProfileMenu user={session.user} />
      </header>
    </motion.div>
  );

  return (
    <>
      {/* Spacer: the bar's height plus a little room, so the page's content starts below it */}
      <div aria-hidden className="h-12 shrink-0" />
      {/* In <body>: the page transition moves (transforms) the page, which would break position: fixed */}
      {typeof document === "undefined"
        ? null
        : createPortal(bar, document.body)}
    </>
  );
}
