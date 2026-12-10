import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { config } from "../src/config/index.js";
import { setAnthropicClient } from "../src/services/ai/anthropicClient.js";
import { extractRecipe } from "../src/services/recipe/index.js";

// A site that blocks our download (bot protection): the recipe is read through Claude's web fetch instead.

config.costLog.enabled = false;
const URL_ = "https://93.184.215.14/best-brownies";
const aiWasEnabled = config.ai.enabled;

afterEach(() => {
  mock.restoreAll();
  setAnthropicClient(null);
  config.ai.enabled = aiWasEnabled;
});

const siteAnswers = (status, body = "") =>
  mock.method(globalThis, "fetch", async () => new Response(body, { status, headers: { "content-type": "text/html" } }));

/** Fake Claude: answers with save_recipe, or with a recipe-less page. Remembers the requests. */
function fakeClaude({ isRecipe = true } = {}) {
  const requests = [];
  setAnthropicClient({
    beta: {
      messages: {
        create: async (params) => {
          requests.push(params);
          return {
            stop_reason: "tool_use",
            model: "claude-opus-5-5",
            usage: { input_tokens: 5000, output_tokens: 300 },
            content: [
              {
                type: "tool_use",
                id: "t1",
                name: "save_recipe",
                input: {
                  isRecipe, title: "Best Brownies", description: null, servings: null, yield: "16 brownies",
                  prepMinutes: 15, cookMinutes: 25, totalMinutes: null,
                  ingredients: isRecipe ? ["1 cup butter", "2 cups sugar"] : [], instructions: ["Mix.", "Bake."], tips: [],
                  imageUrl: "https://93.184.215.14/brownies.jpg",
                },
              },
            ],
          };
        },
      },
    },
  });
  config.ai.enabled = true;
  return requests;
}

test("403 from the site: Claude reads the page with web fetch, only on that site", async () => {
  siteAnswers(403, "Forbidden");
  const requests = fakeClaude();
  const result = await extractRecipe(URL_);
  assert.equal(result.found, true);
  assert.equal(result.extractionMethod, "ai-web-fetch");
  assert.equal(result.title, "Best Brownies");
  assert.deepEqual(result.ingredients, ["1 cup butter", "2 cups sugar"]);
  assert.equal(result.timesMinutes.total, 40);
  assert.equal(result.image, "https://93.184.215.14/brownies.jpg");
  assert.equal(result.sourceUrl, URL_);
  const fetchTool = requests[0].tools.find((t) => t.type === "web_fetch_20260209");
  assert.deepEqual(fetchTool.allowed_domains, ["93.184.215.14"]);
  assert.ok(requests[0].messages[0].content.includes(URL_));
  assert.equal(requests[0].tools.find((t) => t.name === "save_recipe").strict, true);
});

test("a bot-check page instead of the recipe also falls back", async () => {
  siteAnswers(200, "<html><title>Just a moment...</title><script src='/cdn-cgi/challenge-platform/x.js'></script></html>");
  fakeClaude();
  assert.equal((await extractRecipe(URL_)).extractionMethod, "ai-web-fetch");
});

test("Claude can't find it either: the error still says the site blocked us", async () => {
  siteAnswers(403);
  fakeClaude({ isRecipe: false });
  const result = await extractRecipe(URL_);
  assert.equal(result.found, false);
  assert.match(result.reason, /blocks apps from reading its pages \(error 403\)\. We also asked the AI/);
});

test("other failures (404) and AI off: no fallback", async () => {
  siteAnswers(404);
  const requests = fakeClaude();
  assert.match((await extractRecipe(URL_)).reason, /That page doesn't exist/);
  assert.equal(requests.length, 0);

  siteAnswers(403);
  config.ai.enabled = false;
  const off = await extractRecipe(URL_);
  assert.equal(off.found, false);
  assert.match(off.reason, /blocks apps from reading its pages/);
});
