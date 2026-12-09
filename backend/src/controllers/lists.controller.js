import {
  acceptInvite,
  addRecipeToList,
  createList,
  deleteList,
  getList,
  getInvite,
  getMyLists,
  getOrCreateInvite,
  removeMember,
  removeRecipeFromList,
  revokeInvite,
  setMemberRole,
  updateList,
} from "../services/lists/index.js";

// requireAuth sets req.user; validate() puts the checked input in req.valid.
// A list the user can't see answers 404, the same as one that doesn't exist.
const notFound = (res) => res.status(404).json({ error: "List not found" });

/** GET /lists */
export async function listListsController(req, res) {
  res.json({ lists: await getMyLists(req.user.id) });
}

/** POST /lists { name, description? } */
export async function createListController(req, res) {
  res.status(201).json({ list: await createList(req.user.id, req.valid.body) });
}

/** GET /lists/:id */
export async function getListController(req, res) {
  const list = await getList(req.user.id, req.valid.params.id);
  if (!list) return notFound(res);
  res.json({ list });
}

/** PATCH /lists/:id { name?, description? } */
export async function updateListController(req, res) {
  const list = await updateList(req.user.id, req.valid.params.id, req.valid.body);
  if (!list) return notFound(res);
  res.json({ list });
}

/** DELETE /lists/:id (the recipes stay saved) */
export async function deleteListController(req, res) {
  if (!(await deleteList(req.user.id, req.valid.params.id))) return notFound(res);
  res.status(204).end();
}

/** PUT /lists/:id/recipes/:recipeId (adding twice is fine) */
export async function addRecipeToListController(req, res) {
  const { id, recipeId } = req.valid.params;
  const result = await addRecipeToList(req.user.id, id, recipeId);
  if (!result) return notFound(res);
  res.status(result.added ? 201 : 200).json(result);
}

/** DELETE /lists/:id/recipes/:recipeId */
export async function removeRecipeFromListController(req, res) {
  const { id, recipeId } = req.valid.params;
  const result = await removeRecipeFromList(req.user.id, id, recipeId);
  if (!result) return notFound(res);
  res.status(204).end();
}

/** POST /lists/:id/invite (owner): the invite link token, made on first use: { token } */
export async function createInviteController(req, res) {
  const invite = await getOrCreateInvite(req.user.id, req.valid.params.id);
  if (!invite) return notFound(res);
  res.json(invite);
}

/** DELETE /lists/:id/invite (owner): the link stops working; people who joined stay */
export async function revokeInviteController(req, res) {
  if (!(await revokeInvite(req.user.id, req.valid.params.id))) return notFound(res);
  res.status(204).end();
}

/** PATCH /lists/:id/members/:userId { role } (owner) */
export async function setMemberRoleController(req, res) {
  const { id, userId } = req.valid.params;
  const member = await setMemberRole(req.user.id, id, userId, req.valid.body.role);
  if (!member) return res.status(404).json({ error: "Member not found" });
  res.json({ member });
}

/** DELETE /lists/:id/members/:userId: the owner removes someone, or a member leaves (their own id) */
export async function removeMemberController(req, res) {
  const { id, userId } = req.valid.params;
  if (!(await removeMember(req.user.id, id, userId))) return res.status(404).json({ error: "Member not found" });
  res.status(204).end();
}

/** GET /invites/:token: what the invite page shows before joining */
export async function getInviteController(req, res) {
  const invite = await getInvite(req.user.id, req.valid.params.token);
  if (!invite) return res.status(404).json({ error: "This invite link doesn't work anymore. Ask for a new one." });
  res.json({ invite });
}

/** POST /invites/:token/accept: join the list (as a viewer): { listId, joined } */
export async function acceptInviteController(req, res) {
  const result = await acceptInvite(req.user.id, req.valid.params.token);
  if (!result) return res.status(404).json({ error: "This invite link doesn't work anymore. Ask for a new one." });
  res.status(result.joined ? 201 : 200).json(result);
}
