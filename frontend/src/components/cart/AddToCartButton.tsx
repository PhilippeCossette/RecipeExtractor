import { useState } from "react";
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

  const toggle = () => {
    const next = !inCart;
    navigator.vibrate?.(8);
    setError(null);
    setPending(next);
    setInCart
      .mutateAsync({ recipeId, inCart: next })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Couldn't update the cart."))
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

  return (
    <>
      {showLabel ? (
        <Button
          variant={inCart ? "soft" : "outline"}
          size={size ?? "lg"}
          aria-pressed={inCart}
          onClick={toggle}
          className={inCart ? "bg-doodle-mint hover:bg-doodle-mint/80" : undefined}
        >
          {icon}
          {inCart ? "In cart" : "Add to cart"}
        </Button>
      ) : (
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
      {error && showLabel ? (
        <p role="alert" className="w-full text-sm font-semibold text-destructive">
          {error}
        </p>
      ) : null}
      {error && !showLabel ? (
        <span role="alert" className="sr-only">
          {error}
        </span>
      ) : null}
    </>
  );
}
