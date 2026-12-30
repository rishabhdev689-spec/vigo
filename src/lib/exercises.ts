/** Shared exercise shapes (DB rows are loosely typed jsonb for options/pairs). */

export interface PairItem {
  id: string;
  left: string;
  right: string;
}

export interface Exercise {
  id: string;
  orderIndex: number;
  type: string; // 'word_bank', 'translate_text', 'listening', 'speaking', 'match_pairs', 'fill_blank'
  skill: string;
  prompt: string;
  sourceText: string;
  targetText: string;
  audioText?: string | null;
  phonetic?: string | null;
  options?: unknown; // Array of string options/tokens
  pairs?: PairItem[] | null;
  explanation?: string | null;
}

export function asPairs(value: unknown): PairItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is PairItem =>
        !!item &&
        typeof item === "object" &&
        typeof (item as PairItem).id === "string" &&
        typeof (item as PairItem).left === "string" &&
        typeof (item as PairItem).right === "string"
    )
    .map((item) => ({ id: item.id, left: item.left, right: item.right }));
}
