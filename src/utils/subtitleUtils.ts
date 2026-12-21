export interface TimedSubtitle {
  startSec: number;
  endSec: number;
  text: string;
}

/**
 * Splits a Hindi/Hinglish/English voiceover script into crisp 3-6 word timed subtitle
 * segments distributed evenly across the scene duration.
 */
export function buildTimedSubtitles(
  script: string,
  durationSec = 20,
  targetWordsPerLine = 4
): TimedSubtitle[] {
  const clean = (script || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];

  // Prefer natural sentence/clause breaks first, then slice into 3-6 word chunks
  const rawClauses = clean
    .split(/(?<=[।,.!?])\s+/)
    .map((c) => c.trim())
    .filter(Boolean);

  const lines: string[] = [];
  const maxWords = Math.max(3, Math.min(6, targetWordsPerLine + 1));
  const minWords = 3;

  for (const clause of rawClauses) {
    const words = clause.split(/\s+/).filter(Boolean);
    if (words.length <= maxWords) {
      lines.push(words.join(" "));
    } else {
      let i = 0;
      while (i < words.length) {
        const remaining = words.length - i;
        let take = targetWordsPerLine;
        if (remaining <= maxWords) {
          take = remaining;
        } else if (remaining - take < minWords) {
          take = Math.ceil(remaining / 2);
        }
        lines.push(words.slice(i, i + take).join(" "));
        i += take;
      }
    }
  }

  if (lines.length === 0) return [];

  const totalWords = lines.reduce((acc, l) => acc + l.split(/\s+/).length, 0);
  let cursor = 0;
  return lines.map((line, idx) => {
    const weight = line.split(/\s+/).length / Math.max(1, totalWords);
    const segLen = Math.max(1.2, durationSec * weight);
    const startSec = Number(cursor.toFixed(2));
    const endSec =
      idx === lines.length - 1
        ? durationSec
        : Number(Math.min(durationSec, cursor + segLen).toFixed(2));
    cursor = endSec;
    return { startSec, endSec, text: line };
  });
}

/**
 * Strips trailing/inline emojis gently so browser TTS reads Hindi cleanly
 * without saying emoji names aloud.
 */
export function stripEmojisForSpeech(text: string): string {
  return (text || "")
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]+/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}
