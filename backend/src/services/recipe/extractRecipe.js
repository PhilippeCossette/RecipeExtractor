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
  return result.found ? result : notFound(url, `${ourReason} ${result.reason}`);
}

/** Why a page couldn't be downloaded, in plain words for the app. */
function fetchFailureReason(err) {
  if (err.name === "TimeoutError") return "The site took too long to answer. Try again in a moment.";
  if (err.httpStatus === 404 || err.httpStatus === 410) return "That page doesn't exist. Check the link, it may be old or mistyped.";
  if (err.httpStatus >= 500) return `The site is having trouble right now (error ${err.httpStatus}). Try again later.`;
  if (err.httpStatus) return `The site refused to show the page (error ${err.httpStatus}).`;
  if (/too large/i.test(err.message)) return "That page is too big to read.";
  if (/couldn't find the site/i.test(err.message)) return "Couldn't find that site. Check the link for typos.";
  if (/not allowed/i.test(err.message)) return "That link isn't allowed.";
  return "Couldn't open that page. Check the link and try again.";
}

/** No recipe found on a page that did load. */
const NO_RECIPE_REASON =
  "We couldn't find a recipe on that page. Make sure the link goes to one recipe, not a list of recipes or a home page.";

const notFound = (sourceUrl, reason) => ({ found: false, sourceUrl, reason });

/** Download a URL and extract its recipe. Never throws: failures come back as { found: false, reason }. */
export async function extractRecipe(url, options = {}) {
  const withProtocol = /^https?:\/\//i.test(url) ? url : `https://${url}`;

  let parsed;
  try {
    parsed = new URL(withProtocol);
    assertPublicUrl(parsed);
  } catch (err) {
    return notFound(withProtocol, `That doesn't look like a valid link (${err.message.toLowerCase()}).`);
  }

  try {
    reportProgress("fetch-page");
    const { html, finalUrl } = await fetchHtml(parsed.href, options);
    reportProgress("read-page");
    const result = extractRecipeFromHtml(html, finalUrl);
    if (!result.found && CHALLENGE_PAGE_RE.test(html.slice(0, 20_000))) {
      return readBlockedPage(parsed.href, "This site blocks apps from reading its pages.");
    }
    return result.found ? result : notFound(finalUrl, NO_RECIPE_REASON);
  } catch (err) {
    if (BLOCKED_STATUSES.has(err.httpStatus)) {
      return readBlockedPage(parsed.href, `This site blocks apps from reading its pages (error ${err.httpStatus}).`);
    }
    return notFound(withProtocol, fetchFailureReason(err));
  }
}
