/**
 * Canonical list of languages supported by the app. Used for request validation
 * (src/lib/http.ts), the AI assistant and shared UI metadata.
 */
export const LANGUAGE_CODES = ["en", "es", "fr", "ja", "de", "it", "pt", "zh", "ko"] as const;
export type LanguageCode = (typeof LANGUAGE_CODES)[number];

export interface LanguageMeta {
  code: LanguageCode;
  name: string;
  flag: string;
  nativeName: string;
  speechCode: string;
  /** Accent/special characters offered as shortcut keys in typing exercises. */
  accentKeys: string[];
  /** English name of the language as the target of learning. */
  label: string;
}

export const LANGUAGE_META: Record<LanguageCode, LanguageMeta> = {
  en: {
    code: "en",
    name: "English",
    flag: "🇬🇧",
    nativeName: "English",
    speechCode: "en-GB",
    accentKeys: ["'", "’", "-"],
    label: "English",
  },
  es: {
    code: "es",
    name: "Spanish",
    flag: "🇪🇸",
    nativeName: "Español",
    speechCode: "es-ES",
    accentKeys: ["á", "é", "í", "ó", "ú", "ñ", "¿", "¡"],
    label: "Spanish",
  },
  fr: {
    code: "fr",
    name: "French",
    flag: "🇫🇷",
    nativeName: "Français",
    speechCode: "fr-FR",
    accentKeys: ["é", "è", "ê", "ç", "à", "œ", "’"],
    label: "French",
  },
  ja: {
    code: "ja",
    name: "Japanese",
    flag: "🇯🇵",
    nativeName: "日本語",
    speechCode: "ja-JP",
    accentKeys: ["ー", "っ", "ゃ", "ゅ", "ょ", "。", "、"],
    label: "Japanese",
  },
  de: {
    code: "de",
    name: "German",
    flag: "🇩🇪",
    nativeName: "Deutsch",
    speechCode: "de-DE",
    accentKeys: ["ä", "ö", "ü", "ß"],
    label: "German",
  },
  it: {
    code: "it",
    name: "Italian",
    flag: "🇮🇹",
    nativeName: "Italiano",
    speechCode: "it-IT",
    accentKeys: ["à", "è", "é", "ì", "ò", "ù"],
    label: "Italian",
  },
  pt: {
    code: "pt",
    name: "Portuguese",
    flag: "🇧🇷",
    nativeName: "Português",
    speechCode: "pt-BR",
    accentKeys: ["á", "â", "ã", "é", "ê", "í", "ó", "ô", "õ", "ú", "ç"],
    label: "Portuguese",
  },
  zh: {
    code: "zh",
    name: "Chinese",
    flag: "🇨🇳",
    nativeName: "中文",
    speechCode: "zh-CN",
    accentKeys: ["。", "，", "？", "！"],
    label: "Chinese (Mandarin)",
  },
  ko: {
    code: "ko",
    name: "Korean",
    flag: "🇰🇷",
    nativeName: "한국어",
    speechCode: "ko-KR",
    accentKeys: [],
    label: "Korean",
  },
};

export function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === "string" && (LANGUAGE_CODES as readonly string[]).includes(value);
}

export function getLanguageMeta(code: string | null | undefined): LanguageMeta {
  return isLanguageCode(code) ? LANGUAGE_META[code] : LANGUAGE_META.es;
}

export function accentKeysFor(languageCode: string | null | undefined): string[] {
  return getLanguageMeta(languageCode).accentKeys;
}
