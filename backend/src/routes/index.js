import { Router } from "express";
import { config } from "../config/index.js";
import cartRoutes from "./cart.routes.js";
import demoRoutes from "./demo.routes.js";
import adminRoutes from "./admin.routes.js";
import extractRoutes from "./extract.routes.js";
import healthRoutes from "./health.routes.js";
import { householdInvitesRouter, householdRouter } from "./household.routes.js";
import ingredientsRoutes from "./ingredients.routes.js";
import instagramRoutes from "./instagram.routes.js";
import invitesRoutes from "./invites.routes.js";
import listsRoutes from "./lists.routes.js";
import meRoutes from "./me.routes.js";
import recipeRoutes from "./recipe.routes.js";
import recipesRoutes from "./recipes.routes.js";
import tiktokRoutes from "./tiktok.routes.js";
import videoRoutes from "./video.routes.js";
import youtubeRoutes from "./youtube.routes.js";

const router = Router();

router.get("/", (req, res) => {
  res.json({
    endpoints: {
      "POST /recipe { url }": "Any link (website, TikTok, Instagram, YouTube): checked for safety, then sent to the right extractor by its host",
      "POST /recipe/stream { url }": "Same, streamed as JSON lines: a status per step, then the result (or an error)",
      "GET /extract?url=<recipe url>": "Detect and extract a recipe from a page",
      "POST /extract { url }": "Same, with the URL in a JSON body",
      "POST /tiktok { url, caption? }": "Recipe from a TikTok link: caption rules, then AI, then what's said in the video",
      "POST /instagram { url, caption? }": "Recipe from an Instagram reel or post: caption, then what's said in the reel",
      "POST /youtube { url, caption? }": "Recipe from a YouTube Short or video: title + description, then its captions",
      "POST /video (multipart) { video, caption?, url? }": "Recipe from any uploaded short video",
      "POST /ingredients/parse { lines: [...] }": "Parse ingredient lines only",
      "GET /health": "Health check",
      "POST /api/auth/sign-up/email { name, email, password }": "Create an account (sets the session cookie)",
      "POST /api/auth/sign-in/email { email, password }": "Sign in (sets the session cookie)",
      "POST /api/auth/sign-out": "Sign out",
      "GET /api/auth/get-session": "Current session, or null",
      "POST /demo": "Try the app: a throwaway account filled with sample recipes, signed in by cookie, deleted after a day",
      "GET /me": "The signed-in user (needs sign-in)",
      "GET /me/updates": "How many recipes others added to your cart and lists since you last opened them (needs sign-in)",
      "GET /recipes?limit=&offset=": "Your saved recipes, newest first (needs sign-in)",
      "POST /recipes { recipe }": "Save a recipe returned by /extract, /tiktok, /instagram, /youtube or /video (needs sign-in)",
      "GET /recipes/:id": "One saved recipe with all its data (needs sign-in)",
      "GET /recipes/:id/image": "The saved recipe's photo (our own copy, so it never expires)",
      "POST /recipes/scan": "Read a recipe from 1-4 photos (multipart 'photos'); nothing is saved",
      "POST /recipes/web-search": "Find recipe pages on the web { query, diets } (Claude web search); nothing is saved",
      "PUT /recipes/:id/image": "Upload a photo for your own recipe (the image file as the body, 5 MB max)",
      "DELETE /recipes/:id/image": "Remove your own recipe's photo",
      "DELETE /recipes/:id": "Delete a saved recipe (needs sign-in)",
      "POST /recipes/delete { ids }": "Delete several saved recipes at once (needs sign-in)",
      "GET /lists": "Your recipe lists with recipe counts (needs sign-in)",
      "POST /lists { name, description? }": "Create a list, e.g. Asian, Quick (needs sign-in)",
      "GET /lists/:id": "One list with its recipes (needs sign-in)",
      "POST /lists/:id/seen": "You opened the list: its recipes stop being new for you (needs sign-in)",
      "PATCH /lists/:id { name?, description? }": "Rename a list or change its description (needs sign-in)",
      "DELETE /lists/:id": "Delete a list; its recipes stay saved (needs sign-in)",
      "PUT /lists/:id/recipes/:recipeId": "Add a saved recipe to a list (needs sign-in)",
      "DELETE /lists/:id/recipes/:recipeId": "Take a recipe out of a list (needs sign-in)",
      "POST /lists/:id/invite": "The list's invite link token, made on first use (owner)",
      "DELETE /lists/:id/invite": "Turn the invite link off; people who joined stay (owner)",
      "PATCH /lists/:id/members/:userId { role }": "Make a member a viewer or an editor (owner)",
      "DELETE /lists/:id/members/:userId": "Remove a member (owner), or leave a shared list (your own id)",
      "GET /invites/:token": "What a list invite link opens, before joining (needs sign-in)",
      "POST /invites/:token/accept": "Join a list through its invite link, as a viewer (needs sign-in)",
      "GET /cart": "Your household's cart: its recipes and the shopping list made from them (needs sign-in)",
      "PUT /cart/recipes/:recipeId": "Put a recipe in the cart (needs sign-in)",
      "DELETE /cart/recipes/:recipeId": "Take a recipe out of the cart (needs sign-in)",
      "PUT /cart/checks { key, checked }": "Tick or untick a shopping-list item (needs sign-in)",
      "DELETE /cart": "Empty the cart (needs sign-in)",
      "POST /cart/seen": "You opened the cart: its recipes stop being new for you (needs sign-in)",
      "POST /cart/fridge { name }": "Add to your household's 'Always in the fridge' list (needs sign-in)",
      "DELETE /cart/fridge/:key": "Take something off 'Always in the fridge' (needs sign-in)",
      "PATCH /household { name }": "Rename your household (owner)",
      "POST /household/invite": "The household's invite link token, made on first use (needs sign-in)",
      "DELETE /household/invite": "Turn the household's invite link off (owner)",
      "DELETE /household/members/:userId": "Remove someone (owner), or leave your household (your own id)",
      "GET /household-invites/:token": "What a household invite link opens, before joining (needs sign-in)",
      "POST /household-invites/:token/accept": "Join a household and share its cart (needs sign-in)",
      "GET /admin/costs/summary?days=30": "API spending totals by service, day, route and user (admins only)",
      "GET /admin/costs/requests?limit=&offset=": "Each request's cost, newest first (admins only)",
    },
    features: {
      aiExtraction: config.ai.enabled,
      transcription: config.transcription.enabled,
      socialApi: config.scrapeCreators.enabled, // TikTok, Instagram, YouTube links
      accounts: config.database.enabled,
    },
  });
});

router.use("/recipe", recipeRoutes);
router.use("/extract", extractRoutes);
router.use("/tiktok", tiktokRoutes);
router.use("/instagram", instagramRoutes);
router.use("/youtube", youtubeRoutes);
router.use("/video", videoRoutes);
router.use("/ingredients", ingredientsRoutes);
router.use("/health", healthRoutes);
router.use("/demo", demoRoutes);
router.use("/me", meRoutes);
router.use("/recipes", recipesRoutes);
router.use("/invites", invitesRoutes);
router.use("/lists", listsRoutes);
router.use("/cart", cartRoutes);
router.use("/household", householdRouter);
router.use("/household-invites", householdInvitesRouter);
router.use("/admin", adminRoutes);

export default router;
