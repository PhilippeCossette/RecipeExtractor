import { Router } from "express";
import { instagramController } from "../controllers/instagram.controller.js";
import { aiQuota } from "../middleware/aiQuota.middleware.js";
import { trackCost } from "../middleware/trackCost.middleware.js";

const router = Router();

router.get("/", aiQuota, trackCost, instagramController);
router.post("/", aiQuota, trackCost, instagramController);

export default router;
