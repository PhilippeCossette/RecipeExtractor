import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { AnimatePresence, motion } from "motion/react";
import { SketchIcon } from "sketchicon";
import { ShoppingCartAdd01Icon, ShoppingCartCheck01Icon } from "@sketchicon/hugeicons";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { useInCart, useSetRecipeInCart } from "@/hooks/useCart";

const ICON_ROUGHNESS = 3;

/**
 * "Add to cart" / "In cart" toggle for a recipe. Flips straight away; the server catches up
 * (adding can take a second while new ingredient names are matched).
 * `showLabel`: a wide button with text (recipe page); without it, an icon button (recipe cards).
 */
export function AddToCartButton({
  recipeId,
  showLabel = false,
  size,
}: {
  recipeId: string;
  showLabel?: boolean;
  size?: "lg" | "xl" | "icon-xl";
}) {
  const serverInCart = useInCart(recipeId);
  const setInCart = useSetRecipeInCart();
  /** The tap the server hasn't confirmed yet. */
  const [pending, setPending] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inCart = pending ?? serverInCart;

  const navigate = useNavigate();

  const toggle = () => {
    const next = !inCart;
    navigator.vibrate?.(8);
    setError(null);
    setPending(next);
    setInCart
      .mutateAsync({ recipeId, inCart: next })
      .then(() =>
        next
          ? toast.success("Added to cart", {
              id: `cart-${recipeId}`, // tapping again replaces it instead of stacking
              action: { label: "View", onClick: () => navigate({ to: "/cart" }) },
            })
          : toast.success("Removed from cart", { id: `cart-${recipeId}` }),
      )
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : "Couldn't update the cart.";
        setError(message);
        toast.error(message, { id: `cart-${recipeId}` });
      })
      .finally(() => setPending(null));
  };

  const icon = (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={inCart ? "in" : "out"}
        initial={{ scale: 0.6, rotate: -12, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        exit={{ scale: 0.6, opacity: 0 }}
        transition={{ type: "spring", visualDuration: 0.25, bounce: 0.5 }}
        className="grid"
      >
        <SketchIcon
          icon={inCart ? ShoppingCartCheck01Icon : ShoppingCartAdd01Icon}
          size={showLabel ? 22 : 28}
          roughness={ICON_ROUGHNESS}
          aria-hidden
        />
      </motion.span>
    </AnimatePresence>
  );

  if (showLabel) {
    // Full width of its spot, and the same variant both ways (only the colour changes), so
    // switching "Add to cart" / "In cart" never resizes it or moves what's around it
    return (
      <div className="flex min-w-0 flex-col gap-1">
        <Button
          variant="outline"
          size={size ?? "lg"}
          aria-pressed={inCart}
          onClick={toggle}
          className={cn("w-full gap-1.5 px-2.5 sm:gap-2 sm:px-5", inCart && "bg-doodle-mint hover:bg-doodle-mint/80 aria-expanded:bg-doodle-mint")}
        >
          {icon}
          <span className="truncate">{inCart ? "In cart" : "Add to cart"}</span>
        </Button>
        {error ? (
          <p role="alert" className="text-xs font-semibold text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <>
      {(
        // Icon only (recipe cards): no room for a message, so a failed tap shows a red outline and
        // the message on hover / to screen readers, without pushing the other buttons out of the row
        <Button
          variant="outline"
          size={size ?? "icon-xl"}
          aria-pressed={inCart}
          aria-invalid={error ? true : undefined}
          aria-label={inCart ? "In cart (tap to take out)" : "Add to cart"}
          title={error ?? (inCart ? "In cart" : "Add to cart")}
          onClick={toggle}
          className={cn("@max-[17rem]/card:size-11", inCart && "bg-doodle-mint hover:bg-doodle-mint/80")}
        >
          {icon}
        </Button>
      )}
      {error ? (
        <span role="alert" className="sr-only">
          {error}
        </span>
      ) : null}
    </>
  );
}
