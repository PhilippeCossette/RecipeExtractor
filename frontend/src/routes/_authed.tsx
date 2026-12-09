import { Outlet, createFileRoute, redirect, useLocation } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import { AppNav } from "@/components/AppNav";
import { getSession } from "@/lib/sessionQuery";

/** Layout for signed-in pages ("_" adds no URL segment). Signed-out visitors go to /auth. */
export const Route = createFileRoute("/_authed")({
  ssr: false, // the session cookie is checked in the browser
  beforeLoad: async ({ context, location }) => {
    const session = await getSession(context.queryClient);
    // Back to this page after signing in (e.g. a list invite link opened while signed out)
    if (!session) throw redirect({ to: "/auth", search: { redirect: location.href } });
    return { session }; // child pages read it with Route.useRouteContext()
  },
  component: AuthedLayout,
});

/** Page transition settings: tweak these to change the feel. */
const PAGE_TRANSITION = {
  /** How far (px) the new page slides up from. */
  offsetY: 8,
  /**
   * Opacity the new page starts at. Not 0: the old page is gone the moment the route changes,
   * so starting from invisible flashes an empty screen between pages.
   */
  fromOpacity: 0.4,
  /** Length of the fade/slide in seconds. */
  duration: 0.2,
};

function AuthedLayout() {
  // Only the path, so changing ?search params doesn't replay the animation.
  const pathname = useLocation({ select: (location) => location.pathname });
  const reduceMotion = useReducedMotion();

  return (
    <div className="min-h-svh">
      <AppNav />
      {/* Each page starts with its own <TopBar> (back, title, profile) */}
      <main className="container-wide pt-3 pb-28 sm:pt-5">
        {/* The key changes on every page, so the new page fades and slides in. */}
        <motion.div
          key={pathname}
          initial={{ opacity: reduceMotion ? 1 : PAGE_TRANSITION.fromOpacity, y: reduceMotion ? 0 : PAGE_TRANSITION.offsetY }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: PAGE_TRANSITION.duration, ease: "easeOut" }}
        >
          <Outlet />
        </motion.div>
      </main>
    </div>
  );
}
