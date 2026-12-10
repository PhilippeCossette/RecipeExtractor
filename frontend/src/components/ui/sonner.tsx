import { Toaster as Sonner, type ToasterProps } from "sonner";
import { SketchIcon } from "sketchicon";
import { Alert02Icon, InformationCircleIcon, Tick02Icon } from "@sketchicon/hugeicons";

/**
 * Small confirmations ("Recipe saved", "Added to cart") as doodle stickers at the top of the screen
 * (the bottom has the nav bar). Show one with: import { toast } from "sonner"; toast.success("Recipe saved").
 * Screen readers hear them (Sonner uses a polite live region).
 */
export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="top-center"
      offset={16}
      mobileOffset={12}
      duration={2500}
      visibleToasts={3}
      icons={{
        success: <SketchIcon icon={Tick02Icon} size={18} roughness={1} aria-hidden />,
        error: <SketchIcon icon={Alert02Icon} size={18} roughness={1} aria-hidden />,
        info: <SketchIcon icon={InformationCircleIcon} size={18} roughness={1} aria-hidden />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex w-full items-center gap-2.5 rounded-2xl border-2 border-ink bg-paper px-4 py-3 font-sans text-sm font-bold text-ink shadow-doodle sm:w-auto sm:min-w-72",
          icon: "grid size-7 shrink-0 place-items-center rounded-full border-2 border-ink",
          success: "[&_[data-icon]]:bg-doodle-mint",
          error: "[&_[data-icon]]:bg-doodle-pink",
          info: "[&_[data-icon]]:bg-doodle-sky",
          title: "leading-snug",
          description: "text-xs font-semibold text-ink/70",
          actionButton:
            "ml-auto shrink-0 rounded-full border-2 border-ink bg-doodle-sun px-3 py-1 text-xs font-bold text-ink",
        },
      }}
      {...props}
    />
  );
}
