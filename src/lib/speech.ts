/**
 * Pure speech-scoring helpers. Safe to import from API routes, components and tests.
 * The DOM-dependent TTS / recognition wrappers live in `native-speech.ts`.
 */
import { editDistance, normalizeAnswer } from "./answer";

/**
 * Similarity between a spoken transcript and the expected phrase, in [0, 1].
 *
 * - Exact (accent/punctuation-normalised) match → 1.
 * - Otherwise: 40% word F1 (precision + recall, so a single word never scores 1.0
 *   for a long sentence and an utterance never gets credit for matching words that
 *   aren't in it) + 60% character-level similarity from Levenshtein distance.
 *
 * Returns 0 when either side is empty. Never returns NaN.
 */
export function calculateTextSimilarity(spoken: string, target: string): number {
  const spokenNorm = normalizeAnswer(spoken);
  const targetNorm = normalizeAnswer(target);

  if (!spokenNorm || !targetNorm) return 0;
  if (spokenNorm === targetNorm) return 1;

  const targetWords = targetNorm.split(" ");
  const spokenWords = spokenNorm.split(" ");

  // Word-level F1 using exact word matches (order-insensitive).
  const counts = new Map<string, number>();
  for (const w of targetWords) counts.set(w, (counts.get(w) ?? 0) + 1);
  let matched = 0;
  for (const w of spokenWords) {
    const remaining = counts.get(w) ?? 0;
    if (remaining > 0) {
      matched += 1;
      counts.set(w, remaining - 1);
    }
  }
  const precision = spokenWords.length > 0 ? matched / spokenWords.length : 0;
  const recall = targetWords.length > 0 ? matched / targetWords.length : 0;
  const wordF1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  // Character-level similarity using the shared Levenshtein helper.
  const longest = Math.max(spokenNorm.length, targetNorm.length);
  const levSimilarity = longest > 0 ? 1 - editDistance(spokenNorm, targetNorm) / longest : 0;

  return Math.max(0, Math.min(1, 0.4 * wordF1 + 0.6 * levSimilarity));
}
