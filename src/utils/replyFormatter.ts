/**
 * Lightweight punctuation & end-emoji formatter for Future Verse AI replies.
 * Ensures Hindi statements end with purna viram (।), Hinglish/English statements end with '.',
 * preserves existing '?', '!', '.', '।', code blocks, and keeps the final single emoji right after punctuation.
 */
const TRAILING_EMOJI_RE =
  /(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*(?:\s+\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)*)\s*$/u;
const HAS_DEVANAGARI_RE = /[\u0900-\u097F]/;

export function formatReplyPunctuation(raw: string): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";

  // Extract trailing emoji(s) so punctuation always sits right before strictly ONE emoji
  const emojiMatch = trimmed.match(TRAILING_EMOJI_RE);
  let trailingEmoji = "";
  let body = trimmed;
  if (emojiMatch) {
    const single = emojiMatch[1].match(/\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/u);
    trailingEmoji = single ? single[0] : "";
    body = trimmed.slice(0, emojiMatch.index).trimEnd();
  }

  if (!body) return trailingEmoji;

  // Format each paragraph line without breaking code blocks or list markers
  const lines = body.split("\n");
  let inCodeBlock = false;
  const formattedLines = lines.map((line, idx) => {
    const t = line.trim();
    if (t.startsWith("```")) {
      inCodeBlock = !inCodeBlock;
      return line;
    }
    if (inCodeBlock || !t) return line;
    // Leave headings, URLs, or lines ending in valid punctuation / colon untouched
    if (
      t.startsWith("#") ||
      /[.।?!:;,)}\]]$/.test(t) ||
      /https?:\/\/\S+$/.test(t)
    ) {
      return line;
    }
    // Only add sentence-ending mark on last non-empty line or regular prose lines (>= 4 words)
    const isLastLine = idx === lines.length - 1;
    const wordCount = t.split(/\s+/).length;
    if (isLastLine || (!/^[-*•\d.]/.test(t) && wordCount >= 5)) {
      const mark = HAS_DEVANAGARI_RE.test(t) ? "।" : ".";
      return `${line.trimEnd()}${mark}`;
    }
    return line;
  });

  const finalBody = formattedLines.join("\n").trimEnd();
  return trailingEmoji ? `${finalBody} ${trailingEmoji}` : finalBody;
}
