import { Router } from "express";
import {
  addRecipeToCartController,
  clearCartController,
  getCartController,
  removeRecipeFromCartController,
  setItemCheckedController,
} from "../controllers/cart.controller.js";
import { requireAuth } from "../middleware/requireAuth.middleware.js";
import { trackCost } from "../middleware/trackCost.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { CartCheckSchema, CartRecipeParamsSchema } from "../validators/cart.validator.js";

// The household's shopping cart. Signed-in users only; everyone in a household shares one cart.
const router = Router();

router.use(requireAuth);
router.get("/", getCartController);
router.delete("/", clearCartController);
// Adding may ask the AI to group new ingredient names, so its cost is logged
router.put("/recipes/:recipeId", validate({ params: CartRecipeParamsSchema }), trackCost, addRecipeToCartController);
router.delete("/recipes/:recipeId", validate({ params: CartRecipeParamsSchema }), removeRecipeFromCartController);
router.put("/checks", validate({ body: CartCheckSchema }), setItemCheckedController);

export default router;
