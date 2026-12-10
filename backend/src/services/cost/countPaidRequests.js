import { and, count, eq, gt, like } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";
import { DEMO_EMAIL_DOMAIN } from "../demo/demoEmail.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Requests that paid for something (AI, the social API) in the last 24 hours, by one user or by every demo account. */
export async function countPaidRequests({ userId, demoAccounts = false }) {
  const db = getDb();
  if (!db) return 0;
  const { apiRequest, user } = schema;
  const recent = and(gt(apiRequest.createdAt, new Date(Date.now() - DAY_MS)), gt(apiRequest.totalUsd, 0));
  const query = db.select({ n: count() }).from(apiRequest);
  const [row] = demoAccounts
    ? await query.innerJoin(user, eq(user.id, apiRequest.userId)).where(and(recent, like(user.email, `%@${DEMO_EMAIL_DOMAIN}`)))
    : await query.where(and(recent, eq(apiRequest.userId, userId)));
  return Number(row?.n ?? 0);
}
