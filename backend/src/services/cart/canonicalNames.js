import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { config } from "../../config/index.js";
import { getDb, schema } from "../../db/index.js";
import { getAnthropicClient } from "../ai/anthropicClient.js";
import { priceClaudeUsage, recordCost } from "../cost/index.js";
import { ingredientKey } from "./ingredientKey.js";

/**
 * The AI half of ingredient matching. The fixed rules (ingredientKey.js) catch plurals, descriptors and
 * common synonyms; this asks Claude about names they don't know ("tamari" vs "soy sauce" stays apart,
 * "cebollín" = "green onion"), once per name: answers are kept in the ingredient_alias table.
 */

/** Most names sent in one request. */
const BATCH = 150;
/** Known shared names shown to the model so new answers reuse them. */
const KNOWN_LIMIT = 400;

const SYSTEM = `You group ingredient names for a shopping list.
For each name, answer with the grocery item a shopper would buy for it: in English, lowercase, singular,
without amounts, preparation or size words. Two names must get the same answer exactly when one product
covers both. Keep apart what is bought separately: "brown sugar" is not "sugar", "chicken thigh" is not
"chicken breast", "lemon juice" is not "lemon" (unless it's zest, which comes from the fruit).
When a name from KNOWN fits, answer with it exactly. Translate other languages to English.
Answer for every name, in the same order.`;

const AnswerSchema = z.object({
  items: z.array(z.object({ name: z.string(), canonical: z.string() })),
});

/** Saved answers for these keys: Map key -> shared name. */
export async function lookupCanonicalNames(keys) {
  const unique = [...new Set(keys)].filter(Boolean);
  if (!unique.length) return new Map();
  const rows = await getDb()
    .select()
    .from(schema.ingredientAlias)
    .where(inArray(schema.ingredientAlias.name, unique));
  return new Map(rows.map((r) => [r.name, r.canonical]));
}

/** Ask Claude about one batch of names. Returns Map name -> shared name (missing ones left out). */
async function askClaude(names, known) {
  const response = await getAnthropicClient().beta.messages.parse({
    model: config.ai.ingredientModel,
    max_tokens: 8000,
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: `KNOWN:\n${known.join("\n") || "(none yet)"}\n\nNAMES:\n${names.join("\n")}`,
      },
    ],
    output_config: { format: betaZodOutputFormat(AnswerSchema) },
  });
  const model = response.model ?? config.ai.ingredientModel;
  recordCost({
    service: "claude",
    model,
    detail: "cart ingredient names",
    inputTokens: response.usage?.input_tokens ?? 0,
    outputTokens: response.usage?.output_tokens ?? 0,
    usd: priceClaudeUsage(model, response.usage),
  });

  const asked = new Set(names);
  const answers = new Map();
  for (const { name, canonical } of response.parsed_output?.items ?? []) {
    // Run the answer through the same rules, so it lines up with names the rules handle
    const shared = ingredientKey(canonical);
    if (asked.has(name) && shared) answers.set(name, shared);
  }
  return answers;
}

/**
 * Make sure every key has a saved shared name, asking Claude about new ones. Never throws: if the AI
 * is off or fails, those names simply stay as the rules made them (and are tried again next time).
 * @param {string[]} keys names after the fixed rules
 */
export async function learnCanonicalNames(keys) {
  if (!config.ai.enabled) return;
  try {
    const saved = await lookupCanonicalNames(keys);
    const missing = [...new Set(keys)].filter((k) => k && !saved.has(k));
    if (!missing.length) return;

    const knownRows = await getDb()
      .selectDistinct({ canonical: schema.ingredientAlias.canonical })
      .from(schema.ingredientAlias)
      .orderBy(sql`1`)
      .limit(KNOWN_LIMIT);
    const known = knownRows.map((r) => r.canonical);

    for (let i = 0; i < missing.length; i += BATCH) {
      const answers = await askClaude(missing.slice(i, i + BATCH), known);
      if (!answers.size) continue;
      await getDb()
        .insert(schema.ingredientAlias)
        .values([...answers].map(([name, canonical]) => ({ name, canonical })))
        .onConflictDoNothing();
    }
  } catch (err) {
    console.error("Grouping ingredient names with AI failed:", err.message);
  }
}
