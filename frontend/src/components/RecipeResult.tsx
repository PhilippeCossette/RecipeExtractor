import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { SketchIcon, type SketchGeometry } from "sketchicon";
import {
  Alert02Icon,
  ArrowUpRight01Icon,
  CheckListIcon,
  Clock01Icon,
  CookingPotIcon,
  FireIcon,
  IdeaIcon,
  KitchenUtensilsIcon,
  PlusSignIcon,
  Tick02Icon,
  UserGroupIcon,
} from "@sketchicon/hugeicons";
import { cn } from "cn";
import { NoRecipeImage } from "@/components/NoRecipeImage";
import { RecipeImage } from "@/components/RecipeImage";
import { Tooltip } from "@/components/ui/tooltip";
import type { RecipeResponse } from "@/types/recipe";
import { describeMethod, formatMinutes, groupBySection } from "@/utils";

/** How hand-drawn the icons look: 0 = clean, 1.5 = default, ~3 = very wobbly. */
const ICON_ROUGHNESS = 3;

type Tab = "ingredients" | "steps";

/**
 * A recipe from the API (or a saved one), laid out like a cooking app:
 * big photo, title, stat stickers, then ingredients and steps you can tick off while you cook.
 * On phones ingredients and steps are two tabs; on wide screens they sit side by side.
 * `overlay`: shown on the photo's top-left corner (e.g. a back button).
 * `actions`: shown under the title (e.g. "Save to list" and "Add to cart").
 * `below`: after the steps and tips (e.g. the lists it's in), so it can change without moving the page.
 * `onFill`: the user can edit this recipe. Missing ingredients / steps then say "Add your own...",
 * and missing stats get a hint, each opening the editor at that part.
 */
export function RecipeResult({
  recipe,
  actions,
  overlay,
  below,
  onFill,
}: {
  recipe: RecipeResponse;
  actions?: ReactNode;
  overlay?: ReactNode;
  below?: ReactNode;
  onFill?: (part: FillPart) => void;
}) {
  const [tab, setTab] = useState<Tab>("ingredients");

  if (!recipe.found) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border-2 border-ink bg-paper p-5 shadow-doodle">
        {overlay}
        <p className="font-heading text-lg font-semibold">No recipe found</p>
        <p className="text-sm">{recipe.reason}</p>
        {recipe.attempts?.length ? (
          <ul className="list-disc pl-5 text-sm text-ink/70">
            {recipe.attempts.map((a) => (
              <li key={a.method}>
                {a.method}: {a.reason}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    );
  }

  const ingredients = recipe.ingredients ?? [];
  const steps = recipe.instructions ?? [];
  const serves = recipe.yield ?? (recipe.servings ? String(recipe.servings) : null);
  // No total stated: prep + cook when we know them, rather than "?"
  const times = recipe.timesMinutes;
  const total = times?.total ?? (times?.prep || times?.cook ? (times.prep ?? 0) + (times.cook ?? 0) : null);
  // Always all four, so every recipe looks the same: "?" for what the recipe doesn't say
  const stats = [
    { label: "Prep", value: formatMinutes(recipe.timesMinutes?.prep), icon: KitchenUtensilsIcon, color: "bg-doodle-pink" },
    { label: "Cook", value: formatMinutes(recipe.timesMinutes?.cook), icon: FireIcon, color: "bg-doodle-lemon" },
    { label: "Total", value: formatMinutes(total), icon: Clock01Icon, color: "bg-doodle-sky" },
    { label: "Serves", value: serves, icon: UserGroupIcon, color: "bg-doodle-mint" },
  ] satisfies StatProps[];
  const missingStats = stats.some((s) => !s.value);

  return (
    <article className="@container flex min-w-0 flex-col gap-6 break-words text-ink">
      {/* Narrow: photo, then title. Wide (the recipe page on a computer): photo beside the title, actions and stats */}
      <div className="flex flex-col gap-6 @4xl:grid @4xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] @4xl:items-center @4xl:gap-8">
      <Hero recipe={recipe} overlay={overlay} />

      <div className="flex min-w-0 flex-col gap-6">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl sm:text-4xl">{recipe.title ?? "Untitled recipe"}</h1>
        {recipe.author || recipe.siteName ? (
          <p className="text-sm font-semibold text-ink/70">
            {recipe.author ? `By ${recipe.author}` : null}
            {recipe.author && recipe.siteName ? " · " : null}
            {recipe.siteName}
          </p>
        ) : null}
        {recipe.description ? <p className="text-ink/80">{recipe.description}</p> : null}
        {actions ? <div className="mt-1">{actions}</div> : null}
      </header>

      <div className="relative">
        <ul className="grid grid-cols-2 gap-2.5 @xl:grid-cols-4 @4xl:grid-cols-2">
          {stats.map((stat, i) => (
            <Stat key={stat.label} {...stat} index={i} />
          ))}
        </ul>
        {missingStats && onFill ? <MissingHint onFill={() => onFill("details")} /> : null}
      </div>
      </div>
      </div>

      {/* Phones: tabs. Wide screens: both columns, no tabs. */}
      <Tabs
        tab={tab}
        onChange={setTab}
        counts={{ ingredients: ingredients.length, steps: steps.length }}
      />

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
        {/* animate-in replays whenever the panel goes from hidden to shown, so switching tabs slides it in */}
        <section
          id="panel-ingredients"
          aria-label="Ingredients"
          className={cn(
            "flex-col gap-3 animate-in fade-in-0 slide-in-from-bottom-2 duration-200 lg:sticky lg:top-6 lg:flex",
            tab === "ingredients" ? "flex" : "hidden",
          )}
        >
          <Ingredients items={ingredients} onFill={onFill && (() => onFill("ingredients"))} />
        </section>
        <section
          id="panel-steps"
          aria-label="Steps"
          className={cn(
            "flex-col gap-3 animate-in fade-in-0 slide-in-from-bottom-2 duration-200 lg:flex",
            tab === "steps" ? "flex" : "hidden",
          )}
        >
          <Steps steps={steps} onFill={onFill && (() => onFill("steps"))} />
        </section>
      </div>

      {recipe.tips?.length ? (
        <section className="relative flex flex-col gap-2 rounded-2xl border-2 border-ink bg-doodle-lemon p-5 shadow-doodle">
          <h2 className="flex items-center gap-2 text-xl">
            <SketchIcon icon={IdeaIcon} size={24} roughness={ICON_ROUGHNESS} aria-hidden />
            Tips
          </h2>
          <ul className="flex flex-col gap-1.5">
            {recipe.tips.map((tip, i) => (
              <li key={i} className="flex gap-2">
                <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-ink" />
                {tip}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {below}

      <footer className="flex flex-wrap items-center gap-3 border-t-2 border-dashed border-ink/25 pt-4 text-xs font-semibold text-ink/70">
        <span className="flex-1">{describeMethod(recipe.extractionMethod, recipe.transcriptSource)}</span>
        {recipe.sourceUrl ? (
          <a
            href={recipe.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-paper px-3 py-1 text-ink shadow-doodle-sm transition-transform hover:-translate-y-0.5"
          >
            Original recipe
            <SketchIcon icon={ArrowUpRight01Icon} size={14} aria-hidden />
          </a>
        ) : null}
      </footer>
    </article>
  );
}

/** The photo as a big sticker, or the table illustration when there's none. The site name sits on it as a tag. */
function Hero({ recipe, overlay }: { recipe: RecipeResponse; overlay?: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-3xl border-2 border-ink shadow-doodle">
      <RecipeImage
        src={recipe.image}
        alt={recipe.title ?? ""}
        loading="eager"
        className="aspect-4/3 w-full object-cover animate-in fade-in-0 zoom-in-105 duration-500 @xl:aspect-video @4xl:aspect-4/3"
        fallback={<NoRecipeImage className="aspect-4/3 bg-doodle-lemon @xl:aspect-video @4xl:aspect-4/3" />}
      />
      {overlay ? <div className="absolute top-3 left-3">{overlay}</div> : null}
      {recipe.siteName ? (
        <span className="absolute right-3 bottom-3 max-w-[60%] rotate-2 truncate rounded-full border-2 border-ink bg-paper px-3 py-1 text-xs font-bold shadow-doodle-sm">
          {recipe.siteName}
        </span>
      ) : null}
    </div>
  );
}

/** The part of a recipe "Add your own..." opens the editor at. */
export type FillPart = "details" | "ingredients" | "steps";

/**
 * The warning sticker on the stats' corner when some are "?": its tooltip says the user can fill
 * them in, and the small link under it opens the editor at those details.
 */
function MissingHint({ onFill }: { onFill: () => void }) {
  return (
    <div className="absolute -top-3 -right-2 z-10 flex items-center gap-1">
      <button
        type="button"
        onClick={onFill}
        className="rounded-full border-2 border-ink bg-paper px-2 py-0.5 text-[11px] font-bold shadow-doodle-sm transition-transform outline-none hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/40"
      >
        Fill in
      </button>
      <Tooltip content="Done the recipe? You could fill it in." side="left">
        <button
          type="button"
          aria-label="Some details are missing"
          className="grid size-8 place-items-center rounded-full border-2 border-ink bg-doodle-sun shadow-doodle-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
        >
          <SketchIcon icon={Alert02Icon} size={16} roughness={2} aria-hidden />
        </button>
      </Tooltip>
    </div>
  );
}

/** "Add your own ingredients / steps": a dashed card where they would be, for a recipe the user can edit. */
function AddYourOwn({ label, hint, onClick }: { label: string; hint: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-ink/40 bg-paper/50 p-4 text-left text-ink transition-colors outline-none hover:border-ink hover:bg-paper focus-visible:ring-3 focus-visible:ring-ring/40"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-ink bg-paper">
        <SketchIcon icon={PlusSignIcon} size={20} roughness={2} aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block font-heading text-lg leading-tight font-semibold">{label}</span>
        <span className="block text-xs font-semibold text-ink/70">{hint}</span>
      </span>
    </button>
  );
}

type StatProps = { label: string; value: string | null; icon: SketchGeometry; color: string };

/** One pastel stat sticker ("Cook · 25 min"), "?" when the recipe doesn't say. They pop in one after the other, slightly tilted. */
function Stat({ label, value, icon, color, index }: StatProps & { index: number }) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 10, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1, rotate: index % 2 === 0 ? -1 : 1 }}
      whileHover={{ rotate: 0, y: -2 }}
      transition={{ type: "spring", visualDuration: 0.3, bounce: 0.4, delay: 0.1 + index * 0.05 }}
      className={cn("flex items-center gap-2.5 rounded-2xl border-2 border-ink p-3 shadow-doodle", color)}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-ink bg-paper">
        <SketchIcon icon={icon} size={20} roughness={ICON_ROUGHNESS} aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-[11px] font-bold tracking-wide text-ink/70 uppercase">{label}</span>
        <span className={cn("block truncate font-heading text-base leading-tight font-semibold", !value && "text-ink/45")}>
          {value ?? "?"}
        </span>
      </span>
    </motion.li>
  );
}

/** Ingredients / Steps switch for phones: a white pill slides under the chosen tab. */
function Tabs({
  tab,
  onChange,
  counts,
}: {
  tab: Tab;
  onChange: (tab: Tab) => void;
  counts: Record<Tab, number>;
}) {
  const tabs: { value: Tab; label: string }[] = [
    { value: "ingredients", label: "Ingredients" },
    { value: "steps", label: "Steps" },
  ];
  return (
    <div
      role="tablist"
      aria-label="Recipe sections"
      className="sticky top-3 z-20 grid grid-cols-2 gap-1 rounded-full border-2 border-ink bg-muted p-1 shadow-doodle lg:hidden"
    >
      {tabs.map(({ value, label }) => {
        const active = tab === value;
        return (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={`panel-${value}`}
            onClick={() => onChange(value)}
            className="relative h-11 rounded-full text-sm font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            {active ? (
              <motion.span
                layoutId="recipe-tab-pill"
                transition={{ type: "spring", visualDuration: 0.3, bounce: 0.25 }}
                className="absolute inset-0 rounded-full border-2 border-ink bg-paper shadow-doodle-sm"
              />
            ) : null}
            <span className={cn("relative transition-colors", active ? "text-ink" : "text-ink/70")}>
              {label} <span className="text-ink/65">{counts[value]}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Section title with a "3 / 10" counter and a reset link once something is ticked. */
function PanelHeader({
  title,
  icon,
  done,
  total,
  onReset,
}: {
  title: string;
  icon: SketchGeometry;
  done: number;
  total: number;
  onReset: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <h2 className="flex flex-1 items-center gap-2 text-2xl">
        <SketchIcon icon={icon} size={24} roughness={ICON_ROUGHNESS} aria-hidden />
        {title}
      </h2>
      {done > 0 ? (
        <button
          type="button"
          onClick={onReset}
          className="text-xs font-bold text-ink/70 underline-offset-2 hover:text-ink hover:underline"
        >
          Reset
        </button>
      ) : null}
      <span className="rounded-full border-2 border-ink bg-paper px-2.5 py-0.5 text-xs font-bold tabular-nums">
        {done} / {total}
      </span>
    </div>
  );
}

/** Ticked items (by index), for crossing things off while cooking. */
function useTicked() {
  const [ticked, setTicked] = useState<Set<number>>(() => new Set());
  const toggle = (i: number) => {
    navigator.vibrate?.(8);
    setTicked((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };
  return { ticked, toggle, reset: () => setTicked(new Set()) };
}

/** Ingredients as a checklist on a white card: tap one to cross it off. */
function Ingredients({ items, onFill }: { items: string[]; onFill?: () => void }) {
  const { ticked, toggle, reset } = useTicked();
  return (
    <>
      <PanelHeader title="Ingredients" icon={CheckListIcon} done={ticked.size} total={items.length} onReset={reset} />
      {items.length ? (
        <ul className="overflow-hidden rounded-2xl border-2 border-ink bg-paper shadow-doodle">
          {items.map((ingredient, i) => {
            const done = ticked.has(i);
            return (
              <li key={i} className="border-b-2 border-dashed border-ink/15 last:border-b-0">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={done}
                  onClick={() => toggle(i)}
                  className="flex w-full items-start gap-3 px-4 py-3 text-left outline-none transition-colors hover:bg-muted focus-visible:bg-muted"
                >
                  <TickBox checked={done} />
                  <span className={cn("transition-[color,opacity] duration-200", done && "text-ink/40 line-through decoration-2")}>
                    {ingredient}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : onFill ? (
        <AddYourOwn label="Add your own ingredients" hint="Know what goes in? Write it down." onClick={onFill} />
      ) : (
        <p className="text-sm font-semibold text-ink/70">No ingredients found.</p>
      )}
    </>
  );
}

/** Steps as numbered cards, grouped by section: tap one to mark it done. */
function Steps({ steps, onFill }: { steps: NonNullable<RecipeResponse["instructions"]>; onFill?: () => void }) {
  const { ticked, toggle, reset } = useTicked();
  return (
    <>
      <PanelHeader title="Steps" icon={CookingPotIcon} done={ticked.size} total={steps.length} onReset={reset} />
      {steps.length === 0 ? (
        onFill ? (
          <AddYourOwn label="Add your own steps" hint="Made it before? Write down how." onClick={onFill} />
        ) : (
          <p className="text-sm font-semibold text-ink/70">No steps found.</p>
        )
      ) : null}
      {groupBySection(steps).map((group) => (
        <div key={group.startIndex} className="flex flex-col gap-2.5">
          {group.section ? (
            <h3 className="mt-2 w-fit -rotate-1 rounded-lg border-2 border-ink bg-doodle-lilac px-3 py-0.5 text-base shadow-doodle-sm">
              {group.section}
            </h3>
          ) : null}
          <ol className="flex flex-col gap-2.5">
            {group.items.map((step, i) => {
              const n = group.startIndex + i;
              const done = ticked.has(n);
              return (
                <li key={n}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={done}
                    aria-label={`Step ${n + 1}`}
                    onClick={() => toggle(n)}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-2xl border-2 border-ink p-4 text-left shadow-doodle outline-none transition-[background-color,translate,box-shadow] duration-200",
                      "focus-visible:ring-3 focus-visible:ring-ring/40 active:translate-y-0.5 active:shadow-doodle-sm",
                      done ? "bg-muted" : "bg-paper",
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-full border-2 border-ink font-heading text-base font-bold transition-colors",
                        done ? "bg-doodle-mint" : "bg-doodle-sky",
                      )}
                    >
                      {done ? (
                        <motion.span
                          initial={{ scale: 0, rotate: -45 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{ type: "spring", visualDuration: 0.25, bounce: 0.55 }}
                        >
                          <SketchIcon icon={Tick02Icon} size={18} roughness={2} />
                        </motion.span>
                      ) : (
                        n + 1
                      )}
                    </span>
                    <span className={cn("pt-1 transition-opacity duration-200", done && "opacity-50")}>
                      {step.text}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </>
  );
}

/** Square ink checkbox with a tick that pops in. */
function TickBox({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "mt-0.5 grid size-6 shrink-0 place-items-center rounded-md border-2 border-ink transition-colors duration-150",
        checked ? "bg-doodle-mint" : "bg-paper",
      )}
    >
      {checked ? (
        <motion.span
          initial={{ scale: 0, rotate: -45 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", visualDuration: 0.25, bounce: 0.55 }}
        >
          <SketchIcon icon={Tick02Icon} size={14} roughness={2} />
        </motion.span>
      ) : null}
    </span>
  );
}
