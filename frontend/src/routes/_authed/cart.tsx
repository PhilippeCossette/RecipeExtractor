import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { SketchIcon } from "sketchicon";
import { Cancel01Icon, ShoppingCart01Icon, UserAdd01Icon } from "@sketchicon/hugeicons";
import { cn } from "cn";
import { HouseholdSheet } from "@/components/cart/HouseholdSheet";
import { PersonAvatar } from "@/components/lists/PersonAvatar";
import { TickCircle } from "@/components/lists/AddToListDialog";
import { NoRecipeImage } from "@/components/NoRecipeImage";
import { RecipeImage } from "@/components/RecipeImage";
import { TopBar } from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { cartQuery, useCart, useCheckCartItem, useClearCart, useSetRecipeInCart } from "@/hooks/useCart";
import type { Cart, CartItem } from "@/types/cart";
import { formatAmount } from "@/utils/formatAmount";

export const Route = createFileRoute("/_authed/cart")({
  loader: ({ context }) => context.queryClient.ensureQueryData(cartQuery()),
  component: CartPage,
});

const ICON_ROUGHNESS = 3;
const recipesLabel = (n: number) => (n === 1 ? "1 recipe" : `${n} recipes`);

/**
 * The household's shopping cart: the recipes in it, then one shopping list made from all of them.
 * The same ingredient from several recipes is one line with its total, and under it where each part
 * goes ("1 tbsp · Focaccia"). Ticked items drop to "Got it". Everyone in the household shares it.
 */
function CartPage() {
  const cart = useCart();
  const { session } = Route.useRouteContext();
  const [householdOpen, setHouseholdOpen] = useState(false);
  const data = cart.data;

  return (
    <div className="flex flex-col gap-5">
      <TopBar title="Cart" />
      <div className="page-narrow flex flex-col gap-5">
        {cart.isError ? <p className="text-sm font-semibold text-destructive">{cart.error.message}</p> : null}
        {data ? (
          <>
            <HouseholdBar cart={data} onOpen={() => setHouseholdOpen(true)} />
            {data.recipes.length === 0 ? (
              <EmptyCart />
            ) : (
              <>
                <CartRecipes cart={data} />
                <ShoppingList items={data.items} />
                <ClearCart />
              </>
            )}
            <HouseholdSheet
              household={data.household}
              currentUserId={session.user.id}
              open={householdOpen}
              onOpenChange={setHouseholdOpen}
            />
          </>
        ) : null}
      </div>
    </div>
  );
}

/** Who shares this cart, and a button to invite the people you live with. */
function HouseholdBar({ cart, onOpen }: { cart: Cart; onOpen: () => void }) {
  const { people, name } = cart.household;
  const alone = people.length === 1;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex items-center gap-3 rounded-2xl border-2 border-ink bg-doodle-lemon p-3 text-left shadow-doodle transition-transform outline-none hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/40 active:translate-y-0.5 active:shadow-doodle-sm"
    >
      <span className="flex shrink-0 items-center">
        {people.slice(0, 4).map((p) => (
          <PersonAvatar key={p.id} person={p} className="-ml-2 size-9 first:ml-0" />
        ))}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-heading font-semibold">{name}</span>
        <span className="block truncate text-xs font-semibold text-ink/70">
          {alone ? "Invite the people you live with to share this cart" : `${people.length} people share this cart`}
        </span>
      </span>
      <span className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-ink bg-paper">
        <SketchIcon icon={UserAdd01Icon} size={20} roughness={ICON_ROUGHNESS} aria-hidden />
      </span>
    </button>
  );
}

/** The recipes in the cart, as a scrolling row of small cards with a remove button. */
function CartRecipes({ cart }: { cart: Cart }) {
  const setInCart = useSetRecipeInCart();
  const removing = (id: string) => setInCart.isPending && setInCart.variables?.recipeId === id;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-bold text-ink/70">{recipesLabel(cart.recipes.length)}</h2>
      <ul className="-mx-4 flex gap-3 overflow-x-auto px-4 pt-1 pb-3 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
        <AnimatePresence initial={false}>
          {cart.recipes.map((recipe) => (
            <motion.li
              key={recipe.id}
              layout
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: removing(recipe.id) ? 0.4 : 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="relative w-36 shrink-0"
            >
              <Link
                to="/recipes/$recipeId"
                params={{ recipeId: recipe.id }}
                className="flex h-full flex-col overflow-hidden rounded-2xl border-2 border-ink bg-paper shadow-doodle-sm transition-transform outline-none hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/40"
              >
                <RecipeImage
                  src={recipe.image}
                  alt=""
                  className="aspect-4/3 w-full border-b-2 border-ink object-cover"
                  fallback={<NoRecipeImage className="aspect-4/3 border-b-2 border-ink bg-doodle-sky" />}
                />
                <span className="line-clamp-2 px-2.5 py-2 text-xs leading-snug font-bold">{recipe.title}</span>
              </Link>
              <button
                type="button"
                aria-label={`Take ${recipe.title} out of the cart`}
                disabled={removing(recipe.id)}
                onClick={() => setInCart.mutate({ recipeId: recipe.id, inCart: false })}
                className="absolute -top-2 -right-2 grid size-8 place-items-center rounded-full border-2 border-ink bg-paper shadow-doodle-sm outline-none hover:bg-destructive hover:text-paper focus-visible:ring-3 focus-visible:ring-ring/40"
              >
                <SketchIcon icon={Cancel01Icon} size={14} roughness={2} aria-hidden />
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}

/** The shopping list: what's left to get, then what you've got (struck through). */
function ShoppingList({ items }: { items: CartItem[] }) {
  const check = useCheckCartItem();
  const toGet = items.filter((i) => !i.checked);
  const got = items.filter((i) => i.checked);
  const toggle = (item: CartItem) => {
    navigator.vibrate?.(8);
    check.mutate({ key: item.key, checked: !item.checked });
  };

  return (
    <LayoutGroup>
      <section className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3">
          <h2 className="font-heading text-xl font-semibold">Shopping list</h2>
          <span className="text-sm font-bold text-ink/60 tabular-nums">
            {got.length} of {items.length}
          </span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full border-2 border-ink bg-paper">
          <motion.div
            className="h-full bg-doodle-mint"
            initial={false}
            animate={{ width: items.length ? `${(got.length / items.length) * 100}%` : 0 }}
            transition={{ type: "spring", visualDuration: 0.35, bounce: 0.2 }}
          />
        </div>

        {toGet.length ? (
          <motion.ul layout className="overflow-hidden rounded-2xl border-2 border-ink bg-paper shadow-doodle">
            <AnimatePresence initial={false}>
              {toGet.map((item) => (
                <ItemRow key={item.key} item={item} onToggle={() => toggle(item)} />
              ))}
            </AnimatePresence>
          </motion.ul>
        ) : (
          <motion.p
            layout
            initial={{ opacity: 0, scale: 0.9, rotate: -2 }}
            animate={{ opacity: 1, scale: 1, rotate: -1 }}
            className="w-fit self-center rounded-xl border-2 border-ink bg-doodle-mint px-4 py-2 text-sm font-bold shadow-doodle-sm"
          >
            Got everything. Happy cooking!
          </motion.p>
        )}

        {got.length ? (
          <motion.section layout className="flex flex-col gap-2 pt-2">
            <h3 className="text-sm font-bold text-ink/60">Got it</h3>
            <ul className="overflow-hidden rounded-2xl border-2 border-dashed border-ink/30 bg-paper/60">
              <AnimatePresence initial={false}>
                {got.map((item) => (
                  <ItemRow key={item.key} item={item} onToggle={() => toggle(item)} />
                ))}
              </AnimatePresence>
            </ul>
          </motion.section>
        ) : null}
      </section>
    </LayoutGroup>
  );
}

/** One ingredient: tick, name, total, and under it where each part goes. Tap anywhere to tick. */
function ItemRow({ item, onToggle }: { item: CartItem; onToggle: () => void }) {
  const total = item.totals.map((t) => formatAmount(t.quantity, t.unit)).join(" + ");
  return (
    <motion.li
      layout="position"
      layoutId={`cart-item-${item.key}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ type: "spring", visualDuration: 0.3, bounce: 0.15 }}
      className="border-b-2 border-dashed border-ink/15 last:border-b-0"
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={item.checked}
        onClick={onToggle}
        className="flex w-full items-start gap-3 px-3 py-3 text-left outline-none focus-visible:bg-muted hover:bg-muted/60"
      >
        <span className="pt-0.5">
          <TickCircle checked={item.checked} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-3">
            <span
              className={cn(
                "min-w-0 flex-1 font-bold first-letter:uppercase",
                item.checked && "text-ink/45 line-through decoration-2",
              )}
            >
              {item.name}
            </span>
            {total ? (
              <span className={cn("shrink-0 text-sm font-bold tabular-nums", item.checked ? "text-ink/40" : "text-ink")}>
                {total}
              </span>
            ) : null}
          </span>
          <span className="mt-1 flex flex-col gap-0.5">
            {item.uses.map((use, i) => (
              <span key={`${use.recipeId}-${i}`} className="truncate text-xs font-semibold text-ink/55">
                <span className="text-ink/75">{formatAmount(use.quantity, use.unit, use.quantityMax) || use.notes || "some"}</span>
                {" · "}
                {use.recipeTitle}
              </span>
            ))}
          </span>
        </span>
      </button>
    </motion.li>
  );
}

/** Empty the cart (tap twice, so it isn't done by accident). */
function ClearCart() {
  const clear = useClearCart();
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    if (!confirming) return;
    const timer = setTimeout(() => setConfirming(false), 4000);
    return () => clearTimeout(timer);
  }, [confirming]);
  return (
    <Button
      variant={confirming ? "destructive-solid" : "destructive"}
      className="self-center"
      disabled={clear.isPending}
      onClick={() => (confirming ? clear.mutate(undefined, { onSuccess: () => setConfirming(false) }) : setConfirming(true))}
    >
      {clear.isPending ? "Emptying..." : confirming ? "Tap again to empty the cart" : "Empty cart"}
    </Button>
  );
}

function EmptyCart() {
  return (
    <div className="flex flex-col items-center gap-4 pt-6 text-center">
      <span className="grid size-20 -rotate-6 place-items-center rounded-full border-2 border-ink bg-doodle-mint shadow-doodle">
        <SketchIcon icon={ShoppingCart01Icon} size={40} roughness={ICON_ROUGHNESS} aria-hidden />
      </span>
      <div>
        <h2 className="font-heading text-xl font-semibold">Your cart is empty</h2>
        <p className="mx-auto max-w-xs text-sm font-semibold text-ink/60">
          Open a recipe and tap "Add to cart". Its ingredients land here, added up with the other recipes.
        </p>
      </div>
      <Button asChild>
        <Link to="/recipes">Browse recipes</Link>
      </Button>
    </div>
  );
}
