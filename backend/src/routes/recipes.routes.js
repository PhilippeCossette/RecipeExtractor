import express, { Router } from "express";
import {
  createManualRecipeController,
  deleteRecipeController,
  deleteRecipesController,
  getRecipeController,
  getRecipeImageController,
  listRecipesController,
  removeRecipeImageController,
  saveRecipeController,
  scanRecipeController,
  updateRecipeController,
  webSearchRecipesController,
  uploadRecipeImageController,
} from "../controllers/recipes.controller.js";
import { aiQuota } from "../middleware/aiQuota.middleware.js";
import { requireAuth } from "../middleware/requireAuth.middleware.js";
import { trackCost } from "../middleware/trackCost.middleware.js";
import { uploadPhotos } from "../middleware/uploadPhotos.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  DeleteRecipesSchema,
  ListRecipesQuerySchema,
  ManualRecipeSchema,
  RecipeIdSchema,
  SaveRecipeSchema,
  UpdateRecipeSchema,
  WebSearchRecipesSchema,
} from "../validators/recipe.validator.js";

// Every /recipes route needs a signed-in user (each user only sees their own recipes), except the photo:
// an <img> on another origin may not send the login cookie.
const router = Router();

router.get("/:id/image", validate({ params: RecipeIdSchema }), getRecipeImageController);
router.use(requireAuth);
router.get("/", validate({ query: ListRecipesQuerySchema }), listRecipesController);
router.post("/", validate({ body: SaveRecipeSchema }), saveRecipeController);
router.post("/manual", validate({ body: ManualRecipeSchema }), createManualRecipeController);
// Signed in only (it costs an AI call). trackCost after the upload, like /video.
router.post("/scan", aiQuota, uploadPhotos, trackCost, scanRecipeController);
router.post("/web-search", validate({ body: WebSearchRecipesSchema }), aiQuota, trackCost, webSearchRecipesController);
router.get("/:id", validate({ params: RecipeIdSchema }), getRecipeController);
router.patch("/:id", validate({ params: RecipeIdSchema, body: UpdateRecipeSchema }), updateRecipeController);
router.post("/delete", validate({ body: DeleteRecipesSchema }), deleteRecipesController);
// A photo is sent as the raw file (any type: its bytes are checked), up to 5 MB
router.put(
  "/:id/image",
  express.raw({ type: () => true, limit: "5mb" }),
  validate({ params: RecipeIdSchema }),
  uploadRecipeImageController,
);
router.delete("/:id/image", validate({ params: RecipeIdSchema }), removeRecipeImageController);
router.delete("/:id", validate({ params: RecipeIdSchema }), deleteRecipeController);

export default router;
