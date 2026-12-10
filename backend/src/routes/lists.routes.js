import { Router } from "express";
import {
  addRecipeToListController,
  createInviteController,
  createListController,
  deleteListController,
  getListController,
  listListsController,
  removeMemberController,
  removeRecipeFromListController,
  revokeInviteController,
  setMemberRoleController,
  updateListController,
} from "../controllers/lists.controller.js";
import { markListSeenController } from "../controllers/updates.controller.js";
import { requireAuth } from "../middleware/requireAuth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  CreateListSchema,
  ListIdSchema,
  ListMemberParamsSchema,
  ListRecipeParamsSchema,
  MemberRoleSchema,
  UpdateListSchema,
} from "../validators/list.validator.js";

// Recipe lists ("Asian", "Quick"...). Signed-in users only; who can see/edit a list is decided in services/lists/listAccess.js.
const router = Router();

router.use(requireAuth);
router.get("/", listListsController);
router.post("/", validate({ body: CreateListSchema }), createListController);
router.get("/:id", validate({ params: ListIdSchema }), getListController);
// Opened the list: what others added stops being "new"
router.post("/:id/seen", validate({ params: ListIdSchema }), markListSeenController);
router.patch("/:id", validate({ params: ListIdSchema, body: UpdateListSchema }), updateListController);
router.delete("/:id", validate({ params: ListIdSchema }), deleteListController);
router.put("/:id/recipes/:recipeId", validate({ params: ListRecipeParamsSchema }), addRecipeToListController);
router.delete("/:id/recipes/:recipeId", validate({ params: ListRecipeParamsSchema }), removeRecipeFromListController);
// Sharing: the invite link (owner) and the people in the list
router.post("/:id/invite", validate({ params: ListIdSchema }), createInviteController);
router.delete("/:id/invite", validate({ params: ListIdSchema }), revokeInviteController);
router.patch("/:id/members/:userId", validate({ params: ListMemberParamsSchema, body: MemberRoleSchema }), setMemberRoleController);
router.delete("/:id/members/:userId", validate({ params: ListMemberParamsSchema }), removeMemberController);

export default router;
