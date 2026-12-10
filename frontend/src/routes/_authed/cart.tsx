import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { SketchIcon, type SketchGeometry } from "sketchicon";
import {
  Cancel01Icon,
  Delete02Icon,
  FridgeIcon,
  PlusSignIcon,
  ShoppingCart01Icon,
  UserAdd01Icon,
} from "@sketchicon/hugeicons";
import { cn } from "cn";
import { FridgeSheet } from "@/components/cart/FridgeSheet";
import { HouseholdSheet } from "@/components/cart/HouseholdSheet";
import { MoreMenu, MoreMenuItem } from "@/components/MoreMenu";
import { NewSticker } from "@/components/NewSticker";
import { useMarkCartSeen } from "@/hooks/useUpdates";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PersonAvatar } from "@/components/lists/PersonAvatar";
import { TickCircle } from "@/components/lists/AddToListDialog";
import { NoRecipeImage } from "@/components/NoRecipeImage";
import { RecipeImage } from "@/components/RecipeImage";
import { TopBar } from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { cartQuery, useCart, useCheckCartItem, useClearCart, useSetRecipeInCart } from "@/hooks/useCart";
import type { Cart, CartItem, CartUse } from "@/types/cart";
import { formatAmount } from "@/utils";

export const Route = createFileRoute("/_authed/cart")({
  loader: ({ context }) => context.queryClient.ensureQueryData(cartQuery()),
  component: CartPage,
});

const ICON_ROUGHNESS = 3;
const recipesLabel = (n: number) => (n === 1 ? "1 recipe" : `${n} recipes`);

/**
 * The household's shopping cart: the recipes in it, then one shopping list made from all of them.
 * The same ingredient from several recipes is one line, with the recipes that use it under it
 * with what each recipe needs ("¼ cup · Tacos"). Ticked items drop to "Got it", and what's "Always in
 * the fridge" sits apart at the bottom. Everyone in the household shares it.
 */
function CartPage() {
  const cart = useCart();
  const { session } = Route.useRouteContext();
  const [householdOpen, setHouseholdOpen] = useState(false);
  const [emptying, setEmptying] = useState(false);
  const [fridgeOpen, setFridgeOpen] = useState(false);
  const data = cart.data;
  // Opening the cart: what others put in stops being new (the stickers stay for this visit)
  useMarkCartSeen(Boolean(data));

  return (
    <div className="flex flex-col gap-5">
      <TopBar title="Cart" />
      {/* Phones: one column. Computers: the household and recipes on the left, the shopping list beside them */}
      <div className={cn("mx-auto flex w-full max-w-3xl flex-col gap-5", data?.recipes.length && "lg:max-w-6xl")}>
        {cart.isError ? <p className="text-sm font-semibold text-destructive">{cart.error.message}</p> : null}
        {data ? (
          <>
            {data.recipes.length === 0 ? (
              <>
                <CartTiles
                  cart={data}
                  onOpenHousehold={() => setHouseholdOpen(true)}
                  onOpenFridge={() => setFridgeOpen(true)}
                />
                <EmptyCart />
              </>
            ) : (
              <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-8">
                <div className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-24">
                  <CartTiles
                    cart={data}
                    onOpenHousehold={() => setHouseholdOpen(true)}
                    onOpenFridge={() => setFridgeOpen(true)}
                  />
                <CartRecipes
                  cart={data}
                  menu={
                    <MoreMenu label="Cart options">
                      <MoreMenuItem icon={Delete02Icon} destructive onSelect={() => setEmptying(true)}>
                        Empty cart
                      </MoreMenuItem>
                    </MoreMenu>
                  }
                />
                </div>
                <div className="min-w-0">
                  <ShoppingList items={data.items} onOpenFridge={() => setFridgeOpen(true)} />
                </div>
                <EmptyCartDialog open={emptying} onOpenChange={setEmptying} />
              </div>
            )}
            <HouseholdSheet
              household={data.household}
              currentUserId={session.user.id}
              open={householdOpen}
              onOpenChange={setHouseholdOpen}
            />
            <FridgeSheet fridge={data.fridge} items={data.items} open={fridgeOpen} onOpenChange={setFridgeOpen} />
          </>
        ) : null}
      </div>
    </div>
  );
}

/**
 * A square-ish tile in the row at the top of the cart: a picture (avatars, an icon) with a small
 * action badge in the corner, then a title and one line under it. Tapping it opens its sheet.
 */
function CartTile({
  color,
  picture,
  badge,
  title,
  subtitle,
  onClick,
}: {
  color: string;
  picture: ReactNode;
  badge: SketchGeometry;
  title: ReactNode;
  subtitle: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex min-w-0 flex-col gap-3 rounded-2xl border-2 border-ink p-3 text-left text-ink shadow-doodle transition-transform outline-none hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/40 active:translate-y-0.5 active:shadow-doodle-sm",
        color,
      )}
    >
      <span className="flex items-start justify-between gap-2">
        {picture}
        <span className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-ink bg-paper">
          <SketchIcon icon={badge} size={16} roughness={ICON_ROUGHNESS} aria-hidden />
        </span>
      </span>
      <span className="min-w-0">
        <span className="block truncate font-heading leading-tight font-semibold">{title}</span>
        <span className="block truncate text-xs font-semibold text-ink/70">{subtitle}</span>
      </span>
    </button>
  );
}

/**
 * The two tiles at the top of the cart, side by side: who shares it (the household) and what they
 * always have (the fridge). Each opens its sheet.
 */
function CartTiles({
  cart,
  onOpenHousehold,
  onOpenFridge,
}: {
  cart: Cart;
  onOpenHousehold: () => void;
  onOpenFridge: () => void;
}) {
  const { people, name } = cart.household;
  const fridge = cart.fridge;
  return (
    <div className="grid grid-cols-2 gap-3">
      <CartTile
        color="bg-doodle-lemon"
        onClick={onOpenHousehold}
        badge={UserAdd01Icon}
        picture={
          <span className="flex min-w-0 items-center">
            {people.slice(0, 3).map((p) => (
              <PersonAvatar key={p.id} person={p} className="-ml-2.5 size-10 first:ml-0" />
            ))}
            {people.length > 3 ? (
              <span className="-ml-2.5 grid size-10 place-items-center rounded-full border-2 border-ink bg-paper text-xs font-bold">
                +{people.length - 3}
              </span>
            ) : null}
          </span>
        }
        title={name}
        subtitle={people.length === 1 ? "Invite your household" : `${people.length} people share this cart`}
      />
      <CartTile
        color="bg-doodle-sky"
        onClick={onOpenFridge}
        badge={PlusSignIcon}
        picture={
          <span className="grid size-10 place-items-center rounded-full border-2 border-ink bg-paper">
            <SketchIcon icon={FridgeIcon} size={22} roughness={ICON_ROUGHNESS} aria-hidden />
          </span>
        }
        title="Always in the fridge"
        subtitle={fridge.length ? fridge.map((f) => f.name).join(", ") : "What you always have"}
      />
    </div>
  );
}

/**
 * The recipes in the cart, as a scrolling row of small cards, each with an X that takes it out.
 * `menu`: the page's "⋯", on the right of the heading.
 */
function CartRecipes({ cart, menu }: { cart: Cart; menu: ReactNode }) {
  const setInCart = useSetRecipeInCart();
  const removing = (id: string) => setInCart.isPending && setInCart.variables?.recipeId === id;
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-ink/70">{recipesLabel(cart.recipes.length)}</h2>
        {menu}
      </div>
      {/* Phones and tablets: a row you swipe, running to the screen edges (matches the page padding) so
          the last card scrolls fully into view. Computers: wraps into as many columns as fit beside the
          shopping list, never narrower than a card. */}
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto scroll-px-4 px-4 pt-1 pb-3 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
        <AnimatePresence initial={false}>
          {cart.recipes.map((recipe) => (
            <motion.li
              key={recipe.id}
              layout
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: removing(recipe.id) ? 0.4 : 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="relative w-36 shrink-0 snap-start lg:w-auto"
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
                {/* One line, cut with "..." (the full title is on hover and on the recipe) */}
                <span title={recipe.title} className="truncate px-2.5 py-2 text-xs leading-snug font-bold">
                  {recipe.title}
                </span>
              </Link>
              {recipe.isNew ? (
                <NewSticker by={recipe.addedBy} className="pointer-events-none absolute top-1.5 left-1.5 max-w-[calc(100%-2.75rem)]" />
              ) : null}
              {/* The one exception to the "⋯" rule: taking a recipe out of the cart is quick and easy to
                  undo (add it back), so it's a plain X that does it right away */}
              <button
                type="button"
                aria-label={`Take ${recipe.title} out of the cart`}
                disabled={removing(recipe.id)}
                onClick={() => setInCart.mutate({ recipeId: recipe.id, inCart: false })}
                className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full border-2 border-ink bg-paper shadow-doodle-sm transition-colors outline-none hover:bg-destructive hover:text-paper focus-visible:ring-3 focus-visible:ring-ring/40 active:translate-y-0.5 active:shadow-none"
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

/**
 * The shopping list: what's left to get, then what you've got (struck through), then what's
 * "Always in the fridge" (not counted: there's nothing to buy, but you can still check you have enough).
 */
function ShoppingList({ items, onOpenFridge }: { items: CartItem[]; onOpenFridge: () => void }) {
  const check = useCheckCartItem();
  const toBuy = items.filter((i) => !i.inFridge);
  const toGet = toBuy.filter((i) => !i.checked);
  const got = toBuy.filter((i) => i.checked);
  const inFridge = items.filter((i) => i.inFridge);
  const toggle = (item: CartItem) => {
    navigator.vibrate?.(8);
    check.mutate({ key: item.key, checked: !item.checked });
  };

  return (
    <LayoutGroup>
      <section className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3">
          <h2 className="font-heading text-xl font-semibold">Shopping list</h2>
          <span className="text-sm font-bold text-ink/70 tabular-nums">
            {got.length} of {toBuy.length}
          </span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full border-2 border-ink bg-paper">
          <motion.div
            className="h-full bg-doodle-mint"
            initial={false}
            animate={{ width: toBuy.length ? `${(got.length / toBuy.length) * 100}%` : 0 }}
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
            <h3 className="text-sm font-bold text-ink/70">Got it</h3>
            <ul className="overflow-hidden rounded-2xl border-2 border-dashed border-ink/30 bg-paper/60">
              <AnimatePresence initial={false}>
                {got.map((item) => (
                  <ItemRow key={item.key} item={item} onToggle={() => toggle(item)} />
                ))}
              </AnimatePresence>
            </ul>
          </motion.section>
        ) : null}

        {inFridge.length ? (
          <motion.section layout className="flex flex-col gap-2 pt-2">
            <div className="flex items-center gap-2">
              <SketchIcon icon={FridgeIcon} size={18} roughness={ICON_ROUGHNESS} aria-hidden />
              <h3 className="flex-1 text-sm font-bold text-ink/70">Always in the fridge</h3>
              <Button variant="link" size="sm" onClick={onOpenFridge} className="h-auto">
                Edit
              </Button>
            </div>
            <ul className="overflow-hidden rounded-2xl border-2 border-dashed border-ink/30 bg-doodle-sky/30">
              <AnimatePresence initial={false}>
                {inFridge.map((item) => (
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

/**
 * How much each recipe needs, one line per recipe: "¼ cup · Tacos". A recipe that lists the
 * ingredient twice (dough and topping) gets both amounts: "2 tbsp + 1 tsp · Focaccia".
 * No amount ("salt to taste"): just the recipe.
 */
function amountsByRecipe(uses: CartUse[]) {
  const byRecipe = new Map<string, string[]>();
  for (const use of uses) {
    const amounts = byRecipe.get(use.recipeTitle) ?? [];
    const amount = formatAmount(use);
    if (amount) amounts.push(amount);
    byRecipe.set(use.recipeTitle, amounts);
  }
  return [...byRecipe].map(([recipe, amounts]) => ({ recipe, amount: amounts.join(" + ") || null }));
}

/** One ingredient: tick, name (and the total when several recipes need it), then what each recipe needs. Tap anywhere to tick. */
function ItemRow({ item, onToggle }: { item: CartItem; onToggle: () => void }) {
  const perRecipe = amountsByRecipe(item.uses);
  // The total only adds something when it adds several recipes up
  const total = perRecipe.length > 1 ? item.totals.map((t) => formatAmount(t)).join(" + ") : "";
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
          <span className="flex items-baseline gap-2">
            <span
              className={cn(
                "min-w-0 flex-1 font-bold first-letter:uppercase",
                item.checked && "text-ink/45 line-through decoration-2",
              )}
            >
              {item.name}
            </span>
            {total ? (
              <span className={cn("shrink-0 text-sm font-bold tabular-nums", item.checked && "text-ink/45")}>
                {total}
              </span>
            ) : null}
          </span>
          <span className="mt-0.5 flex flex-col text-xs font-semibold text-ink/65">
            {perRecipe.map(({ recipe, amount }) => (
              <span key={recipe} className="truncate">
                {amount ? <span className="font-bold text-ink/75 tabular-nums">{amount}</span> : null}
                {amount ? " · " : "For "}
                {recipe}
              </span>
            ))}
          </span>
        </span>
      </button>
    </motion.li>
  );
}

/** "Empty cart" from the page's "⋯": asks first, like every other delete. */
function EmptyCartDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const clear = useClearCart();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) clear.reset();
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Empty the cart?</DialogTitle>
          <DialogDescription>
            Every recipe comes out of the cart, for everyone in the household. The recipes stay saved.
          </DialogDescription>
        </DialogHeader>
        {clear.isError ? <p className="text-sm text-destructive">{clear.error.message}</p> : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive-solid"
            disabled={clear.isPending}
            onClick={() =>
              clear.mutate(undefined, {
                onSuccess: () => {
                  toast.success("Cart cleared");
                  onOpenChange(false);
                },
              })
            }
          >
            {clear.isPending ? "Emptying..." : "Empty cart"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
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
        <p className="mx-auto max-w-xs text-sm font-semibold text-ink/70">
          Open a recipe and tap "Add to cart". Its ingredients land here, added up with the other recipes.
        </p>
      </div>
      <Button asChild>
        <Link to="/recipes">Browse recipes</Link>
      </Button>
    </div>
  );
}
