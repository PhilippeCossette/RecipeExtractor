import { apiRequest } from "./apiRequest";

/** The diet / quick filters, as the API names them, with their chip labels. Same list as the API's. */
export const SEARCH_DIETS = [
  { value: "gluten free", label: "Gluten free", color: "bg-doodle-lemon" },
  { value: "dairy free", label: "Dairy free", color: "bg-doodle-sky" },
  { value: "vegetarian", label: "Vegetarian", color: "bg-doodle-mint" },
  { value: "vegan", label: "Vegan", color: "bg-doodle-mint" },
  { value: "low carb", label: "Low carb", color: "bg-doodle-pink" },
  { value: "high protein", label: "High protein", color: "bg-doodle-lilac" },
  { value: "under 30 minutes", label: "Under 30 min", color: "bg-doodle-sky" },
] as const;

export type SearchDiet = (typeof SEARCH_DIETS)[number]["value"];

/** One recipe page found on the web. */
export type WebRecipeResult = {
  title: string;
  url: string;
  siteName: string;
  description: string;
  totalMinutes: number | null;
  /** Which of the asked-for filters it meets ("gluten free"...). */
  matches: string[];
};

/** POST /recipes/web-search: recipe pages on the web for some keywords and filters. Nothing is saved. */
export async function searchWebRecipes(query: string, diets: SearchDiet[]): Promise<WebRecipeResult[]> {
  const { results } = await apiRequest<{ results: WebRecipeResult[] }>("/recipes/web-search", {
    method: "POST",
    body: { query, diets },
  });
  return results;
}
