import { Router } from "express";
import { tiktokController } from "../controllers/tiktok.controller.js";
import { aiQuota } from "../middleware/aiQuota.middleware.js";
import { trackCost } from "../middleware/trackCost.middleware.js";

const router = Router();

router.get("/", aiQuota, trackCost, tiktokController);
router.post("/", aiQuota, trackCost, tiktokController);

export default router;
