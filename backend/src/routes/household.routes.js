import { Router } from "express";
import {
  acceptHouseholdInviteController,
  createHouseholdInviteController,
  getHouseholdInviteController,
  removeHouseholdMemberController,
  renameHouseholdController,
  revokeHouseholdInviteController,
} from "../controllers/cart.controller.js";
import { requireAuth } from "../middleware/requireAuth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  HouseholdInviteTokenSchema,
  HouseholdMemberParamsSchema,
  RenameHouseholdSchema,
} from "../validators/cart.validator.js";

// The household (people who share a cart) and its invite link. Signed-in users only.
export const householdRouter = Router();
householdRouter.use(requireAuth);
householdRouter.patch("/", validate({ body: RenameHouseholdSchema }), renameHouseholdController);
householdRouter.post("/invite", createHouseholdInviteController);
householdRouter.delete("/invite", revokeHouseholdInviteController);
householdRouter.delete("/members/:userId", validate({ params: HouseholdMemberParamsSchema }), removeHouseholdMemberController);

// Opening a household's invite link
export const householdInvitesRouter = Router();
householdInvitesRouter.use(requireAuth);
householdInvitesRouter.get("/:token", validate({ params: HouseholdInviteTokenSchema }), getHouseholdInviteController);
householdInvitesRouter.post("/:token/accept", validate({ params: HouseholdInviteTokenSchema }), acceptHouseholdInviteController);
