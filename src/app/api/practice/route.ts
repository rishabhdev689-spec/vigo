import { NextResponse } from "next/server";
import { asc, eq, inArray } from "drizzle-orm";
import { exercises, lessons, units } from "@/db/schema";
import { withDb } from "@/lib/user";
import { asLanguageCode, asSkill, jsonError } from "@/lib/http";
import { shuffle } from "@/lib/answer";

export const dynamic = "force-dynamic";

const MAX_PRACTICE_EXERCISES = 8;

export async function GET(req: Request) {
  return withDb(async (db) => {
    try {
      const { searchParams } = new URL(req.url);
      const skill = asSkill(searchParams.get("skill"), "all");
      const languageCode = asLanguageCode(searchParams.get("language"), "es");

      const langUnits = await db
        .select({ id: units.id })
        .from(units)
        .where(eq(units.languageCode, languageCode));
      const unitIds = langUnits.map((u) => u.id);
      if (unitIds.length === 0) {
        return NextResponse.json({ skill, language: languageCode, count: 0, exercises: [] });
      }

      const langLessons = await db
        .select({ id: lessons.id })
        .from(lessons)
        .where(inArray(lessons.unitId, unitIds))
        .orderBy(asc(lessons.lessonNumber));
      const lessonIds = langLessons.map((l) => l.id);
      if (lessonIds.length === 0) {
        return NextResponse.json({ skill, language: languageCode, count: 0, exercises: [] });
      }

      const languageExercises = await db
        .select()
        .from(exercises)
        .where(inArray(exercises.lessonId, lessonIds))
        .orderBy(asc(exercises.orderIndex));

      // Never fall back to exercises from another language: an empty result is
      // better than drilling the wrong language.
      const filtered =
        skill === "all"
          ? languageExercises
          : languageExercises.filter((e) => e.skill === skill || e.type === skill);

      const picked = shuffle(filtered).slice(0, MAX_PRACTICE_EXERCISES);

      return NextResponse.json({
        skill,
        language: languageCode,
        count: picked.length,
        exercises: picked,
      });
    } catch (error) {
      return jsonError(error);
    }
  });
}
