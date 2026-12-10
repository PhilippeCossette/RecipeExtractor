import { isDemoEmail } from "../services/demo/index.js";

/** GET /me: the signed-in user (requireAuth runs first). */
export function meController(req, res) {
  const { id, name, email, emailVerified, image, createdAt } = req.user;
  res.json({
    // isDemo: a "Try the demo" account, deleted after a day
    user: {
      id,
      name,
      email,
      emailVerified,
      image,
      createdAt,
      isDemo: isDemoEmail(email),
    },
    sessionExpiresAt: req.session.expiresAt,
  });
}
