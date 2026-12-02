import { findListAfterHeading } from "./findListAfterHeading.js";

const INGREDIENTS_HEADING = /^\s*(ingr[eé]dients?|what you('ll)? need)\b/i;
const INSTRUCTIONS_HEADING =
  /^\s*(instructions?|directions?|method|procedure|preparation|steps|how to make( it)?|pr[eé]paration|[eé]tapes|m[eé]thode)\b/i;

/** Strategy 3 (fallback): an "Ingredients" heading followed by a list, <br> lines or paragraphs. */
export function fromHeuristics($) {
  const ingredients = findListAfterHeading($, INGREDIENTS_HEADING);
  if (!ingredients.length) return null;

  return {
    "@type": "Recipe",
    name: $('meta[property="og:title"]').attr("content") || $("h1").first().text().trim() || $("title").text() || null,
    recipeIngredient: ingredients,
    recipeInstructions: findListAfterHeading($, INSTRUCTIONS_HEADING, { minItems: 1 }),
  };
}
