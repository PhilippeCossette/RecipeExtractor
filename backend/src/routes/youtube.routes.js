import { Router } from "express";
import { youtubeController } from "../controllers/youtube.controller.js";
import { aiQuota } from "../middleware/aiQuota.middleware.js";
import { trackCost } from "../middleware/trackCost.middleware.js";

const router = Router();

router.get("/", aiQuota, trackCost, youtubeController);
router.post("/", aiQuota, trackCost, youtubeController);

export default router;
