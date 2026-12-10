import { Router } from "express";
import { extractController } from "../controllers/extract.controller.js";
import { aiQuota } from "../middleware/aiQuota.middleware.js";
import { trackCost } from "../middleware/trackCost.middleware.js";

const router = Router();

router.get("/", aiQuota, trackCost, extractController);
router.post("/", aiQuota, trackCost, extractController);

export default router;
