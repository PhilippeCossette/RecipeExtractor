import { Router } from "express";
import {
  addFridgeItemController,
  addRecipeToCartController,
  clearCartController,
  getCartController,
  removeFridgeItemController,
  removeRecipeFromCartController,
  setItemCheckedController,
} from "../controllers/cart.controller.js";
import { markCartSeenController } from "../controllers/updates.controller.js";
import { requireAuth } from "../middleware/requireAuth.middleware.js";
import { trackCost } from "../middleware/trackCost.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  CartCheckSchema,
  CartRecipeParamsSchema,
  FridgeItemParamsSchema,
  FridgeItemSchema,
} from "../validators/cart.validator.js";

// The household's shopping cart. Signed-in users only; everyone in a household shares one cart.
const router = Router();

router.use(requireAuth);
router.get("/", getCartController);
router.delete("/", clearCartController);
// Adding may ask the AI to group new ingredient names, so its cost is logged
router.put("/recipes/:recipeId", validate({ params: CartRecipeParamsSchema }), trackCost, addRecipeToCartController);
router.delete("/recipes/:recipeId", validate({ params: CartRecipeParamsSchema }), removeRecipeFromCartController);
router.put("/checks", validate({ body: CartCheckSchema }), setItemCheckedController);
// Opened the cart: what others added stops being "new"
router.post("/seen", markCartSeenController);
// "Always in the fridge": adding a new name may ask the AI to group it too
router.post("/fridge", validate({ body: FridgeItemSchema }), trackCost, addFridgeItemController);
router.delete("/fridge/:key", validate({ params: FridgeItemParamsSchema }), removeFridgeItemController);

export default router;
