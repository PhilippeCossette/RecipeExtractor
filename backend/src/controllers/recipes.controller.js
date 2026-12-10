import { extractRecipeFromPhotos, searchRecipesOnWeb, toRecipeResponse } from "../services/ai/index.js";
import { getListsForRecipe } from "../services/lists/index.js";
import {
  createManualRecipe,
  deleteRecipe,
  deleteRecipes,
  getRecipe,
  getRecipeImage,
  listRecipes,
  removeRecipeImage,
  sniffImageType,
  saveRecipe,
  updateRecipe,
  uploadRecipeImage,
} from "../services/recipes/index.js";

// requireAuth sets req.user; validate() puts the checked input in req.valid.

/** GET /recipes?limit=&offset= */
export async function listRecipesController(req, res) {
  const recipes = await listRecipes(req.user.id, req.valid.query);
  res.json({ recipes, ...req.valid.query });
}

/**
 * POST /recipes { recipe }
 * 201 { recipe, alreadySaved: false } when it's new;
 * 200 { recipe, alreadySaved: true } with the existing one when the user already saved this post or page.
 */
export async function saveRecipeController(req, res) {
  const { recipe, created } = await saveRecipe(req.user.id, req.valid.body.recipe);
  res.status(created ? 201 : 200).json({ recipe, alreadySaved: !created });
}

/** GET /recipes/:id, with the user's lists it's in: { recipe: { ...row, lists: [{ id, name }] } } */
export async function getRecipeController(req, res) {
  const recipe = await getRecipe(req.user.id, req.valid.params.id);
  if (!recipe) return res.status(404).json({ error: "Recipe not found" });
  const lists = await getListsForRecipe(req.user.id, recipe.id);
  res.json({ recipe: { ...recipe, lists } });
}

/**
 * GET /recipes/:id/image: the recipe's stored photo. No sign-in, so a plain <img> can load it
 * (recipe ids are random UUIDs, and the photo is the public cover of a public post or page).
 * Never changes once stored, so browsers can cache it for a long time.
 */
export async function getRecipeImageController(req, res) {
  const image = await getRecipeImage(req.valid.params.id);
  if (!image) return res.status(404).json({ error: "No stored image" });
  res.set({
    "Content-Type": image.contentType,
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "cross-origin",
  });
  res.send(Buffer.from(image.data));
}

/** POST /recipes/delete { ids }: delete several at once. Answers with the ids that were deleted. */
export async function deleteRecipesController(req, res) {
  res.json({ deleted: await deleteRecipes(req.user.id, req.valid.body.ids) });
}

/** DELETE /recipes/:id */
export async function deleteRecipeController(req, res) {
  const deleted = await deleteRecipe(req.user.id, req.valid.params.id);
  if (!deleted) return res.status(404).json({ error: "Recipe not found" });
  res.status(204).end();
}

/** POST /recipes/manual { recipe }: a recipe written from scratch. 201 { recipe } */
export async function createManualRecipeController(req, res) {
  res.status(201).json({ recipe: await createManualRecipe(req.user.id, req.valid.body.recipe) });
}

/** PATCH /recipes/:id { recipe }: fill in or fix the user's own recipe. */
export async function updateRecipeController(req, res) {
  const recipe = await updateRecipe(req.user.id, req.valid.params.id, req.valid.body.recipe);
  if (!recipe) return res.status(404).json({ error: "Recipe not found" });
  res.json({ recipe });
}

/** PUT /recipes/:id/image (the photo file as the body): set or replace the photo of the user's own recipe. */
export async function uploadRecipeImageController(req, res) {
  const body = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  const recipe = await uploadRecipeImage(req.user.id, req.valid.params.id, body);
  if (!recipe) return res.status(404).json({ error: "Recipe not found" });
  res.json({ recipe });
}

/** DELETE /recipes/:id/image: take the photo off the user's own recipe. */
export async function removeRecipeImageController(req, res) {
  const recipe = await removeRecipeImage(req.user.id, req.valid.params.id);
  if (!recipe) return res.status(404).json({ error: "Recipe not found" });
  res.json({ recipe });
}

/**
 * POST /recipes/scan  multipart { photos: 1-4 images of one recipe, any order }
 * Reads a recipe from photos (cookbook pages, a handwritten card). Nothing is saved: the app shows
 * the recipe in the editor to check, then saves it with POST /recipes/manual.
 * 200 { recipe } (RecipeResponse) or 422 { error } when no recipe was found.
 */
export async function scanRecipeController(req, res) {
  const files = req.files ?? [];
  if (files.length === 0) return res.status(400).json({ error: "Add at least one photo of the recipe." });
  const photos = [];
  for (const file of files) {
    const contentType = sniffImageType(file.buffer);
    if (!contentType) {
      return res.status(400).json({ error: "One of the files isn't a photo we can read (use JPEG, PNG, WebP or GIF)." });
    }
    photos.push({ buffer: file.buffer, contentType });
  }

  const result = await extractRecipeFromPhotos(photos);
  if (!result.found) return res.status(422).json({ error: result.reason });
  res.json({
    recipe: toRecipeResponse(result.recipe, {
      extractionMethod: "photo",
      sourceUrl: null,
      siteName: null,
      image: null,
      author: null,
    }),
  });
}

/**
 * POST /recipes/web-search { query, diets }: recipe pages on the web for some keywords (Claude web search).
 * 200 { results: [{ title, url, siteName, description, totalMinutes, matches }], cached } or 422 { error }.
 * Opening one goes through POST /recipe/stream like a pasted link.
 */
export async function webSearchRecipesController(req, res) {
  const result = await searchRecipesOnWeb(req.valid.body);
  if (!result.found) return res.status(422).json({ error: result.reason });
  res.json({ results: result.results, cached: result.cached });
}
