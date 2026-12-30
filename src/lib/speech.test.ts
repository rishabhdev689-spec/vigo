import { describe, expect, it } from "vitest";
import { calculateTextSimilarity } from "./speech";

describe("calculateTextSimilarity", () => {
  it("returns 1 for an identical phrase (ignoring casing/accent/punctuation)", () => {
    expect(calculateTextSimilarity("hola", "hola")).toBe(1);
    expect(calculateTextSimilarity("¿Dónde está la estación?", "donde esta la estacion")).toBe(1);
    expect(calculateTextSimilarity("CAFÉ CON LECHE", "cafe con leche")).toBe(1);
  });

  it("returns 0 when either input is empty", () => {
    expect(calculateTextSimilarity("", "hola")).toBe(0);
    expect(calculateTextSimilarity("hola", "")).toBe(0);
    expect(calculateTextSimilarity("   ", "   ")).toBe(0);
  });

  it("scores a near-miss high but below 1", () => {
    const score = calculateTextSimilarity("la cuenta por favr", "la cuenta por favor");
    expect(score).toBeGreaterThan(0.85);
    expect(score).toBeLessThan(1);
  });

  it("does not give full credit for a single matching word in a long phrase (old word-overlap bug)", () => {
    // Regression: the old word-overlap scorer gave max(wordScore, levScore) where a
    // one-letter utterance matched inside a word and scored 1.0.
    const score = calculateTextSimilarity("I", "I want a coffee with milk, please");
    expect(score).toBeLessThan(0.5);
  });

  it("does not reward extra words the target does not contain", () => {
    const score = calculateTextSimilarity("hola hola hola extra words", "hola");
    expect(score).toBeLessThan(0.8);
  });

  it("handles completely unrelated phrases", () => {
    expect(calculateTextSimilarity("buenos dias", "the quick brown fox")).toBeLessThan(0.4);
  });

  it("stays within [0, 1] and never NaN", () => {
    for (const [a, b] of [
      ["abc", "xyz"],
      ["こんにちは", "こんばんは"],
      ["a b c d", "d c b a"],
    ]) {
      const score = calculateTextSimilarity(a, b);
      expect(Number.isNaN(score)).toBe(false);
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(1);
    }
  });

  it("is symmetric within tolerance for similar-length inputs", () => {
    const a = calculateTextSimilarity("la cuenta por favor", "la cuenta por favr");
    const b = calculateTextSimilarity("la cuenta por favr", "la cuenta por favor");
    expect(Math.abs(a - b)).toBeLessThan(0.15);
  });
});
