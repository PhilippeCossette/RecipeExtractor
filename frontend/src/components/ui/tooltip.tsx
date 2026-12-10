import { useRef, useState, type ReactNode } from "react";
import { cn } from "cn";
import { Tooltip as TooltipPrimitive } from "radix-ui";

/**
 * Doodle tooltip: a small ink bubble next to its trigger. Opens on hover and keyboard focus like any
 * tooltip, and also on tap (phones have no hover), so it works for hints behind an icon.
 *
 *   <Tooltip content="Done the recipe? You could fill it in.">
 *     <button aria-label="Missing details">…</button>
 *   </Tooltip>
 */
export function Tooltip({
  content,
  side = "top",
  className,
  children,
}: {
  content: ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  className?: string;
  /** One element that takes a ref (a button). */
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // Radix closes a tooltip when its trigger is pressed, so a tap is read against the state before the press
  const openOnPress = useRef(false);
  return (
    <TooltipPrimitive.Provider delayDuration={150}>
      <TooltipPrimitive.Root open={open} onOpenChange={setOpen}>
        <TooltipPrimitive.Trigger
          asChild
          onPointerDown={() => (openOnPress.current = open)}
          onClick={() => setOpen(!openOnPress.current)}
        >
          {children}
        </TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side={side}
            sideOffset={8}
            collisionPadding={12}
            className={cn(
              "z-50 max-w-60 rounded-xl border-2 border-ink bg-ink px-3 py-2 text-xs font-bold text-paper shadow-doodle-sm",
              "data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0 data-[state=delayed-open]:zoom-in-90",
              "data-[state=instant-open]:animate-in data-[state=instant-open]:fade-in-0 data-[state=instant-open]:zoom-in-90",
              "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
              className,
            )}
          >
            {content}
            <TooltipPrimitive.Arrow className="fill-ink" width={12} height={6} />
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}
