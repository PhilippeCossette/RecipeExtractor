import { config } from "../config/index.js";
import { getSessionFromRequest } from "../services/auth/index.js";
import { countPaidRequests } from "../services/cost/index.js";
import { isDemoEmail } from "../services/demo/demoEmail.js";

/** Recipe reads running right now, per user: they aren't in the cost log until they finish. */
const running = new Map();

const refuse = (res, status, error) => res.status(status).json({ error });

/**
 * Guard the routes that can spend money (Claude, speech-to-text, the social API).
 * Needs sign-in (unless config.limits.allowSignedOut), then caps each account's paid requests per
 * 24 hours and how many it runs at once. Demo accounts get a smaller cap, and a shared one.
 * Put it before uploads (no point receiving photos we'll refuse) and before trackCost.
 */
export async function aiQuota(req, res, next) {
  try {
    const user = req.user ?? (await getSessionFromRequest(req).catch(() => null))?.user;
    if (!user) {
      if (config.limits.allowSignedOut) return next();
      return refuse(res, 401, "Sign in to read recipes.");
    }
    req.user ??= user;
    if (user.role === "admin") return next();

    const now = running.get(user.id) ?? 0;
    if (now >= config.limits.aiConcurrent) {
      return refuse(res, 429, "Wait for your other recipe to finish, then try again.");
    }

    const demo = isDemoEmail(user.email);
    const limit = demo ? config.demo.aiPerDay : config.limits.aiPerDay;
    const used = (await countPaidRequests({ userId: user.id })) + now;
    if (used >= limit) {
      return refuse(
        res,
        429,
        demo
          ? `The demo can read ${limit} recipes with AI a day, and this one has used them all. Sign up for your own account to keep going.`
          : `You've used today's ${limit} AI recipe reads. You can read more tomorrow, and you can still write recipes yourself.`
      );
    }
    if (demo && (await countPaidRequests({ demoAccounts: true })) >= config.demo.aiPerDayTotal) {
      return refuse(res, 429, "The demo has had lots of visitors today and its AI is resting. Sign up for your own account to keep going.");
    }

    running.set(user.id, now + 1);
    let done = false;
    res.once("close", () => {
      if (done) return;
      done = true;
      const left = (running.get(user.id) ?? 1) - 1;
      if (left > 0) running.set(user.id, left);
      else running.delete(user.id);
    });
    next();
  } catch (err) {
    next(err);
  }
}
