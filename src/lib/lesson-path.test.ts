import { describe, expect, it } from "vitest";
import {
  computeLearningPath,
  nextLessonInUnit,
  sortLessons,
  type PathLessonRow,
  type PathUnitRow,
  type ProgressRow,
} from "./lesson-path";

const unit = (id: string, languageCode: string, unitNumber: number): PathUnitRow => ({
  id,
  languageCode,
  unitNumber,
  title: `Unit ${unitNumber}`,
  description: "",
  color: "green",
});

const lesson = (id: string, unitId: string, lessonNumber: number): PathLessonRow => ({
  id,
  unitId,
  lessonNumber,
  title: id,
  topic: "greetings",
  type: "standard",
  xpReward: 15,
  icon: "book",
});

describe("sortLessons", () => {
  it("sorts by lesson number then id", () => {
    const rows = [lesson("l3", "u1", 3), lesson("b", "u1", 1), lesson("a", "u1", 1)];
    expect(sortLessons(rows).map((l) => l.id)).toEqual(["a", "b", "l3"]);
  });
});

describe("computeLearningPath", () => {
  const units = [unit("es_unit_2", "es", 2), unit("es_unit_1", "es", 1)];
  const lessons = [
    lesson("es_u2_l1", "es_unit_2", 1),
    lesson("es_u1_l1", "es_unit_1", 1),
    lesson("es_u1_l2", "es_unit_1", 2),
    lesson("es_u2_l2", "es_unit_2", 2),
  ];

  it("unlocks only the first lesson when there is no progress", () => {
    const path = computeLearningPath(units, lessons, []);
    const all = path.flatMap((u) => u.lessons);
    const statuses = Object.fromEntries(all.map((l) => [l.id, l.status]));
    expect(statuses).toEqual({
      es_u1_l1: "unlocked",
      es_u1_l2: "locked",
      es_u2_l1: "locked",
      es_u2_l2: "locked",
    });
    // Units are sorted by unitNumber even when passed out of order.
    expect(path.map((u) => u.id)).toEqual(["es_unit_1", "es_unit_2"]);
  });

  it("unlocks the next lesson after a completion, including across unit boundaries", () => {
    const progress: ProgressRow[] = [
      { lessonId: "es_u1_l1", status: "completed", stars: 3 },
      { lessonId: "es_u1_l2", status: "completed", stars: 2 },
    ];
    const path = computeLearningPath(units, lessons, progress);
    const all = path.flatMap((u) => u.lessons);
    const statuses = Object.fromEntries(all.map((l) => [l.id, l.status]));
    expect(statuses).toEqual({
      es_u1_l1: "completed",
      es_u1_l2: "completed",
      es_u2_l1: "unlocked",
      es_u2_l2: "locked",
    });
    expect(all.find((l) => l.id === "es_u1_l2")?.stars).toBe(2);
  });

  it("keeps a completed lesson accessible even if its predecessor is not completed (out-of-order API call)", () => {
    const progress: ProgressRow[] = [
      { lessonId: "es_u1_l1", status: "completed", stars: 3 },
      { lessonId: "es_u2_l2", status: "completed", stars: 1 },
    ];
    const path = computeLearningPath(units, lessons, progress);
    const all = path.flatMap((u) => u.lessons);
    const statuses = Object.fromEntries(all.map((l) => [l.id, l.status]));
    expect(statuses.es_u2_l2).toBe("completed");
    // The lesson after the completed one is unlocked based on the previous lesson only.
    expect(statuses.es_u1_l2).toBe("unlocked");
    expect(statuses.es_u2_l1).toBe("locked");
  });

  it("saturates stars to 0..3 and computes unit progress", () => {
    const progress: ProgressRow[] = [
      { lessonId: "es_u1_l1", status: "completed", stars: 99 },
      { lessonId: "es_u2_l1", status: "completed", stars: -1 },
    ];
    const path = computeLearningPath(units, lessons, progress);
    const u1 = path.find((u) => u.id === "es_unit_1")!;
    expect(u1.lessons[0].stars).toBe(3);
    expect(u1.completedCount).toBe(1);
    expect(u1.totalCount).toBe(2);
    expect(u1.progressPercent).toBe(50);

    const u2 = path.find((u) => u.id === "es_unit_2")!;
    expect(u2.lessons.find((l) => l.id === "es_u2_l1")?.stars).toBe(0);
  });

  it("handles units with no lessons", () => {
    const path = computeLearningPath([unit("empty", "es", 1)], [], []);
    expect(path[0].lessons).toEqual([]);
    expect(path[0].progressPercent).toBe(0);
  });

  it("gives 100% when every lesson is completed", () => {
    const progress: ProgressRow[] = lessons.map((l) => ({
      lessonId: l.id,
      status: "completed",
      stars: 2,
    }));
    const path = computeLearningPath(units, lessons, progress);
    expect(path.every((u) => u.progressPercent === 100)).toBe(true);
  });
});

describe("nextLessonInUnit", () => {
  it("returns the next lesson by number", () => {
    const l1 = lesson("es_u1_l1", "es_unit_1", 1);
    const rows = [lesson("es_u1_l3", "es_unit_1", 3), l1, lesson("es_u1_l2", "es_unit_1", 2)];
    expect(nextLessonInUnit(l1, rows)).toBe("es_u1_l2");
  });

  it("returns null for the last lesson in the unit", () => {
    const last = lesson("es_u1_l2", "es_unit_1", 2);
    const rows = [lesson("es_u1_l1", "es_unit_1", 1), last];
    expect(nextLessonInUnit(last, rows)).toBeNull();
  });
});
