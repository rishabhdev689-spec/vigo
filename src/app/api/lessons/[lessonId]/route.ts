import { NextResponse } from "next/server";
import { asc, eq, inArray, sql } from "drizzle-orm";
import {
  exercises,
  lessons,
  units,
  userLessonProgress,
  users,
} from "@/db/schema";
import { DEMO_USER_ID, getOrCreateDemoUser, withDb } from "@/lib/user";
import { asInt, clampInt, jsonError, readJson } from "@/lib/http";
import {
  MAX_STARS,
  computeStreak,
  firstCompletionReward,
  progressId,
  toDateKey,
} from "@/lib/game";
import { computeLearningPath, nextLessonInUnit, sortLessons } from "@/lib/lesson-path";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ lessonId: string }> };

export async function GET(_req: Request, { params }: RouteContext) {
  return withDb(async (db) => {
    try {
      const { lessonId } = await params;

      const lessonRows = await db.select().from(lessons).where(eq(lessons.id, lessonId)).limit(1);
      if (!lessonRows.length) {
        return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
      }
      const lesson = lessonRows[0];

      const unitRows = await db.select().from(units).where(eq(units.id, lesson.unitId)).limit(1);
      const unit = unitRows[0] ?? null;

      const exerciseList = await db
        .select()
        .from(exercises)
        .where(eq(exercises.lessonId, lessonId))
        .orderBy(asc(exercises.orderIndex));

      return NextResponse.json({
        lesson,
        unit,
        exercises: exerciseList,
      });
    } catch (error) {
      return jsonError(error);
    }
  });
}

/**
 * Record a lesson completion.
 *
 * - Only the FIRST completion awards XP/gems and can advance the streak; repeat
 *   calls are idempotent (previously every POST farmed XP/gems without limit).
 * - The lesson must currently be unlocked for the user; completing a locked
 *   lesson via a direct API call is rejected.
 * - `stars` is clamped to 1..3 and `heartsLost` to 0..5. Hearts are decremented
 *   by /api/hearts as mistakes happen — this route does not touch hearts.
 */
export async function POST(req: Request, { params }: RouteContext) {
  return withDb(async (db) => {
    try {
      const { lessonId } = await params;
      const body = await readJson(req);
      const stars = clampInt(asInt(body.stars, MAX_STARS), 1, MAX_STARS);
      const heartsLost = clampInt(asInt(body.heartsLost, 0), 0, 5);

      const lessonRows = await db.select().from(lessons).where(eq(lessons.id, lessonId)).limit(1);
      if (!lessonRows.length) {
        return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
      }
      const lesson = lessonRows[0];

      const lessonUnitRows = await db
        .select()
        .from(units)
        .where(eq(units.id, lesson.unitId))
        .limit(1);
      if (!lessonUnitRows.length) {
        return NextResponse.json({ error: "Unit not found for lesson" }, { status: 404 });
      }
      const lessonUnit = lessonUnitRows[0];

      const user = await getOrCreateDemoUser(db);

      // Verify the lesson is currently unlocked for the user.
      const languageUnits = await db
        .select()
        .from(units)
        .where(eq(units.languageCode, lessonUnit.languageCode));
      const unitIds = languageUnits.map((u) => u.id);
      const languageLessons = unitIds.length
        ? await db
            .select()
            .from(lessons)
            .where(inArray(lessons.unitId, unitIds))
            .orderBy(asc(lessons.lessonNumber))
        : [];
      const progressRows = await db
        .select({
          lessonId: userLessonProgress.lessonId,
          status: userLessonProgress.status,
          stars: userLessonProgress.stars,
        })
        .from(userLessonProgress)
        .where(eq(userLessonProgress.userId, DEMO_USER_ID));

      const path = computeLearningPath(languageUnits, languageLessons, progressRows);
      const pathLesson = path.flatMap((u) => u.lessons).find((l) => l.id === lessonId);
      if (!pathLesson) {
        return NextResponse.json({ error: "Lesson not found in learning path" }, { status: 404 });
      }

      const existingProgress = progressRows.find((p) => p.lessonId === lessonId);
      const alreadyCompleted = existingProgress?.status === "completed";

      if (pathLesson.status === "locked") {
        return NextResponse.json(
          { error: "This lesson is locked. Complete the previous lesson first." },
          { status: 403 }
        );
      }

      const nextLessonId = nextLessonInUnit(lesson, sortLessons(languageLessons));

      if (alreadyCompleted) {
        // Idempotent repeat: no rewards, keep the stars already recorded.
        return NextResponse.json({
          success: true,
          alreadyCompleted: true,
          xpGained: 0,
          gemsGained: 0,
          newStreak: user.streak,
          totalXp: user.xp,
          totalGems: user.gems,
          stars: existingProgress?.stars ?? stars,
          heartsLost,
          nextLessonId,
        });
      }

      // 1. Mark the lesson completed (deterministic id, upsert safe).
      const pid = progressId(DEMO_USER_ID, lessonId);
      await db
        .insert(userLessonProgress)
        .values({
          id: pid,
          userId: DEMO_USER_ID,
          lessonId,
          status: "completed",
          stars,
          completedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: userLessonProgress.id,
          set: {
            status: "completed",
            stars,
            completedAt: new Date(),
          },
        });

      // 2. Award XP/gems and advance the streak exactly once.
      const reward = firstCompletionReward(lesson.xpReward);
      const today = toDateKey();
      const streakResult = computeStreak(user.streak, user.lastStreakDate, today);

      const [updatedUser] = await db
        .update(users)
        .set({
          xp: sql`${users.xp} + ${reward.xp}`,
          gems: sql`${users.gems} + ${reward.gems}`,
          streak: streakResult.streak,
          lastStreakDate: today,
        })
        .where(eq(users.id, DEMO_USER_ID))
        .returning();

      // 3. Unlock the next lesson in the unit without downgrading an existing row.
      if (nextLessonId) {
        await db
          .insert(userLessonProgress)
          .values({
            id: progressId(DEMO_USER_ID, nextLessonId),
            userId: DEMO_USER_ID,
            lessonId: nextLessonId,
            status: "unlocked",
            stars: 0,
          })
          .onConflictDoNothing();
      }

      return NextResponse.json({
        success: true,
        alreadyCompleted: false,
        xpGained: reward.xp,
        gemsGained: reward.gems,
        newStreak: updatedUser?.streak ?? streakResult.streak,
        totalXp: updatedUser?.xp ?? user.xp + reward.xp,
        totalGems: updatedUser?.gems ?? user.gems + reward.gems,
        stars,
        heartsLost,
        nextLessonId,
      });
    } catch (error) {
      return jsonError(error);
    }
  });
}
