/** Demo accounts get a made-up address on a domain that can't exist (.invalid), so they're easy to spot. */
export const DEMO_EMAIL_DOMAIN = "demo.recipe-extractor.invalid";

export const isDemoEmail = (email) => typeof email === "string" && email.toLowerCase().endsWith(`@${DEMO_EMAIL_DOMAIN}`);
