/**
 * Pure learning-path state machine.
 *
 * Rules:
 * - Lessons are ordered by unit number, then lesson number, across the language.
 * - The very first lesson is always unlocked.
 * - A lesson is unlocked when the previous lesson in that order is completed
 *   (a completed lesson unlocks the next lesson, even across unit boundaries).
 * - Everything else is locked.
 * - Progress rows can never lock a lesson that should be unlocked, and an
 *   out-of-order completion never leaves a later lesson permanently locked.
 */

export interface PathUnitRow {
  id: string;
  languageCode: string;
  unitNumber: number;
  title: string;
  description: string;
  color: string;
}

export interface PathLessonRow {
  id: string;
  unitId: string;
  lessonNumber: number;
  title: string;
  topic: string;
  type: string;
  xpReward: number;
  icon: string;
}

export interface ProgressRow {
  lessonId: string;
  status: string;
  stars: number;
}

export type LessonStatus = "locked" | "unlocked" | "completed";

export interface PathLesson extends PathLessonRow {
  status: LessonStatus;
  stars: number;
}

export interface PathUnit extends PathUnitRow {
  lessons: PathLesson[];
  progressPercent: number;
  completedCount: number;
  totalCount: number;
}

export function sortLessons(lessons: PathLessonRow[]): PathLessonRow[] {
  return [...lessons].sort((a, b) => a.lessonNumber - b.lessonNumber || a.id.localeCompare(b.id));
}

export function computeLearningPath(
  units: PathUnitRow[],
  lessons: PathLessonRow[],
  progress: ProgressRow[]
): PathUnit[] {
  const sortedUnits = [...units].sort(
    (a, b) => a.unitNumber - b.unitNumber || a.id.localeCompare(b.id)
  );
  const progressMap = new Map<string, ProgressRow>();
  for (const row of progress) progressMap.set(row.lessonId, row);

  const lessonsByUnit = new Map<string, PathLessonRow[]>();
  for (const lesson of lessons) {
    const list = lessonsByUnit.get(lesson.unitId);
    if (list) list.push(lesson);
    else lessonsByUnit.set(lesson.unitId, [lesson]);
  }

  const unlockedIds = computeUnlockedLessonIds(sortedUnits, lessonsByUnit, progressMap);

  return sortedUnits.map((unit) => {
    const unitLessons = sortLessons(lessonsByUnit.get(unit.id) ?? []).map((lesson) => {
      const prog = progressMap.get(lesson.id);
      const completed = prog?.status === "completed";
      const unlocked = unlockedIds.has(lesson.id);
      const status: LessonStatus = completed ? "completed" : unlocked ? "unlocked" : "locked";
      const stars = completed ? Math.min(3, Math.max(0, prog?.stars ?? 0)) : 0;
      return { ...lesson, status, stars };
    });

    const completedCount = unitLessons.filter((l) => l.status === "completed").length;
    const totalCount = unitLessons.length;
    const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    return { ...unit, lessons: unitLessons, progressPercent, completedCount, totalCount };
  });
}

function computeUnlockedLessonIds(
  sortedUnits: PathUnitRow[],
  lessonsByUnit: Map<string, PathLessonRow[]>,
  progressMap: Map<string, ProgressRow>
): Set<string> {
  const unlocked = new Set<string>();
  const ordered = sortedUnits.flatMap((unit) => sortLessons(lessonsByUnit.get(unit.id) ?? []));

  ordered.forEach((lesson, index) => {
    const prog = progressMap.get(lesson.id);
    // Completed and previously-unlocked rows always stay accessible,
    // and the very first lesson of the language is always unlocked.
    if (index === 0 || prog?.status === "completed" || prog?.status === "unlocked") {
      unlocked.add(lesson.id);
    }
    // Completing a lesson unlocks the next one in the language, even across units.
    if (index > 0 && progressMap.get(ordered[index - 1].id)?.status === "completed") {
      unlocked.add(lesson.id);
    }
  });

  return unlocked;
}

/** Next lesson id after the given lesson in the same unit (used to seed "unlocked" rows). */
export function nextLessonInUnit(
  lesson: { id: string; unitId: string },
  lessons: PathLessonRow[]
): string | null {
  const siblings = sortLessons(lessons.filter((l) => l.unitId === lesson.unitId));
  const index = siblings.findIndex((l) => l.id === lesson.id);
  if (index < 0 || index >= siblings.length - 1) return null;
  return siblings[index + 1].id;
}
