import { config } from "../config/index.js";
import { getAuth } from "../services/auth/index.js";
import { createDemoAccount } from "../services/demo/index.js";

const HOUR_MS = 60 * 60 * 1000;
/** When recent demo accounts were made, all visitors together and per IP (in memory: a restart forgets). */
let recent = [];
const recentByIp = new Map();

/** Forget anything older than an hour. Kept small: one timestamp per demo made in the last hour. */
function prune(now) {
  recent = recent.filter((t) => now - t < HOUR_MS);
  for (const [ip, times] of recentByIp) {
    const kept = times.filter((t) => now - t < HOUR_MS);
    if (kept.length) recentByIp.set(ip, kept);
    else recentByIp.delete(ip);
  }
}

/** Reset the counters (tests). */
export function resetDemoLimits() {
  recent = [];
  recentByIp.clear();
}

/** POST /demo: make a throwaway account for this visitor and sign them in (sets the session cookie). */
export async function createDemoController(req, res) {
  if (!config.demo.enabled || !getAuth()) {
    return res.status(503).json({ error: "The demo is off right now. Create an account to try the app." });
  }
  const now = Date.now();
  prune(now);
  const ip = req.ip ?? "unknown";
  const mine = recentByIp.get(ip) ?? [];
  // Without TRUST_PROXY every visitor looks like the proxy's address, so only the overall cap applies
  if (config.trustProxy && mine.length >= config.demo.perIpPerHour) {
    return res.status(429).json({ error: "You've started a few demos already. Try again in an hour, or create an account." });
  }
  if (recent.length >= config.demo.perHour) {
    return res.status(429).json({ error: "Lots of people are trying the demo right now. Try again in a little while, or create an account." });
  }
  recent.push(now);
  recentByIp.set(ip, [...mine, now]);

  const cookies = await createDemoAccount();
  res.setHeader("Set-Cookie", cookies);
  res.status(201).json({ ok: true });
}
