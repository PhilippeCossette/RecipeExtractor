import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { API_BASE_URL } from "@/utils/apiBaseUrl";

/**
 * A recipe photo's address the browser can load. Saved recipes point at our own copy as a path
 * ("/recipes/<id>/image", served by the API), so the API address goes in front; outside links stay as they are.
 */
export function resolveImageUrl(src: string | null | undefined) {
  if (!src) return null;
  return src.startsWith("/") ? `${API_BASE_URL}${src}` : src;
}

/**
 * <img> for recipe photos: loads our stored copy, and shows `fallback` (e.g. a pastel placeholder)
 * when there's no photo or it doesn't load, instead of the browser's broken-image icon.
 * `src` can be a list (e.g. a list's newest cover photos): each one is tried in order until one loads.
 *
 * No flicker when `src` changes: the photo on screen stays until the new one has loaded in the
 * background, then they swap. If the new one fails, the next is tried and the screen doesn't change.
 */
export function RecipeImage({
  src,
  fallback = null,
  ...props
}: Omit<ComponentProps<"img">, "src"> & {
  src: string | null | undefined | readonly (string | null | undefined)[];
  fallback?: ReactNode;
}) {
  const urls = (Array.isArray(src) ? src : [src])
    .map(resolveImageUrl)
    .filter((url): url is string => url !== null);
  /** Addresses that didn't load. */
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  /** The photo that loaded last: kept on screen while a new one loads. */
  const [shown, setShown] = useState<string | null>(null);
  const markFailed = (url: string) => setFailed((prev) => new Set(prev).add(url));

  /** The photo we want: the first one that hasn't failed. */
  const wanted = urls.find((url) => !failed.has(url)) ?? null;
  /** Swapping from one loaded photo to another: load the new one off screen first. */
  const swapping = shown !== null && wanted !== null && wanted !== shown;

  useEffect(() => {
    if (!swapping || !wanted) return;
    let cancelled = false;
    const preload = new Image();
    preload.referrerPolicy = "no-referrer";
    preload.onload = () => !cancelled && setShown(wanted);
    preload.onerror = () => !cancelled && markFailed(wanted);
    preload.src = wanted;
    return () => {
      cancelled = true;
    };
  }, [swapping, wanted]);

  if (!wanted) return <>{fallback}</>;
  const current = swapping ? shown : wanted;
  return (
    <img
      src={current}
      // Some sites refuse photos requested from other websites; sending no referrer gets past most of them
      referrerPolicy="no-referrer"
      loading="lazy"
      decoding="async"
      onLoad={() => setShown(current)}
      onError={() => markFailed(current)}
      {...props}
    />
  );
}
