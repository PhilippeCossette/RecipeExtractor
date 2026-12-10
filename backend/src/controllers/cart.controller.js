import {
  acceptHouseholdInvite,
  addFridgeItem,
  addRecipeToCart,
  clearCart,
  getCart,
  getHousehold,
  getHouseholdInvite,
  getOrCreateHouseholdInvite,
  removeFridgeItem,
  removeHouseholdMember,
  removeRecipeFromCart,
  renameHousehold,
  revokeHouseholdInvite,
  setItemChecked,
} from "../services/cart/index.js";

// requireAuth sets req.user; validate() puts the checked input in req.valid.

/** GET /cart: household, recipes in the cart and the shopping list */
export async function getCartController(req, res) {
  res.json({ cart: await getCart(req.user.id) });
}

/** PUT /cart/recipes/:recipeId */
export async function addRecipeToCartController(req, res) {
  const added = await addRecipeToCart(req.user.id, req.valid.params.recipeId);
  if (!added) return res.status(404).json({ error: "Recipe not found" });
  res.status(204).end();
}

/** DELETE /cart/recipes/:recipeId */
export async function removeRecipeFromCartController(req, res) {
  await removeRecipeFromCart(req.user.id, req.valid.params.recipeId);
  res.status(204).end();
}

/** PUT /cart/checks { key, checked } */
export async function setItemCheckedController(req, res) {
  await setItemChecked(req.user.id, req.valid.body.key, req.valid.body.checked);
  res.status(204).end();
}

/** DELETE /cart: empty it */
export async function clearCartController(req, res) {
  await clearCart(req.user.id);
  res.status(204).end();
}

/** PATCH /household { name } */
export async function renameHouseholdController(req, res) {
  res.json({ household: await renameHousehold(req.user.id, req.valid.body.name) });
}

/** POST /household/invite: the invite link token, made on first use */
export async function createHouseholdInviteController(req, res) {
  res.json({ invite: await getOrCreateHouseholdInvite(req.user.id) });
}

/** DELETE /household/invite: turn the link off (owner) */
export async function revokeHouseholdInviteController(req, res) {
  await revokeHouseholdInvite(req.user.id);
  res.status(204).end();
}

/** DELETE /household/members/:userId: remove someone (owner), or leave (your own id) */
export async function removeHouseholdMemberController(req, res) {
  const removed = await removeHouseholdMember(req.user.id, req.valid.params.userId);
  if (!removed) return res.status(404).json({ error: "Not in your household" });
  res.status(204).end();
}

/** GET /household-invites/:token: what the join page shows */
export async function getHouseholdInviteController(req, res) {
  const invite = await getHouseholdInvite(req.user.id, req.valid.params.token);
  if (!invite) return res.status(404).json({ error: "This invite link doesn't work anymore" });
  res.json({ invite });
}

/** POST /household-invites/:token/accept: join the household */
export async function acceptHouseholdInviteController(req, res) {
  const joined = await acceptHouseholdInvite(req.user.id, req.valid.params.token);
  if (!joined) return res.status(404).json({ error: "This invite link doesn't work anymore" });
  res.json({ household: await getHousehold(joined.householdId) });
}

/** POST /cart/fridge { name }: add to "Always in the fridge". */
export async function addFridgeItemController(req, res) {
  await addFridgeItem(req.user.id, req.valid.body.name);
  res.status(204).end();
}

/** DELETE /cart/fridge/:key */
export async function removeFridgeItemController(req, res) {
  await removeFridgeItem(req.user.id, req.valid.params.key);
  res.status(204).end();
}
