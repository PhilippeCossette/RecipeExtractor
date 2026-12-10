import { getUpdateCounts, markCartSeen, markListSeen } from "../services/updates/index.js";

// What's new for the user: recipes other people added to their cart and lists since they last looked.

/** GET /me/updates: { updates: { cart, lists } } (the dots on the app's tabs). */
export async function getUpdatesController(req, res) {
  res.json({ updates: await getUpdateCounts(req.user.id) });
}

/** POST /cart/seen: the user opened the cart. */
export async function markCartSeenController(req, res) {
  await markCartSeen(req.user.id);
  res.status(204).end();
}

/** POST /lists/:id/seen: the user opened the list. */
export async function markListSeenController(req, res) {
  const marked = await markListSeen(req.user.id, req.valid.params.id);
  if (!marked) return res.status(404).json({ error: "List not found" });
  res.status(204).end();
}
