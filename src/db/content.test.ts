import { describe, expect, it } from "vitest";
import {
  enExercises,
  enLessons,
  enUnits,
  ptExercises,
  ptLessons,
  ptUnits,
} from "./content-en-pt";
import {
  koExercises,
  koLessons,
  koUnits,
  zhExercises,
  zhLessons,
  zhUnits,
} from "./content-zh-ko";

interface ExtraLanguage {
  code: string;
  units: { id: string; languageCode: string }[];
  lessons: { id: string; unitId: string }[];
  exercises: {
    id: string;
    lessonId: string;
    orderIndex: number;
    type: string;
    targetText: string;
    options?: unknown;
    pairs?: { id: string; left: string; right: string }[];
  }[];
}

const EXTRA_LANGUAGES: ExtraLanguage[] = [
  { code: "en", units: enUnits, lessons: enLessons, exercises: enExercises },
  { code: "pt", units: ptUnits, lessons: ptLessons, exercises: ptExercises },
  { code: "zh", units: zhUnits, lessons: zhLessons, exercises: zhExercises },
  { code: "ko", units: koUnits, lessons: koLessons, exercises: koExercises },
];

const VALID_TYPES = [
  "word_bank",
  "translate_text",
  "listening",
  "speaking",
  "match_pairs",
  "fill_blank",
];

describe.each(EXTRA_LANGUAGES)("seed content: $code", (lang) => {
  const unitIds = new Set(lang.units.map((u) => u.id));
  const lessonIds = new Set(lang.lessons.map((l) => l.id));

  it("has units tagged with the right language code", () => {
    expect(lang.units.length).toBeGreaterThan(0);
    for (const unit of lang.units) {
      expect(unit.languageCode, unit.id).toBe(lang.code);
    }
  });

  it("has unique ids across units, lessons and exercises", () => {
    const ids = [...lang.units, ...lang.lessons, ...lang.exercises].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("only references existing units from lessons", () => {
    for (const lesson of lang.lessons) {
      expect(unitIds.has(lesson.unitId), lesson.id).toBe(true);
    }
  });

  it("only references existing lessons from exercises", () => {
    for (const ex of lang.exercises) {
      expect(lessonIds.has(ex.lessonId), ex.id).toBe(true);
    }
  });

  it("has at least one exercise per lesson", () => {
    for (const lesson of lang.lessons) {
      const count = lang.exercises.filter((e) => e.lessonId === lesson.id).length;
      expect(count, `exercises for ${lesson.id}`).toBeGreaterThan(0);
    }
  });

  it("uses valid exercise types", () => {
    for (const ex of lang.exercises) {
      expect(VALID_TYPES, ex.id).toContain(ex.type);
    }
  });

  it("has word-bank options that can build the whole target sentence", () => {
    const strip = (s: string) => s.replace(/[.,!?¿¡。，！？]/g, "").toLowerCase();
    const wordsOf = (s: string) => strip(s).split(/\s+/).filter(Boolean);

    for (const ex of lang.exercises.filter((e) => e.type === "word_bank")) {
      expect(Array.isArray(ex.options), ex.id).toBe(true);
      // Options may be single words or multi-word tiles ("Good morning,").
      // Every word of the target sentence must be available across the tiles.
      const available = new Map<string, number>();
      for (const option of ex.options as string[]) {
        for (const word of wordsOf(option)) {
          available.set(word, (available.get(word) ?? 0) + 1);
        }
      }
      for (const word of wordsOf(ex.targetText)) {
        const remaining = available.get(word) ?? 0;
        expect(remaining, `${ex.id}: target word "${word}" not available in options`).toBeGreaterThan(0);
        available.set(word, remaining - 1);
      }
      // There must also be at least one distractor tile so the exercise is a puzzle.
      const targetWords = new Set(wordsOf(ex.targetText));
      const tileWords = (ex.options as string[]).flatMap((o) => wordsOf(o));
      expect(
        tileWords.some((w) => !targetWords.has(w)),
        `${ex.id}: options have no distractor tiles`
      ).toBe(true);
    }
  });

  it("has unique pair ids and both sides for match_pairs exercises", () => {
    for (const ex of lang.exercises.filter((e) => e.type === "match_pairs")) {
      expect(Array.isArray(ex.pairs), ex.id).toBe(true);
      const pairs = ex.pairs ?? [];
      expect(pairs.length, ex.id).toBeGreaterThanOrEqual(3);
      expect(new Set(pairs.map((p) => p.id)).size, ex.id).toBe(pairs.length);
      for (const p of pairs) {
        expect(p.left.length).toBeGreaterThan(0);
        expect(p.right.length).toBeGreaterThan(0);
      }
    }
  });

  it("has a non-empty targetText for every exercise", () => {
    for (const ex of lang.exercises) {
      expect(ex.targetText.trim().length, ex.id).toBeGreaterThan(0);
    }
  });
});

describe("English track specifics", () => {
  it("asks learners to type English sentences (targetText is English)", () => {
    const typing = enExercises.filter((e) => e.type === "translate_text" || e.type === "fill_blank");
    expect(typing.length).toBeGreaterThan(0);
    for (const ex of typing) {
      expect(ex.targetText, ex.id).toMatch(/[A-Za-z]/);
    }
  });

  it("includes speaking, listening, match_pairs and word_bank exercises", () => {
    const types = new Set(enExercises.map((e) => e.type));
    for (const type of ["word_bank", "match_pairs", "speaking", "listening", "translate_text"]) {
      expect(types.has(type), `English track is missing ${type}`).toBe(true);
    }
  });
});

describe("exercise ordering", () => {
  it.each(EXTRA_LANGUAGES)("$code lessons have strictly increasing orderIndex per lesson", (lang) => {
    const byLesson = new Map<string, number[]>();
    for (const ex of lang.exercises) {
      const list = byLesson.get(ex.lessonId) ?? [];
      list.push(ex.orderIndex);
      byLesson.set(ex.lessonId, list);
    }
    for (const [lessonId, indexes] of byLesson) {
      const sorted = [...indexes].sort((a, b) => a - b);
      expect(indexes, lessonId).toEqual(sorted);
      expect(new Set(indexes).size, lessonId).toBe(indexes.length);
    }
  });
});

describe("English track is the default learning language", () => {
  it("has a complete beginner course (4 units, 8 lessons) with all exercise skills", async () => {
    const { enUnits, enLessons, enExercises } = await import("./content-en-pt");
    const { enExtraUnits, enExtraLessons, enExtraExercises } = await import("./content-en-extra");
    const units = [...enUnits, ...enExtraUnits];
    const lessons = [...enLessons, ...enExtraLessons];
    const exercises = [...enExercises, ...enExtraExercises];
    expect(units.length).toBeGreaterThanOrEqual(4);
    expect(lessons.length).toBeGreaterThanOrEqual(8);
    expect(exercises.length).toBeGreaterThanOrEqual(18);
    // Unit contents must be conflict-free once merged with the extra units.
    expect(new Set(units.map((u) => u.id)).size).toBe(units.length);
    expect(new Set(lessons.map((l) => l.id)).size).toBe(lessons.length);
    expect(new Set(exercises.map((e) => e.id)).size).toBe(exercises.length);
    const skills = new Set(exercises.map((e) => e.skill));
    for (const skill of ["reading", "writing", "listening", "speaking"]) {
      expect(skills.has(skill), `missing skill ${skill}`).toBe(true);
    }
  });

  it("asks beginners to produce English, with English target sentences", async () => {
    const { enExercises } = await import("./content-en-pt");
    const { enExtraExercises } = await import("./content-en-extra");
    for (const ex of [...enExercises, ...enExtraExercises]) {
      // Every typed/speaking target is plain English: ASCII plus the pound sign.
      // (Explanations may contain loanwords like "cafés", so they are not checked.)
      expect(ex.targetText, ex.id).toMatch(/^[\x20-\x7E£]+$/);
    }
  });
});
