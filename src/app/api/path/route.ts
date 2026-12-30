import { NextResponse } from "next/server";
import { asc, eq, inArray } from "drizzle-orm";
import { lessons, units, userLessonProgress } from "@/db/schema";
import { DEMO_USER_ID, getOrCreateDemoUser, withDb } from "@/lib/user";
import { asLanguageCode, jsonError } from "@/lib/http";
import { computeLearningPath } from "@/lib/lesson-path";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return withDb(async (db) => {
    try {
      const { searchParams } = new URL(req.url);
      const languageParam = searchParams.get("language");

      let languageCode = languageParam ? asLanguageCode(languageParam, "es") : null;
      if (!languageCode) {
        const user = await getOrCreateDemoUser(db);
        languageCode = asLanguageCode(user.targetLanguage, "es");
      }

      const langUnits = await db
        .select()
        .from(units)
        .where(eq(units.languageCode, languageCode))
        .orderBy(asc(units.unitNumber));

      const unitIds = langUnits.map((u) => u.id);
      const langLessons =
        unitIds.length > 0
          ? await db
              .select()
              .from(lessons)
              .where(inArray(lessons.unitId, unitIds))
              .orderBy(asc(lessons.lessonNumber))
          : [];

      const progressList = await db
        .select({
          lessonId: userLessonProgress.lessonId,
          status: userLessonProgress.status,
          stars: userLessonProgress.stars,
        })
        .from(userLessonProgress)
        .where(eq(userLessonProgress.userId, DEMO_USER_ID));

      const structuredUnits = computeLearningPath(langUnits, langLessons, progressList);

      return NextResponse.json({
        languageCode,
        units: structuredUnits,
      });
    } catch (error) {
      return jsonError(error);
    }
  });
}
