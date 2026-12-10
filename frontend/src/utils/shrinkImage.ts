/** Longest side of an uploaded recipe photo. Big enough for any screen, small enough to upload fast. */
const MAX_SIDE = 1600;
/** The API's limit. */
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * A photo picked from the phone or computer, ready to upload: resized to at most 1600px and saved as
 * JPEG (phone photos are often 3-10 MB). GIFs small enough are kept as they are, so they still move.
 * Throws with a message to show when the browser can't open the file (e.g. HEIC outside Safari).
 */
export async function shrinkImage(file: File): Promise<Blob> {
  if (file.type === "image/gif" && file.size <= MAX_BYTES) return file;

  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => {
      throw new Error("Couldn't open that photo. Try a JPEG or PNG.");
    });
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Couldn't open that photo.");
    // White behind see-through PNGs (JPEG has no transparency, it would turn black)
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob) throw new Error("Couldn't open that photo.");
    if (blob.size > MAX_BYTES) throw new Error("That photo is too big.");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
