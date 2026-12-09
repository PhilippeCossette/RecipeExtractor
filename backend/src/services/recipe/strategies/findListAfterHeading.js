import { cleanText } from "../../../utils/index.js";

const HEADING_TAGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6", "strong", "b", "p", "span", "div"]);
const REAL_HEADINGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);
const MAX_HEADING_LENGTH = 40;
const MIN_ITEMS = 2;
// Sections we never read from: menus, sidebars ("Recipe Types" lists), footers, comments.
const CHROME = "nav, aside, footer, header, form, .widget, .sidebar, #sidebar, .menu, .comments, #comments";
// Any of these headings ends the current section, even when it isn't an <h*> tag.
const SECTION_HEADING =
  /^\s*(ingr[eé]dients?|what you('ll)? need|instructions?|directions?|method|procedure|preparation|pr[eé]paration|steps|[eé]tapes|how to make|notes?|tips?|variations?|nutrition|equipment)\b/i;
const BR = " \u27EAbr\u27EB "; // plain-text marker for <br> (cheerio drops control characters)

/**
 * Find a short heading whose text matches `pattern` and return the items written under it,
 * stopping at the next heading. Works with:
 *   <h3>Ingredients</h3><ul><li>…</li></ul>            (a list)
 *   <h3>Ingredients</h3><p>1 cup…<br>2 eggs…</p>      (lines split by <br>)
 *   <h3>Procedure</h3><p>Step one.</p><p>Step two.</p> (one paragraph per item)
 *   <div><h3>Ingredients</h3></div><ul>…</ul>          (heading wrapped in its own block)
 * It never jumps to a list somewhere else on the page.
 */
export function findListAfterHeading($, pattern, { minItems = MIN_ITEMS } = {}) {
  const all = $("*").toArray(); // document order

  for (const el of all) {
    if (!HEADING_TAGS.has(el.name)) continue;
    if ($(el).closest(CHROME).length) continue;

    const text = cleanText($(el).text());
    if (!text || text.length > MAX_HEADING_LENGTH || !pattern.test(text)) continue;
    // A <div>/<p> that only contains the real heading: let the inner heading handle it.
    if (!REAL_HEADINGS.has(el.name) && $(el).find("h1,h2,h3,h4,h5,h6").length) continue;

    const items = itemsInSection($, el);
    if (items.length >= minItems) return items;
  }
  return [];
}

/** Items in the elements after `heading`, climbing up when the heading is alone in its wrapper. */
function itemsInSection($, heading) {
  let start = heading;

  // <p><strong>Ingredients</strong><br>1 cup…<br>2 eggs</p>: the items are in the same <p>.
  if (["strong", "b", "span"].includes(heading.name)) {
    const inline = linesAfterInline($, heading);
    if (inline.length) return inline;
  }

  for (let depth = 0; depth < 3 && start; depth++) {
    const items = [];
    for (let sib = $(start).next()[0]; sib; sib = $(sib).next()[0]) {
      if (endsSection($, sib)) break;
      items.push(...itemsInBlock($, sib));
    }
    if (items.length) return items;
    // Nothing after it: maybe it's wrapped (<div class="title"><h3>…</h3></div>), go one level up.
    const parent = $(start).parent()[0];
    if (!parent || parent.name === "body" || $(parent).children().length > 1) break;
    start = parent;
  }
  return [];
}

/** True when `el` starts a new section (another heading, or a short "Notes"/"Procedure" line). */
function endsSection($, el) {
  if (REAL_HEADINGS.has(el.name)) return true;
  if ($(el).is(CHROME)) return true;
  const own = $(el).children().first();
  const text = cleanText($(el).text());
  if (text.length <= MAX_HEADING_LENGTH && SECTION_HEADING.test(text)) return true;
  // <p><strong>Instructions</strong></p> or <div><h3>…</h3>…</div>
  if (own.length && REAL_HEADINGS.has(own[0].name)) return true;
  return false;
}

/** The items written in one block: list items, or the lines/paragraphs of its text. */
function itemsInBlock($, el) {
  if (el.name === "ul" || el.name === "ol") return listItems($, el);
  if ($(el).find("ul, ol").length) {
    return $(el).find("ul, ol").toArray().flatMap((list) => listItems($, list));
  }
  if (["p", "div", "section", "blockquote", "span"].includes(el.name)) {
    const paragraphs = $(el).find("p").toArray();
    if (el.name !== "p" && paragraphs.length) return paragraphs.flatMap((p) => brLines($, p));
    return brLines($, el);
  }
  return [];
}

function listItems($, list) {
  return $(list).children("li").toArray().map((li) => cleanText($(li).text())).filter(Boolean);
}

/** Text of an element split on <br>, one item per line. */
function brLines($, el) {
  const copy = $(el).clone();
  copy.find("br").replaceWith(BR);
  return copy.text().split(BR).map(cleanText).filter(Boolean);
}

/** Lines that follow an inline heading inside the same paragraph. */
function linesAfterInline($, heading) {
  const block = $(heading).closest("p, div, li")[0];
  if (!block) return [];
  const copy = $(block).clone();
  copy.find("br").replaceWith(BR);
  const lines = copy.text().split(BR).map(cleanText).filter(Boolean);
  const headingText = cleanText($(heading).text());
  if (lines[0]?.startsWith(headingText)) {
    const rest = lines[0].slice(headingText.length).replace(/^[\s:–-]+/, "");
    lines[0] = rest;
  }
  return lines.filter(Boolean);
}
