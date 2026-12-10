import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { SketchIcon, type SketchGeometry } from "sketchicon";
import { Camera01Icon, Cancel01Icon, ImageUploadIcon, ScanImageIcon } from "@sketchicon/hugeicons";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";
import { scanRecipe } from "@/api/savedRecipes";
import type { RecipeResponse } from "@/types/recipe";
import { shrinkImage } from "@/utils/shrinkImage";

/** How hand-drawn the icons look: 0 = clean, 1.5 = default, ~3 = very wobbly. */
const ICON_ROUGHNESS = 3;
/** Same colour as "Scan a photo" in the "+" menu, so it feels like that button opened up. */
const CARD_COLOR = "bg-doodle-mint";
/** Most photos for one recipe (the API's limit too). */
const MAX_PHOTOS = 4;

/** Where the scanned recipe waits for the "Check the recipe" page (/recipes/scan) to pick it up. */
export const SCANNED_RECIPE_KEY = ["scanned-recipe"] as const;

type Photo = { id: string; blob: Blob; url: string };

/**
 * "Scan a photo" card that slides up from the bottom: take a photo (opens the camera on phones)
 * or upload some, for ONE recipe, in any order. "Read recipe" sends them to the AI, then the
 * recipe opens in the editor (/recipes/scan) to check before saving.
 * Closing it cancels the reading and forgets the photos.
 */
export function ScanPhotoDrawer({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Thumbnails are shown from memory: free them when they go away
  const photosRef = useRef(photos);
  photosRef.current = photos;
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const clear = () => {
    abortRef.current?.abort();
    photosRef.current.forEach((p) => URL.revokeObjectURL(p.url));
    setPhotos([]);
    setError(null);
    setReading(false);
  };
  const close = () => {
    clear();
    onOpenChange(false);
  };

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setError(null);
    setPreparing(true);
    const room = MAX_PHOTOS - photos.length;
    const added: Photo[] = [];
    try {
      for (const file of Array.from(files).slice(0, room)) {
        const blob = await shrinkImage(file);
        added.push({ id: crypto.randomUUID(), blob, url: URL.createObjectURL(blob) });
      }
      if (files.length > room) setError(`Up to ${MAX_PHOTOS} photos per recipe: the extra ones were left out.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't open that photo.");
    } finally {
      setPhotos((prev) => [...prev, ...added]);
      setPreparing(false);
    }
  };
  const remove = (photo: Photo) => {
    URL.revokeObjectURL(photo.url);
    setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
  };

  const read = async () => {
    const controller = new AbortController();
    abortRef.current = controller;
    setError(null);
    setReading(true);
    try {
      const recipe = await scanRecipe(
        photos.map((p) => p.blob),
        controller.signal,
      );
      queryClient.setQueryData<RecipeResponse>(SCANNED_RECIPE_KEY, recipe);
      await navigate({ to: "/recipes/scan" });
      close();
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(err instanceof Error ? err.message : "Couldn't read the recipe.");
      setReading(false);
    }
  };

  /** Stop reading but keep the photos, to try again or change them. */
  const cancelReading = () => {
    abortRef.current?.abort();
    setReading(false);
  };

  const panel = reading ? "reading" : photos.length ? "photos" : "choose";
  const busy = preparing || reading;

  return (
    <Drawer open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DrawerContent className={`${CARD_COLOR} text-ink`}>
        {/* capture: phones open the camera straight away (computers just pick a file) */}
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            void add(e.target.files);
            e.target.value = ""; // the same photo again still counts
          }}
        />
        <input
          ref={uploadRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            void add(e.target.files);
            e.target.value = "";
          }}
        />

        <div className="flex min-h-0 w-full flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 pt-3 pb-[max(2rem,env(safe-area-inset-bottom))] *:shrink-0 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-ink bg-paper">
              <SketchIcon icon={ScanImageIcon} size={22} roughness={ICON_ROUGHNESS} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <DrawerTitle className="font-heading text-xl leading-tight font-semibold text-ink">
                Scan a photo
              </DrawerTitle>
              <DrawerDescription className="text-xs font-semibold text-ink/70">
                One recipe at a time: a cookbook page, a recipe card, a screenshot
              </DrawerDescription>
            </div>
          </div>

          {/* The panels fade into each other; min-h keeps the sheet from jumping between them */}
          <div className="grid min-h-64">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={panel}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.15, ease: "easeOut" }}
                className="flex flex-col gap-3"
              >
                {panel === "choose" ? (
                  <div className="grid grid-cols-2 gap-3">
                    <BigChoice
                      icon={Camera01Icon}
                      label="Take a photo"
                      hint="Opens the camera"
                      onClick={() => cameraRef.current?.click()}
                      disabled={busy}
                    />
                    <BigChoice
                      icon={ImageUploadIcon}
                      label="Upload photos"
                      hint={`Up to ${MAX_PHOTOS}`}
                      onClick={() => uploadRef.current?.click()}
                      disabled={busy}
                    />
                  </div>
                ) : panel === "photos" ? (
                  <div className="flex flex-col gap-4 rounded-2xl border-2 border-ink bg-paper p-4 shadow-doodle">
                    <div className="flex flex-wrap gap-2">
                      {photos.map((photo, i) => (
                        <div
                          key={photo.id}
                          className="relative size-20 overflow-hidden rounded-xl border-2 border-ink bg-muted"
                        >
                          <img src={photo.url} alt={`Photo ${i + 1}`} className="size-full object-cover" />
                          <button
                            type="button"
                            aria-label={`Remove photo ${i + 1}`}
                            onClick={() => remove(photo)}
                            className="absolute top-1 right-1 grid size-6 place-items-center rounded-full border-2 border-ink bg-paper outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
                          >
                            <SketchIcon icon={Cancel01Icon} size={12} aria-hidden />
                          </button>
                        </div>
                      ))}
                    </div>
                    {photos.length < MAX_PHOTOS ? (
                      <div className="flex flex-col gap-2">
                        <span className="text-xs font-semibold text-ink/70">More of the same recipe?</span>
                        {/* Two equal columns: always side by side, even on the smallest phones */}
                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            variant="outline"
                            pill
                            className="min-w-0 px-3"
                            onClick={() => cameraRef.current?.click()}
                            disabled={busy}
                          >
                            <SketchIcon icon={Camera01Icon} size={16} aria-hidden className="shrink-0" />
                            <span className="truncate">Take another</span>
                          </Button>
                          <Button
                            variant="outline"
                            pill
                            className="min-w-0 px-3"
                            onClick={() => uploadRef.current?.click()}
                            disabled={busy}
                          >
                            <SketchIcon icon={ImageUploadIcon} size={16} aria-hidden className="shrink-0" />
                            <span className="truncate">Upload more</span>
                          </Button>
                        </div>
                      </div>
                    ) : null}
                    <Button size="lg" block onClick={read} disabled={busy}>
                      <SketchIcon icon={ScanImageIcon} size={20} aria-hidden />
                      {preparing ? "Getting the photo ready..." : "Read recipe"}
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3 rounded-2xl border-2 border-ink bg-paper p-4 shadow-doodle">
                    <p className="font-heading text-lg font-semibold">Reading the recipe</p>
                    <p className="flex items-center gap-2 text-sm font-semibold" aria-live="polite">
                      <Spinner />
                      Looking at {photos.length === 1 ? "your photo" : `your ${photos.length} photos`}...
                    </p>
                    <p className="text-xs font-semibold text-ink/70">This can take up to half a minute.</p>
                    <Button variant="outline" onClick={cancelReading}>
                      Cancel
                    </Button>
                  </div>
                )}

                {preparing && panel === "choose" ? (
                  <p className="flex items-center gap-2 text-sm font-semibold" aria-live="polite">
                    <Spinner /> Getting the photo ready...
                  </p>
                ) : null}
                {error ? (
                  <p role="alert" className="text-sm font-semibold text-destructive">
                    {error}
                  </p>
                ) : null}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

/** One of the two big buttons: Take a photo / Upload photos. */
function BigChoice({
  icon,
  label,
  hint,
  onClick,
  disabled,
}: {
  icon: SketchGeometry;
  label: string;
  hint: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-ink bg-paper px-3 py-6 text-center shadow-doodle transition-[translate,box-shadow] outline-none hover:-translate-y-0.5 hover:shadow-doodle-lg focus-visible:ring-3 focus-visible:ring-ring/40 active:translate-y-0 active:shadow-doodle-sm disabled:opacity-60"
    >
      <SketchIcon icon={icon} size={36} roughness={ICON_ROUGHNESS} aria-hidden />
      <span className="font-heading text-lg leading-tight font-semibold">{label}</span>
      <span className="text-xs font-semibold text-ink/70">{hint}</span>
    </button>
  );
}
