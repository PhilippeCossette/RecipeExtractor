import { z } from "zod";
import { RECIPE_SEARCH_DIETS } from "../services/ai/searchRecipesOnWeb.js";

const text = (max) => z.string().trim().max(max);
const optionalText = (max) => text(max).nullish();

/** A found recipe as the extract routes return it. Only the fields the app relies on are checked; the rest is kept. */
export const RecipeSchema = z.looseObject({
  found: z.literal(true, { error: "Only found recipes can be saved" }),
  title: optionalText(300),
  description: optionalText(5000),
  sourceUrl: z.url().max(2000).nullish(),
  siteName: optionalText(200),
  image: z.url().max(4000).nullish(),
  author: optionalText(200),
  ingredients: z.array(text(1000)).min(1, "A recipe needs at least one ingredient").max(300),
  instructions: z
    .array(z.looseObject({ section: optionalText(300), text: text(5000) }))
    .max(300)
    .default([]),
});

/** POST /recipes */
export const SaveRecipeSchema = z.object({
  recipe: RecipeSchema,
});

/** POST /recipes/delete { ids } */
export const DeleteRecipesSchema = z.object({
  ids: z.array(z.uuid("Not a recipe id")).min(1, "Pick at least one recipe").max(500),
});

/** /recipes/:id */
export const RecipeIdSchema = z.object({
  id: z.uuid("Not a recipe id"),
});

/** GET /recipes?limit=&offset= */
export const ListRecipesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

const minutes = z.number().int().min(0, "Minutes can't be negative").max(100000).nullable();

/** The fields of a recipe someone writes or fixes themselves (POST /recipes/manual, PATCH /recipes/:id). */
export const RecipeFieldsSchema = z.object({
  title: text(300).min(1, "Give your recipe a name"),
  description: optionalText(5000),
  // "Serves": free text ("4", "12 cookies")
  yield: optionalText(100),
  timesMinutes: z.object({ prep: minutes, cook: minutes, total: minutes }),
  ingredients: z.array(text(1000).min(1)).max(300),
  instructions: z.array(z.object({ section: optionalText(300), text: text(5000).min(1) })).max(300),
});

/** POST /recipes/manual { recipe } */
export const ManualRecipeSchema = z.object({ recipe: RecipeFieldsSchema });

/** PATCH /recipes/:id { recipe }: only the fields to change. */
export const UpdateRecipeSchema = z.object({ recipe: RecipeFieldsSchema.partial() });

/** POST /recipes/web-search { query, diets }: keywords (a dish, ingredients...) and diet chips. */
export const WebSearchRecipesSchema = z.object({
  query: z.string().trim().min(2, "Type what you'd like to cook").max(200, "Keep it under 200 characters"),
  diets: z.array(z.enum(RECIPE_SEARCH_DIETS)).max(RECIPE_SEARCH_DIETS.length).default([]),
});
