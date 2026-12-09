import { Link, useCanGoBack, useRouter, type LinkProps } from "@tanstack/react-router";
import { SketchIcon } from "sketchicon";
import { ArrowLeft01Icon } from "@sketchicon/hugeicons";
import { cn } from "cn";

/** Plain round icon button, shared with the profile button so the top bar's two sides match. */
export const TOP_ICON_BUTTON =
  "grid size-10 shrink-0 place-items-center rounded-full text-ink outline-none transition-colors hover:bg-ink/10 focus-visible:ring-3 focus-visible:ring-ring/40 active:bg-ink/15 data-[state=open]:bg-ink/10";

/**
 * Icon-only back button.
 * `history`: go back to the previous page in the app (wherever you came from), or to `to`
 * when there is none (the page was opened from a link or a refresh). Without it, always goes to `to`.
 */
export function BackButton({
  to,
  history = false,
  className,
}: {
  to: LinkProps["to"];
  history?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const icon = <SketchIcon icon={ArrowLeft01Icon} size={24} roughness={3} aria-hidden />;

  if (history && canGoBack) {
    return (
      <button
        type="button"
        aria-label="Back"
        onClick={() => router.history.back()}
        className={cn(TOP_ICON_BUTTON, className)}
      >
        {icon}
      </button>
    );
  }
  return (
    <Link to={to} aria-label="Back" className={cn(TOP_ICON_BUTTON, className)}>
      {icon}
    </Link>
  );
}
