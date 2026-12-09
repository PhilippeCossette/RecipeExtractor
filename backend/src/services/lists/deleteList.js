import { eq } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";
import { getListIfAllowed } from "./listAccess.js";

/** Delete a list (only its owner can). The recipes themselves stay saved. Returns false if not found / not allowed. */
export async function deleteList(userId, listId) {
  const list = await getListIfAllowed(userId, listId, "manage"); // members (even editors) can't delete it
  if (!list) return false;
  await getDb().delete(schema.recipeList).where(eq(schema.recipeList.id, listId));
  return true;
}
