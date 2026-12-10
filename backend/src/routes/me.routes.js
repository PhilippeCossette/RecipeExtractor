import { Router } from "express";
import { meController } from "../controllers/me.controller.js";
import { getUpdatesController } from "../controllers/updates.controller.js";
import { requireAuth } from "../middleware/requireAuth.middleware.js";

const router = Router();

router.get("/", requireAuth, meController);
// How many recipes others added to your cart and lists since you last looked (the dots on the tabs)
router.get("/updates", requireAuth, getUpdatesController);

export default router;
