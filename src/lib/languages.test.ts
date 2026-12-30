import { describe, expect, it } from "vitest";
import {
  LANGUAGE_CODES,
  LANGUAGE_META,
  accentKeysFor,
  getLanguageMeta,
  isLanguageCode,
} from "./languages";

describe("supported languages", () => {
  it("includes English and the original five languages", () => {
    for (const code of ["en", "es", "fr", "ja", "de", "it"]) {
      expect(LANGUAGE_CODES).toContain(code);
    }
  });

  it("has metadata for every supported language", () => {
    for (const code of LANGUAGE_CODES) {
      const meta = LANGUAGE_META[code];
      expect(meta, code).toBeDefined();
      expect(meta.code).toBe(code);
      expect(meta.name.length).toBeGreaterThan(0);
      expect(meta.flag.length).toBeGreaterThan(0);
      expect(meta.nativeName.length).toBeGreaterThan(0);
      expect(meta.speechCode).toMatch(/^[a-z]{2}-[A-Z]{2}$/);
    }
  });

  it("validates language codes", () => {
    expect(isLanguageCode("en")).toBe(true);
    expect(isLanguageCode("pt")).toBe(true);
    expect(isLanguageCode("zh")).toBe(true);
    expect(isLanguageCode("ko")).toBe(true);
    expect(isLanguageCode("Spanish")).toBe(false);
    expect(isLanguageCode("xx")).toBe(false);
    expect(isLanguageCode(null)).toBe(false);
    expect(isLanguageCode(42)).toBe(false);
  });

  it("returns the right accent keys per language", () => {
    expect(accentKeysFor("es")).toContain("ñ");
    expect(accentKeysFor("de")).toContain("ß");
    expect(accentKeysFor("fr")).toContain("ç");
    expect(accentKeysFor("en")).not.toContain("ñ");
    expect(accentKeysFor("ko")).toEqual([]);
  });

  it("falls back to Spanish metadata for unknown codes", () => {
    expect(getLanguageMeta("xx").code).toBe("es");
    expect(getLanguageMeta(undefined).code).toBe("es");
  });
});
