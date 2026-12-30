import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { users } from "@/db/schema";
import { DEMO_USER_ID, getOrCreateDemoUser, withDb } from "@/lib/user";
import { applyHeartRefill, msUntilNextHeart } from "@/lib/game";
import {
  asBoolean,
  asInt,
  asLanguageCode,
  clampInt,
  jsonError,
  readJson,
} from "@/lib/http";
import { sanitizeProfileFields } from "@/lib/profile";

export const dynamic = "force-dynamic";

export async function GET() {
  return withDb(async (db) => {
    try {
      const user = await getOrCreateDemoUser(db);

      // Regenerate hearts lazily: 1 heart per 30 minutes while below max.
      const refill = applyHeartRefill({
        hearts: user.hearts,
        maxHearts: user.maxHearts,
        lastHeartRefill: user.lastHeartRefill,
      });

      let current = user;
      if (refill.heartsAdded > 0) {
        const [updated] = await db
          .update(users)
          .set({ hearts: refill.hearts, lastHeartRefill: refill.lastHeartRefill })
          .where(eq(users.id, DEMO_USER_ID))
          .returning();
        if (updated) current = updated;
      }

      return NextResponse.json({
        ...current,
        msUntilNextHeart: msUntilNextHeart(current),
      });
    } catch (error) {
      return jsonError(error);
    }
  });
}

/**
 * Client-settable profile fields.
 *
 * Profile ("pofile") details: name, email, avatar, avatarUrl (uploaded photo),
 * bio, country, learningGoal.
 * Learning preferences: targetLanguage, soundEnabled, dailyGoalXp.
 *
 * Deliberately NOT settable: hearts, gems, xp, streak, maxHearts, league.
 * Those are game economy values owned by the server (heart loss, lesson
 * completion and leaderboard routes) — letting a client PATCH them made the
 * whole economy editable from the browser console.
 */
export const ALLOWED_PROFILE_FIELDS = [
  "name",
  "email",
  "avatar",
  "avatarUrl",
  "bio",
  "country",
  "learningGoal",
  "targetLanguage",
  "soundEnabled",
  "dailyGoalXp",
] as const;

export async function PATCH(req: Request) {
  return withDb(async (db) => {
    try {
      const body = await readJson(req);
      const updateData: Partial<typeof users.$inferInsert> = {};

      if (
        body.name !== undefined ||
        body.email !== undefined ||
        body.avatar !== undefined ||
        body.avatarUrl !== undefined ||
        body.bio !== undefined ||
        body.country !== undefined ||
        body.learningGoal !== undefined
      ) {
        const profile = sanitizeProfileFields(body);
        if (!profile.ok) {
          return NextResponse.json({ error: profile.error }, { status: 400 });
        }
        Object.assign(updateData, profile.fields);
      }

      if (body.targetLanguage !== undefined) {
        updateData.targetLanguage = asLanguageCode(body.targetLanguage, "es");
      }
      if (body.soundEnabled !== undefined) {
        updateData.soundEnabled = asBoolean(body.soundEnabled, true);
      }
      if (body.dailyGoalXp !== undefined) {
        updateData.dailyGoalXp = clampInt(asInt(body.dailyGoalXp, 50), 10, 1000);
      }

      if (Object.keys(updateData).length === 0) {
        return NextResponse.json(
          {
            error: "No updatable fields provided",
            allowed: ALLOWED_PROFILE_FIELDS,
          },
          { status: 400 }
        );
      }

      await getOrCreateDemoUser(db);
      const [updated] = await db
        .update(users)
        .set(updateData)
        .where(eq(users.id, DEMO_USER_ID))
        .returning();

      return NextResponse.json(updated);
    } catch (error) {
      return jsonError(error);
    }
  });
}
