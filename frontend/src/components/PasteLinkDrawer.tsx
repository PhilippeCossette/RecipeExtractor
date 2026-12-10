import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { SketchIcon, type SketchGeometry } from "sketchicon";
import {
  Alert02Icon,
  Globe02Icon,
  InstagramIcon,
  Link04Icon,
  Tick02Icon,
  TiktokIcon,
  YoutubeIcon,
} from "@sketchicon/hugeicons";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";
import { useAppForm } from "@/hooks/useAppForm";
import {
  RecipeNotFoundError,
  useExtractRecipe,
} from "@/hooks/useExtractRecipe";
import type { RecipeSource } from "@/types/recipe";
import { detectSource, normalizeUrlInput } from "@/utils";
import {
  RecipeLinkSchema,
  type RecipeLinkValues,
} from "@/validators/recipeLink.validator";

/** How hand-drawn the icons look: 0 = clean, 1.5 = default, ~3 = very wobbly. */
const ICON_ROUGHNESS = 3;

/** The card's colour: same as "Paste a link" in the "+" menu, so it feels like that button opened up. */
const CARD_COLOR = "bg-doodle-lilac";

/** How each kind of link is shown once it's detected. */
const SOURCES: Record<
  RecipeSource,
  { label: string; icon: SketchGeometry; color: string }
> = {
  tiktok: { label: "TikTok", icon: TiktokIcon, color: "bg-doodle-sky" },
  instagram: {
    label: "Instagram",
    icon: InstagramIcon,
    color: "bg-doodle-pink",
  },
  youtube: { label: "YouTube", icon: YoutubeIcon, color: "bg-doodle-lemon" },
  website: {
    label: "Recipe website",
    icon: Globe02Icon,
    color: "bg-doodle-mint",
  },
};

/**
 * "Paste a link" card that slides up from the bottom (shadcn Drawer).
 * Shows the detected link type, then each extraction step, then opens the saved recipe.
 * Closing it (drag down or tap outside) cancels the request.
 * `startUrl`: start getting this link as soon as it opens (a search result), instead of asking for one.
 */
export function PasteLinkDrawer({
  open,
  onOpenChange,
  startUrl,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  startUrl?: string | null;
}) {
  const extract = useExtractRecipe();

  // Opened from a search result: go straight to getting it
  const { start } = extract;
  useEffect(() => {
    if (open && startUrl) start(startUrl);
  }, [open, startUrl, start]);
  const contentRef = useRef<HTMLDivElement>(null);
  const panel = extract.error
    ? "error"
    : extract.isPending || extract.isSuccess
      ? "progress"
      : "form";

  const close = () => {
    if (extract.isPending) extract.cancel();
    else extract.reset();
    onOpenChange(false);
  };

  // After success the recipe page opens (useExtractRecipe navigates); this closes the card behind it
  const { isSuccess, reset } = extract;
  useEffect(() => {
    if (!open || !isSuccess) return;
    reset();
    onOpenChange(false);
  }, [open, isSuccess, reset, onOpenChange]);

  return (
    <Drawer
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      // Focus the link box once the sheet has finished sliding up: focusing while it moves makes
      // the phone keyboard pop up mid-animation, which makes the sheet jump
      onAnimationEnd={(isOpen) => {
        if (isOpen)
          contentRef.current
            ?.querySelector<HTMLInputElement>("input")
            ?.focus({ preventScroll: true });
      }}
    >
      <DrawerContent className={`${CARD_COLOR} text-ink`}>
        {/* Scrolls when it's taller than the sheet (long error, many steps), starting from the top */}
        <div
          ref={contentRef}
          className="flex min-h-0 w-full flex-1 flex-col gap-4 overflow-y-auto overscroll-contain *:shrink-0 px-4 pt-3 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6"
        >
          {/* Header: same row as the list cards */}
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-ink bg-paper">
              <SketchIcon
                icon={Link04Icon}
                size={22}
                roughness={ICON_ROUGHNESS}
                aria-hidden
              />
            </span>
            <div className="min-w-0 flex-1">
              <DrawerTitle className="font-heading text-xl leading-tight font-semibold text-ink">
                {startUrl ? "Saving the recipe" : "Paste a link"}
              </DrawerTitle>
              <DrawerDescription className="truncate text-xs font-semibold text-ink/70">
                {startUrl
                  ? hostOf(startUrl)
                  : "TikTok, Instagram, YouTube or any recipe website"}
              </DrawerDescription>
            </div>
          </div>

          {/* The panels fade into each other; min-h keeps the sheet from jumping between them */}
          <div className="grid min-h-72">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={panel}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.15, ease: "easeOut" }}
              >
                {extract.error ? (
                  <ErrorPanel
                    error={extract.error}
                    onRetry={() => {
                      extract.reset();
                      if (startUrl) extract.start(startUrl);
                    }}
                  />
                ) : panel === "progress" ? (
                  <ProgressPanel
                    statuses={extract.statuses.map((s) => s.message)}
                    onCancel={extract.cancel}
                  />
                ) : (
                  <LinkForm onSubmit={(url) => extract.start(url)} />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

const defaultValues: RecipeLinkValues = { url: "" };

/** The link box, the "detected" chip, and the submit button, on a white card. */
function LinkForm({ onSubmit }: { onSubmit: (url: string) => void }) {
  const form = useAppForm({
    defaultValues,
    validators: { onSubmit: RecipeLinkSchema },
    onSubmit: ({ value }) =>
      onSubmit(normalizeUrlInput(value.url) ?? value.url.trim()),
  });

  /** Fill the box from the clipboard (does nothing if the browser refuses). */
  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) form.setFieldValue("url", text);
    } catch {
      // Not allowed: the user can still paste into the box themselves
    }
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-3 rounded-2xl border-2 border-ink bg-paper p-4 shadow-doodle"
      onSubmit={(event) => {
        event.preventDefault();
        form.handleSubmit();
      }}
    >
      <div className="flex items-start gap-2">
        <form.AppField name="url">
          {(field) => (
            <field.TextField
              label="Recipe, TikTok, Instagram or YouTube link"
              hideLabel
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="Paste a link here"
              className="flex flex-1 flex-col gap-1"
            />
          )}
        </form.AppField>
        <Button type="button" variant="outline" onClick={pasteFromClipboard}>
          Paste
        </Button>
      </div>

      {/* What the link is: pops in as soon as it's recognised, changes as you edit */}
      <form.Subscribe selector={(state) => detectSource(state.values.url)}>
        {(source) => (
          <div className="flex min-h-8 items-center" aria-live="polite">
            <AnimatePresence mode="popLayout" initial={false}>
              {source ? (
                <motion.span
                  key={source}
                  initial={{ opacity: 0, scale: 0.6, rotate: -8 }}
                  animate={{ opacity: 1, scale: 1, rotate: -2 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={{
                    type: "spring",
                    visualDuration: 0.3,
                    bounce: 0.45,
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-3 py-1 text-xs font-bold ${SOURCES[source].color}`}
                >
                  <SketchIcon
                    icon={SOURCES[source].icon}
                    size={16}
                    roughness={ICON_ROUGHNESS}
                    aria-hidden
                  />
                  {SOURCES[source].label} link
                </motion.span>
              ) : (
                <motion.span
                  key="none"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-xs font-semibold text-ink/70"
                >
                  We'll recognise the link as you paste it
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        )}
      </form.Subscribe>

      <form.AppForm>
        <form.SubmitButton
          label="Get recipe"
          pendingLabel="Getting recipe..."
          size="lg"
          block
        />
      </form.AppForm>
    </form>
  );
}

/** While the recipe is being fetched: the steps done so far, the current one, and Cancel. */
function ProgressPanel({
  statuses,
  onCancel,
}: {
  statuses: string[];
  onCancel: () => void;
}) {
  const current = statuses.at(-1);
  const done = statuses.slice(0, -1);

  return (
    <div className="flex flex-col gap-3 rounded-2xl border-2 border-ink bg-paper p-4 shadow-doodle">
      <p className="font-heading text-lg font-semibold">Getting the recipe</p>
      <ul className="flex flex-col gap-2 text-sm" aria-live="polite">
        {done.map((message, i) => (
          <motion.li
            key={`${message}-${i}`}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-2 text-ink/70"
          >
            <SketchIcon icon={Tick02Icon} size={16} aria-hidden />
            {message}
          </motion.li>
        ))}
        <li className="flex items-center gap-2 font-semibold">
          <Spinner />
          {current ?? "Starting..."}
        </li>
      </ul>
      <p className="text-xs font-semibold text-ink/70">
        Videos can take up to 30 seconds.
      </p>
      <Button variant="outline" onClick={onCancel}>
        Cancel
      </Button>
    </div>
  );
}

/** It didn't work: why, and a button to try another link. */
function ErrorPanel({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border-2 border-ink bg-paper p-4 shadow-doodle">
      <p className="flex items-center gap-2 font-heading text-lg font-semibold">
        <SketchIcon
          icon={Alert02Icon}
          size={20}
          roughness={ICON_ROUGHNESS}
          aria-hidden
        />
        Couldn't get the recipe
      </p>
      <p className="text-sm">{error.message}</p>
      {error instanceof RecipeNotFoundError && error.attempts.length > 1 ? (
        <ul className="list-disc pl-5 text-sm text-ink/70">
          {error.attempts.map((attempt) => (
            <li key={attempt.method}>{attempt.reason}</li>
          ))}
        </ul>
      ) : null}
      <Button onClick={onRetry}>Try another link</Button>
    </div>
  );
}
