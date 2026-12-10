import multer from "multer";

/** Most pages one recipe can have (a cookbook spread, a card front and back...). */
export const MAX_RECIPE_PHOTOS = 4;
/** Per photo. The app shrinks photos before sending, so they're usually well under this. */
export const MAX_RECIPE_PHOTO_BYTES = 5 * 1024 * 1024;

/**
 * Accepts 1 to 4 photos of a recipe in the multipart field "photos", kept in memory.
 * Their bytes are checked again later (sniffImageType): the type a browser sends isn't trusted.
 */
export const uploadPhotos = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_RECIPE_PHOTO_BYTES, files: MAX_RECIPE_PHOTOS },
  fileFilter(req, file, accept) {
    if (file.mimetype.startsWith("image/")) return accept(null, true);
    accept(Object.assign(new Error("Only photos can be scanned."), { status: 415 }));
  },
}).array("photos", MAX_RECIPE_PHOTOS);
