import { Router } from "express";
import {
  deleteRecipeController,
  getRecipeController,
  getRecipeImageController,
  listRecipesController,
  saveRecipeController,
} from "../controllers/recipes.controller.js";
import { requireAuth } from "../middleware/requireAuth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { ListRecipesQuerySchema, RecipeIdSchema, SaveRecipeSchema } from "../validators/recipe.validator.js";

// Every /recipes route needs a signed-in user (each user only sees their own recipes), except the photo:
// an <img> on another origin may not send the login cookie.
const router = Router();

router.get("/:id/image", validate({ params: RecipeIdSchema }), getRecipeImageController);
router.use(requireAuth);
router.get("/", validate({ query: ListRecipesQuerySchema }), listRecipesController);
router.post("/", validate({ body: SaveRecipeSchema }), saveRecipeController);
router.get("/:id", validate({ params: RecipeIdSchema }), getRecipeController);
router.delete("/:id", validate({ params: RecipeIdSchema }), deleteRecipeController);

export default router;
