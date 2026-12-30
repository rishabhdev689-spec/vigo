/**
 * Pure answer-checking helpers. All user input and canonical answers go through
 * `normalizeAnswer` before comparison so accented input, punctuation and casing
 * never mark a correct answer wrong.
 */

/** Strip diacritics, lowercase and collapse whitespace/punctuation. */
export function normalizeAnswer(input: string | null | undefined): string {
  return (input ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    // Re-compose after stripping accents so Hangul syllables stay composed (NFC);
    // leaving them in NFD would make Korean answers compare unequal to typed input.
    .normalize("NFC")
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    // Latin + CJK punctuation (，。！？、；： and full-width brackets) become spaces.
    .replace(/[¿¡?!.,;:"“”…，。！？、；：「」『』（）()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Split an answer into words for word-bank exercises. */
export function tokenizeAnswer(input: string | null | undefined): string[] {
  return (input ?? "")
    .normalize("NFC")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

/** True when the text contains CJK/Korean characters (scripts written without spaces). */
export function hasCjk(text: string): boolean {
  // Test the NFC-normalised string: NFD decomposes Hangul syllables into jamo
  // (U+1100..), which would fall outside the U+AC00..U+D7AF syllable range.
  const nfc = text.normalize("NFC");
  return /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/.test(nfc);
}

/**
 * Compare two normalised strings. For CJK text, all whitespace is ignored so
 * "我叫 Alex" and "我叫Alex" (how learners actually type Chinese/Korean) match.
 */
function normalizedEquals(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  if (hasCjk(a) || hasCjk(b)) {
    return a.replace(/\s+/g, "") === b.replace(/\s+/g, "");
  }
  return false;
}

export function answersMatch(userInput: string | null | undefined, expected: string | null | undefined): boolean {
  return normalizedEquals(normalizeAnswer(userInput), normalizeAnswer(expected));
}

/**
 * Typed exercises (translate_text / fill_blank).
 * Exact normalized match is required. A very short input (under 2 chars or under
 * half of the expected answer) is never accepted — the previous `expected.includes`
 * check let a single letter pass almost any exercise.
 */
export function checkTypedAnswer(userInput: string | null | undefined, expected: string | null | undefined): boolean {
  const a = normalizeAnswer(userInput);
  const b = normalizeAnswer(expected);
  if (!a || !b) return false;
  return normalizedEquals(a, b);
}

/** Spelling tolerance for typed answers: allow 1 edit for long answers (>= 12 chars). */
export function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

export function checkTypedAnswerLenient(
  userInput: string | null | undefined,
  expected: string | null | undefined
): boolean {
  if (checkTypedAnswer(userInput, expected)) return true;
  const a = normalizeAnswer(userInput);
  const b = normalizeAnswer(expected);
  if (!a || !b) return false;
  // No fuzzy matching for CJK: one wrong character is a different word.
  if (hasCjk(a) || hasCjk(b)) return false;
  if (b.length >= 12 && Math.abs(a.length - b.length) <= 1) {
    return editDistance(a, b) <= 1;
  }
  return false;
}

/** Decide whether a speaking exercise passes. */
export function checkSpeakingThreshold(similarityPercent: number | null | undefined): boolean {
  return (similarityPercent ?? 0) >= 65;
}

/** Word-bank sentence check: tokens must match the expected tokens in order. */
export function checkWordBankAnswer(selectedWords: string[], expected: string): boolean {
  return answersMatch(selectedWords.join(" "), expected);
}

/**
 * Fisher–Yates shuffle — unbiased, unlike `.sort(() => Math.random() - 0.5)`.
 */
export function shuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Build word-bank tiles for an exercise.
 *
 * - Uses the exercise's own options when provided.
 * - Otherwise splits targetText on whitespace when it contains spaces, or on
 *   characters for scripts without spaces (Japanese, Chinese).
 * - Distractor words are never invented: they must come from the options list.
 */
export function buildWordBank(options: unknown, targetText: string, maxFallbackTiles = 12): string[] {
  if (Array.isArray(options) && options.length > 0) {
    return options.map(String);
  }
  const text = (targetText ?? "").trim();
  if (!text) return [];
  if (/\s/.test(text)) {
    return text.split(/\s+/).slice(0, maxFallbackTiles);
  }
  // No whitespace: treat as a script written without spaces (Japanese etc.).
  const chars = Array.from(text);
  if (chars.length <= maxFallbackTiles) return chars;
  // Long unspaced text: break into chunks of 2 characters so it still works as a puzzle.
  const chunks: string[] = [];
  for (let i = 0; i < chars.length; i += 2) {
    chunks.push(chars.slice(i, i + 2).join(""));
  }
  return chunks.slice(0, maxFallbackTiles);
}
