import { describe, expect, it } from "vitest";
import {
  answersMatch,
  buildWordBank,
  checkSpeakingThreshold,
  checkTypedAnswer,
  checkTypedAnswerLenient,
  checkWordBankAnswer,
  editDistance,
  hasCjk,
  normalizeAnswer,
  shuffle,
  tokenizeAnswer,
} from "./answer";

describe("normalizeAnswer", () => {
  it("lowercases, strips accents, punctuation and extra whitespace", () => {
    expect(normalizeAnswer("  ¡Hola,   ¿cómo ESTÁS? ")).toBe("hola como estas");
    expect(normalizeAnswer("Café con leche.")).toBe("cafe con leche");
  });

  it("returns an empty string for nullish input", () => {
    expect(normalizeAnswer(null)).toBe("");
    expect(normalizeAnswer(undefined)).toBe("");
  });
});

describe("answersMatch", () => {
  it("ignores casing, accents, punctuation and whitespace", () => {
    expect(answersMatch("La cuenta, por favor", "la cuenta por favor")).toBe(true);
    expect(answersMatch("¿Dónde está la estación?", "donde esta la estacion")).toBe(true);
    expect(answersMatch("CAFÉ", "cafe")).toBe(true);
  });

  it("rejects empty answers and real differences", () => {
    expect(answersMatch("", "hola")).toBe(false);
    expect(answersMatch("   ", "hola")).toBe(false);
    expect(answersMatch("hola", "adios")).toBe(false);
  });
});

describe("checkTypedAnswer", () => {
  it("accepts an exact normalised match", () => {
    expect(checkTypedAnswer("  la cuenta por favor", "La cuenta, por favor")).toBe(true);
  });

  it("rejects substrings — a single word must not pass a full sentence", () => {
    // Regression: the old checker used `expected.includes(typed)`, so "a" or "la"
    // passed any exercise containing that substring.
    expect(checkTypedAnswer("a", "La cuenta, por favor")).toBe(false);
    expect(checkTypedAnswer("la", "La cuenta, por favor")).toBe(false);
    expect(checkTypedAnswer("cuenta", "La cuenta, por favor")).toBe(false);
    expect(checkTypedAnswer("I", "I want a coffee with milk, please")).toBe(false);
  });

  it("rejects an answer that merely contains the expected answer", () => {
    expect(checkTypedAnswer("La cuenta, por favor gracias", "La cuenta, por favor")).toBe(false);
  });

  it("handles nullish input", () => {
    expect(checkTypedAnswer(null, "hola")).toBe(false);
    expect(checkTypedAnswer("hola", null)).toBe(false);
  });
});

describe("checkTypedAnswerLenient", () => {
  it("allows a one-character typo on long answers", () => {
    expect(checkTypedAnswerLenient("La cuenta por favr", "La cuenta, por favor")).toBe(true);
  });

  it("does not allow typos on short answers", () => {
    expect(checkTypedAnswerLenient("hola", "hola!")).toBe(true); // punctuation only
    expect(checkTypedAnswerLenient("halo", "hola")).toBe(false); // short: exact only
  });

  it("still rejects unrelated long answers", () => {
    expect(checkTypedAnswerLenient("something completely different", "I want a coffee with milk, please")).toBe(false);
  });
});

describe("editDistance", () => {
  it("computes classic edit distances", () => {
    expect(editDistance("kitten", "sitting")).toBe(3);
    expect(editDistance("", "abc")).toBe(3);
    expect(editDistance("same", "same")).toBe(0);
  });
});

describe("checkSpeakingThreshold", () => {
  it("passes at 65% and above", () => {
    expect(checkSpeakingThreshold(65)).toBe(true);
    expect(checkSpeakingThreshold(100)).toBe(true);
    expect(checkSpeakingThreshold(64.9)).toBe(false);
    expect(checkSpeakingThreshold(null)).toBe(false);
    expect(checkSpeakingThreshold(undefined)).toBe(false);
  });
});

describe("checkWordBankAnswer", () => {
  it("accepts the expected words in order", () => {
    expect(checkWordBankAnswer(["I", "want", "a", "coffee"], "I want a coffee.")).toBe(true);
  });
  it("rejects wrong order or missing words", () => {
    expect(checkWordBankAnswer(["a", "I", "want", "coffee"], "I want a coffee.")).toBe(false);
    expect(checkWordBankAnswer(["I", "want"], "I want a coffee.")).toBe(false);
  });
});

describe("shuffle", () => {
  it("is a permutation (same elements, deterministic with a fixed rng)", () => {
    const input = ["a", "b", "c", "d", "e"];
    let seed = 42;
    const rng = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const out = shuffle(input, rng);
    expect(out).toHaveLength(input.length);
    expect([...out].sort()).toEqual([...input].sort());
    expect(input).toEqual(["a", "b", "c", "d", "e"]); // does not mutate input
  });
});

describe("buildWordBank", () => {
  it("uses the exercise's own options when present", () => {
    expect(buildWordBank(["I want", "a", "coffee"], "I want a coffee")).toEqual(["I want", "a", "coffee"]);
  });

  it("falls back to splitting targetText on whitespace (no invented distractors)", () => {
    const tiles = buildWordBank(null, "I want a coffee");
    expect(tiles).toEqual(["I", "want", "a", "coffee"]);
    // Regression: old code injected "agua", "gracias", "amigo" into every language.
    expect(tiles).not.toContain("agua");
  });

  it("splits unspaced scripts by character (Japanese)", () => {
    expect(buildWordBank(undefined, "こんにちは")).toEqual(["こ", "ん", "に", "ち", "は"]);
  });

  it("returns an empty list for empty text", () => {
    expect(buildWordBank(undefined, "")).toEqual([]);
  });
});

describe("tokenizeAnswer", () => {
  it("keeps script characters intact and splits on whitespace", () => {
    expect(tokenizeAnswer("  Hello   world  ")).toEqual(["Hello", "world"]);
    expect(tokenizeAnswer("こんにちは")).toEqual(["こんにちは"]);
  });
});

describe("CJK handling", () => {
  it("detects CJK and Hangul text", () => {
    expect(hasCjk("你好")).toBe(true);
    expect(hasCjk("こんにちは")).toBe(true);
    expect(hasCjk("안녕하세요")).toBe(true);
    expect(hasCjk("Hello")).toBe(false);
    expect(hasCjk("Español")).toBe(false);
  });

  it("accepts Chinese and Korean answers with or without spaces around Latin text", () => {
    expect(checkTypedAnswer("我叫Alex", "我叫 Alex。")).toBe(true);
    expect(checkTypedAnswer("我叫 Alex", "我叫Alex。")).toBe(true);
    expect(checkTypedAnswer("제이름은Alex입니다", "제 이름은 Alex입니다.")).toBe(true);
    expect(checkTypedAnswer("买单,谢谢", "买单，谢谢。")).toBe(true);
  });

  it("still rejects wrong CJK answers and never applies fuzzy matching", () => {
    expect(checkTypedAnswer("你好", "谢谢")).toBe(false);
    expect(checkTypedAnswerLenient("我叫 Alex", "我叫 Alexe")).toBe(false);
    // One wrong character is a different word in CJK, so no Levenshtein tolerance.
    expect(checkTypedAnswerLenient("买单", "卖家")).toBe(false);
  });

  it("normalises full-width CJK punctuation", () => {
    expect(normalizeAnswer("你好，世界！")).toBe("你好 世界");
    expect(normalizeAnswer("안녕하세요？")).toBe("안녕하세요");
  });
});
