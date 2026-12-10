import { assertPublicUrl, fetchHtml } from "../../utils/index.js";
import { extractRecipeFromHtml } from "./extractRecipeFromHtml.js";
import { reportProgress } from "../progress/index.js";
import { extractRecipeWithWebFetch } from "../ai/extractRecipeWithWebFetch.js";
import { config } from "../../config/index.js";

/** Answers a site's bot protection gives instead of the page. */
const BLOCKED_STATUSES = new Set([401, 403, 429, 503]);
/** A "checking your browser" page sent instead of the recipe (Cloudflare and similar). */
const CHALLENGE_PAGE_RE = /just a moment\.\.\.|cf-chl|challenge-platform|captcha|access denied|attention required/i;

/**
 * The site refused our download: let Claude fetch the page from Anthropic's servers instead.
 * Keeps our own reason when that fails too, so the error still says the site blocked us.
 */
async function readBlockedPage(url, ourReason) {
  if (!config.ai.enabled) return notFound(url, ourReason);
  reportProgress("ai-read-page");
  const result = await extractRecipeWithWebFetch(url);
  return result.found ? result : notFound(url, `${ourReason}. ${result.reason}`);
}

const notFound = (sourceUrl, reason) => ({ found: false, sourceUrl, reason });

/** Download a URL and extract its recipe. Never throws: failures come back as { found: false, reason }. */
export async function extractRecipe(url, options = {}) {
  const withProtocol = /^https?:\/\//i.test(url) ? url : `https://${url}`;

  let parsed;
  try {
    parsed = new URL(withProtocol);
    assertPublicUrl(parsed);
  } catch (err) {
    return notFound(withProtocol, `Invalid URL: ${err.message}`);
  }

  try {
    reportProgress("fetch-page");
    const { html, finalUrl } = await fetchHtml(parsed.href, options);
    reportProgress("read-page");
    const result = extractRecipeFromHtml(html, finalUrl);
    if (!result.found && CHALLENGE_PAGE_RE.test(html.slice(0, 20_000))) {
      return readBlockedPage(parsed.href, "The site showed a bot check instead of the page");
    }
    return result;
  } catch (err) {
    const message = err.name === "TimeoutError" ? "Timed out fetching page" : err.message;
    if (BLOCKED_STATUSES.has(err.httpStatus)) {
      return readBlockedPage(parsed.href, `The site blocked our download (${message})`);
    }
    return notFound(withProtocol, `Could not fetch page: ${message}`);
  }
}
