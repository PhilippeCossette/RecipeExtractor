import { config } from "../../config/index.js";
import { extractRecipeWithAI, toRecipeResponse } from "../ai/index.js";
import { transcribeAudio } from "../transcription/index.js";
import { recipeFromCaption } from "./recipeFromCaption.js";
import { reportProgress } from "../progress/index.js";

/**
 * Get a recipe from a video post, cheapest method first:
 *   1-2. recipeFromCaption: rules, then Claude on the caption
 *   3.   "ai-transcript": get what's said in the video, then Claude reads transcript + caption
 *
 * The transcript comes from `getTranscript` (an async function returning { ok, text, source } or
 * { ok: false, reason }), or from an uploaded `file` via speech-to-text. It is only called when
 * the caption didn't have the whole recipe, so nothing is downloaded or transcribed unless needed.
 * A caption with the ingredients but no steps counts as not whole: creators often list the
 * ingredients in the caption and say the steps out loud. If the audio doesn't help, the caption's
 * recipe (without steps) is still returned.
 *
 * @param {{ caption?: string, file?: { buffer: Buffer, filename: string }, getTranscript?: () => Promise<object>, noTranscriptReason?: string }} sources
 * @returns {Promise<object>} recipe response, or { found: false, reason, attempts }
 */
export async function recipeFromSources({ caption, file, getTranscript, noTranscriptReason = "No video file was uploaded." }) {
  const transcriptSource = getTranscript ?? (file ? () => transcribeAudio(file) : null);

  // When the audio is available as a next step, don't spend an AI call on a caption with no recipe in it.
  const fromCaption = await recipeFromCaption(caption, { skipUnlikelyCaptions: Boolean(transcriptSource) });
  if (fromCaption.found && hasSteps(fromCaption)) return fromCaption;

  // The caption's recipe without steps, kept as the answer if the audio doesn't give them
  const captionOnly = fromCaption.found ? fromCaption : null;
  const attempts = captionOnly
    ? [{ method: captionOnly.extractionMethod, reason: "The caption has the ingredients but no steps." }]
    : fromCaption.attempts;
  const keywords = captionOnly?.keywords ?? fromCaption.keywords;
  const text = caption?.trim() || null;
  /** Nothing better found: the caption's recipe (with a note why there are no steps), or not found. */
  const giveUp = (reason) => {
    attempts.push({ method: "ai-transcript", reason });
    if (!captionOnly) return notFound(attempts);
    return { ...captionOnly, warnings: [...(captionOnly.warnings ?? []), `No steps: ${reason}`], attempts };
  };

  // 3. Transcript + AI
  if (!transcriptSource) return giveUp(noTranscriptReason);
  if (!config.ai.enabled) return giveUp("AI extraction is off. Set ANTHROPIC_API_KEY to turn it on.");

  let transcript;
  try {
    reportProgress("get-transcript");
    transcript = await transcriptSource();
  } catch (err) {
    transcript = { ok: false, reason: err.message };
  }
  if (!transcript.ok) return giveUp(transcript.reason);

  reportProgress("ai-transcript");
  const ai = await extractRecipeWithAI({ caption: text, transcript: transcript.text });
  if (ai.found) {
    return toRecipeResponse(ai.recipe, {
      extractionMethod: "ai-transcript",
      transcriptSource: transcript.source ?? null,
      caption: text,
      transcript: transcript.text,
      keywords,
    });
  }
  return { ...giveUp(ai.reason), transcript: transcript.text };
}

/** Whether a recipe has at least one step. */
function hasSteps(recipe) {
  return Array.isArray(recipe.instructions) && recipe.instructions.some((step) => step?.text?.trim());
}

function notFound(attempts) {
  return { found: false, reason: attempts.at(-1).reason, attempts };
}
