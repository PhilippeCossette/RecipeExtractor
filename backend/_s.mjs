import { drizzle } from "drizzle-orm/neon-http";
import { desc, eq, sql } from "drizzle-orm";
const { schema } = await import(process.cwd() + "/src/db/index.js");
const { recipe } = schema;
const db = drizzle("postgresql://u:p@localhost/db");
const ingredients = sql`${recipe.data} -> 'ingredients'`;
console.log(db.select({ yield: sql`${recipe.data} ->> 'yield'`, n: sql`case when jsonb_typeof(${ingredients}) = 'array' then jsonb_array_length(${ingredients}) else 0 end`, t: sql`coalesce(${recipe.data} -> 'timesMinutes', ${'{"prep":null}'}::jsonb)` }).from(recipe).where(eq(recipe.userId, "x")).toSQL());
