import { sql } from "drizzle-orm";
import { schema } from "../../db/index.js";

const NO_TIMES = '{"prep":null,"cook":null,"total":null}';

/**
 * The card fields read from a recipe's jsonb `data` (yield, ingredient count, times), for list screens.
 * Used by GET /recipes and GET /lists/:id so both send the same recipe card shape.
 */
export function recipeSummaryFields() {
  const { recipe } = schema;
  // `data` is one jsonb column, so its fields are read with SQL (recipe.data.yield doesn't exist in Drizzle).
  const ingredients = sql`${recipe.data} -> 'ingredients'`;
  return {
    yield: sql`${recipe.data} ->> 'yield'`,
    // The saved recipe has no count, only the list of ingredients: count them (0 if missing)
    ingredientsCount:
      sql`case when jsonb_typeof(${ingredients}) = 'array' then jsonb_array_length(${ingredients}) else 0 end`.mapWith(
        Number,
      ),
    // Older recipes may not have times: always send the same shape
    timesMinutes: sql`coalesce(${recipe.data} -> 'timesMinutes', ${NO_TIMES}::jsonb)`,
  };
}
