import { Router } from "express";
import { acceptInviteController, getInviteController } from "../controllers/lists.controller.js";
import { requireAuth } from "../middleware/requireAuth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { InviteTokenSchema } from "../validators/list.validator.js";

// Opening a list's invite link. Signed-in users only (the app sends people to sign in first).
const router = Router();

router.use(requireAuth);
router.get("/:token", validate({ params: InviteTokenSchema }), getInviteController);
router.post("/:token/accept", validate({ params: InviteTokenSchema }), acceptInviteController);

export default router;
