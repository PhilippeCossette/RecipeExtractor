import { useEffect, useRef, useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { SketchIcon } from "sketchicon";
import { Cancel01Icon, ImageAdd02Icon, ScanImageIcon } from "@sketchicon/hugeicons";
import { RecipeEditor } from "@/components/RecipeEditor";
import { TopBar } from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { scanRecipe, updateSavedRecipe } from "@/api/savedRecipes";
import { useCreateManualRecipe, useSaveRecipePhoto } from "@/hooks/useSavedRecipes";
import type { RecipeFields, RecipeResponse } from "@/types/recipe";
import { shrinkImage } from "@/utils/shrinkImage";

export const Route = createFileRoute("/_authed/recipes/scan")({
  component: ScanRecipePage,
});

/** Most photos for one recipe (the API's limit too). */
const MAX_PHOTOS = 4;

type Photo = { id: string; blob: Blob; url: string };

/** The scanned recipe as editor fields. */
function fieldsFromScan(recipe: RecipeResponse): RecipeFields {
  return {
    title: recipe.title ?? "",
    description: recipe.description ?? null,
    yield: recipe.yield ?? (recipe.servings ? String(recipe.servings) : null),
    timesMinutes: {
      prep: recipe.timesMinutes?.prep ?? null,
      cook: recipe.timesMinutes?.cook ?? null,
      total: recipe.timesMinutes?.total ?? null,
    },
    ingredients: recipe.ingredients ?? [],
    instructions: recipe.instructions ?? [],
  };
}

/**
 * "Scan a photo" (the "+" menu): photos of a recipe (cookbook pages, a handwritten card, a screenshot)
 * are read by the AI, then the recipe opens in the editor to check and fix before saving.
 */
function ScanRecipePage() {
  const router = useRouter();
  const navigate = Route.useNavigate();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [scanned, setScanned] = useState<RecipeFields | null>(null);
  const scan = useMutation({ mutationFn: (blobs: Blob[]) => scanRecipe(blobs) });
  const create = useCreateManualRecipe();
  const savePhoto = useSaveRecipePhoto();
  // Set once the recipe exists: if its photo then fails to upload, trying again doesn't make a copy
  const createdId = useRef<string | null>(null);

  // Thumbnails are shown from memory: free them when the page closes
  const photosRef = useRef(photos);
  photosRef.current = photos;
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const read = () =>
    scan.mutate(
      photos.map((p) => p.blob),
      { onSuccess: (recipe) => setScanned(fieldsFromScan(recipe)) },
    );

  return (
    <div className="flex flex-col gap-4">
      <TopBar title={scanned ? "Check the recipe" : "Scan a recipe"} backTo="/recipes" />
      <div className="page-narrow">
        {scanned ? (
          <div className="flex flex-col gap-4">
            <p className="rounded-2xl border-2 border-ink bg-doodle-mint px-4 py-3 text-sm font-semibold shadow-doodle-sm">
              Here's what we read. Fix anything that's off, add a photo of the dish if you like, then save.
            </p>
            <RecipeEditor
              initial={scanned}
              submitLabel="Save recipe"
              onSave={async (fields, photo) => {
                if (createdId.current) await updateSavedRecipe(createdId.current, fields);
                else createdId.current = (await create.mutateAsync(fields)).id;
                const recipeId = createdId.current;
                await savePhoto.mutateAsync({ id: recipeId, photo });
                await navigate({ to: "/recipes/$recipeId", params: { recipeId }, replace: true });
              }}
              onCancel={() => setScanned(null)}
            />
          </div>
        ) : (
          <PhotoPicker
            photos={photos}
            onChange={setPhotos}
            reading={scan.isPending}
            error={scan.isError ? scan.error.message : null}
            onRead={read}
            onCancel={() => router.history.back()}
          />
        )}
      </div>
    </div>
  );
}

/** Pick 1-4 photos of the recipe (in page order), then "Read recipe". */
function PhotoPicker({
  photos,
  onChange,
  reading,
  error,
  onRead,
  onCancel,
}: {
  photos: Photo[];
  onChange: (photos: Photo[]) => void;
  reading: boolean;
  error: string | null;
  onRead: () => void;
  onCancel: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preparing, setPreparing] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);
  const full = photos.length >= MAX_PHOTOS;

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setPickError(null);
    setPreparing(true);
    const room = MAX_PHOTOS - photos.length;
    const added: Photo[] = [];
    try {
      for (const file of Array.from(files).slice(0, room)) {
        const blob = await shrinkImage(file);
        added.push({ id: crypto.randomUUID(), blob, url: URL.createObjectURL(blob) });
      }
      if (files.length > room) setPickError(`Up to ${MAX_PHOTOS} photos: the extra ones were left out.`);
    } catch (err) {
      setPickError(err instanceof Error ? err.message : "Couldn't open that photo.");
    } finally {
      onChange([...photos, ...added]);
      setPreparing(false);
    }
  };
  const remove = (photo: Photo) => {
    URL.revokeObjectURL(photo.url);
    onChange(photos.filter((p) => p.id !== photo.id));
  };

  return (
    <div className="flex flex-col gap-5 text-ink">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl">Photos of the recipe</h2>
        <p className="text-sm font-semibold text-ink/60">
          A cookbook page, a handwritten card, a screenshot. Several pages? Add them in order (up to {MAX_PHOTOS}).
        </p>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void add(e.target.files);
          e.target.value = "";
        }}
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <AnimatePresence initial={false}>
          {photos.map((photo, i) => (
            <motion.div
              key={photo.id}
              layout
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="relative aspect-[3/4] overflow-hidden rounded-2xl border-2 border-ink bg-muted shadow-doodle-sm"
            >
              <img src={photo.url} alt={`Page ${i + 1}`} className="size-full object-cover" />
              <span className="absolute top-2 left-2 grid size-7 place-items-center rounded-full border-2 border-ink bg-paper text-xs font-bold">
                {i + 1}
              </span>
              <Button
                type="button"
                variant="paper"
                size="icon-sm"
                pill
                aria-label={`Remove page ${i + 1}`}
                onClick={() => remove(photo)}
                disabled={reading}
                className="absolute top-2 right-2"
              >
                <SketchIcon icon={Cancel01Icon} size={16} aria-hidden />
              </Button>
            </motion.div>
          ))}
        </AnimatePresence>

        {full ? null : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={reading || preparing}
            className="flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink/40 bg-muted p-3 text-center text-ink/70 transition-colors outline-none hover:border-ink hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-60"
          >
            <SketchIcon icon={ImageAdd02Icon} size={30} roughness={3} aria-hidden />
            <span className="text-sm font-bold">
              {preparing ? "Getting it ready..." : photos.length ? "Add a page" : "Take or pick a photo"}
            </span>
          </button>
        )}
      </div>

      {pickError ? <p className="text-sm font-semibold text-ink/70">{pickError}</p> : null}
      {error ? (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="lg" onClick={onCancel} disabled={reading}>
          Cancel
        </Button>
        <Button type="button" size="lg" onClick={onRead} disabled={photos.length === 0 || reading || preparing}>
          <SketchIcon icon={ScanImageIcon} size={20} aria-hidden />
          {reading ? "Reading the recipe..." : "Read recipe"}
        </Button>
      </div>
      {reading ? (
        <p className="text-center text-xs font-semibold text-ink/60" aria-live="polite">
          This can take up to half a minute.
        </p>
      ) : null}
    </div>
  );
}
