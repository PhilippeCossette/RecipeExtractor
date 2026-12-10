import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { SketchIcon } from "sketchicon";
import { Cancel01Icon, FridgeIcon, PlusSignIcon } from "@sketchicon/hugeicons";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { useAddFridgeItem, useRemoveFridgeItem } from "@/hooks/useCart";
import type { CartItem, FridgeItem } from "@/types/cart";

const ICON_ROUGHNESS = 3;

/** Most shopping-list names offered as one-tap suggestions. */
const SUGGESTIONS = 8;

/**
 * The household's "Always in the fridge" list: what they always have (eggs, butter, olive oil...),
 * so it doesn't show as something to buy. Type a name, or tap one from the shopping list.
 * Shared by everyone in the household, like the cart.
 */
export function FridgeSheet({
  fridge,
  items,
  open,
  onOpenChange,
}: {
  fridge: FridgeItem[];
  /** The shopping list, for suggestions. */
  items: CartItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const add = useAddFridgeItem();
  const remove = useRemoveFridgeItem();
  const [name, setName] = useState("");
  // Things on the shopping list that aren't in the fridge yet
  const suggestions = items.filter((i) => !i.inFridge).slice(0, SUGGESTIONS);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next = name.trim();
    if (!next) return;
    add.mutate(next, { onSuccess: () => setName("") });
  };

  return (
    <Drawer
      open={open}
      onOpenChange={(next) => {
        if (!next) add.reset();
        onOpenChange(next);
      }}
    >
      <DrawerContent className="bg-background text-ink">
        <div className="flex min-h-0 w-full flex-1 flex-col gap-4 overflow-y-auto overscroll-contain *:shrink-0 px-4 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6">
          <div className="flex items-end gap-3">
            <div className="min-w-0 flex-1">
              <DrawerTitle className="font-heading text-xl leading-tight font-semibold text-ink">
                Always in the fridge
              </DrawerTitle>
              <DrawerDescription className="text-xs font-semibold text-ink/70">
                What your household always has. It won't show as something to buy.
              </DrawerDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>

          <form onSubmit={submit} className="flex items-center gap-2">
            <Input
              value={name}
              maxLength={100}
              onChange={(e) => setName(e.target.value)}
              placeholder="Eggs, butter, olive oil..."
              aria-label="Ingredient"
              className="h-11 flex-1 bg-paper"
            />
            <Button type="submit" disabled={add.isPending || !name.trim()} className="h-11 shrink-0">
              {add.isPending ? "Adding..." : "Add"}
            </Button>
          </form>
          {add.isError ? <p className="text-sm font-semibold text-destructive">{add.error.message}</p> : null}

          {fridge.length ? (
            <ul className="flex flex-wrap gap-2" aria-label="In the fridge">
              <AnimatePresence initial={false}>
                {fridge.map((item) => (
                  <motion.li
                    key={item.key}
                    layout
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: remove.isPending && remove.variables === item.key ? 0.4 : 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    className="flex items-center gap-1 rounded-full border-2 border-ink bg-doodle-sky py-1 pr-1 pl-3 text-sm font-bold"
                  >
                    <span className="first-letter:uppercase">{item.name}</span>
                    <button
                      type="button"
                      aria-label={`Take ${item.name} off the list`}
                      onClick={() => remove.mutate(item.key)}
                      className="grid size-7 place-items-center rounded-full outline-none hover:bg-ink/10 focus-visible:ring-3 focus-visible:ring-ring/40"
                    >
                      <SketchIcon icon={Cancel01Icon} size={14} roughness={2} aria-hidden />
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-ink/30 px-4 py-6 text-center">
              <SketchIcon icon={FridgeIcon} size={32} roughness={ICON_ROUGHNESS} aria-hidden />
              <p className="text-sm font-semibold text-ink/70">Nothing yet. Add what you always keep at home.</p>
            </div>
          )}

          {suggestions.length ? (
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-bold text-ink/70">From your shopping list</h3>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    disabled={add.isPending}
                    onClick={() => add.mutate(item.name)}
                    className="flex items-center gap-1 rounded-full border-2 border-dashed border-ink/40 bg-paper/60 px-3 py-1 text-sm font-bold outline-none hover:border-ink hover:bg-paper focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-50"
                  >
                    <SketchIcon icon={PlusSignIcon} size={14} roughness={2} aria-hidden />
                    <span className="first-letter:uppercase">{item.name}</span>
                  </button>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
