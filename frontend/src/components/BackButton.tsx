import { Link, useCanGoBack, useRouter, type LinkProps } from "@tanstack/react-router";
import { SketchIcon } from "sketchicon";
import { ArrowLeft01Icon } from "@sketchicon/hugeicons";

const CLASS =
  "grid size-11 shrink-0 place-items-center rounded-full border-2 border-ink bg-paper shadow-doodle-sm transition-transform outline-none hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/40 active:translate-y-0.5 active:shadow-none";

/**
 * Round doodle back button.
 * `history`: go back to the previous page in the app (wherever you came from), or to `to`
 * when there is none (the page was opened from a link or a refresh). Without it, always goes to `to`.
 */
export function BackButton({ to, history = false }: { to: LinkProps["to"]; history?: boolean }) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const icon = <SketchIcon icon={ArrowLeft01Icon} size={22} aria-hidden />;

  if (history && canGoBack) {
    return (
      <button type="button" aria-label="Back" onClick={() => router.history.back()} className={CLASS}>
        {icon}
      </button>
    );
  }
  return (
    <Link to={to} aria-label="Back" className={CLASS}>
      {icon}
    </Link>
  );
}
