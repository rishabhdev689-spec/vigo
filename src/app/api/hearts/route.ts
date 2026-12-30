import { NextResponse } from "next/server";
import { and, eq, gte, lt, sql } from "drizzle-orm";
import { users } from "@/db/schema";
import { DEMO_USER_ID, getOrCreateDemoUser, withDb } from "@/lib/user";
import {
  GEM_REFILL_COST,
  PRACTICE_REFILL_XP_BONUS,
  applyHeartRefill,
  msUntilNextHeart,
  toDateKey,
} from "@/lib/game";
import { jsonError, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return withDb(async (db) => {
    try {
      const body = await readJson(req);
      const action = body.action; // 'lose' | 'practice_refill' | 'gem_refill'

      const user = await getOrCreateDemoUser(db);

      if (action === "lose") {
        const wasFull = user.hearts >= user.maxHearts;
        const newHearts = Math.max(0, user.hearts - 1);

        const [updated] = await db
          .update(users)
          .set({
            hearts: newHearts,
            // Start the 30-minute regeneration clock when dropping below max;
            // otherwise keep the existing anchor so progress isn't lost with each poll.
            ...(wasFull ? { lastHeartRefill: new Date() } : {}),
          })
          .where(eq(users.id, DEMO_USER_ID))
          .returning();

        const current = updated ?? { ...user, hearts: newHearts };
        return NextResponse.json({
          hearts: current.hearts,
          outOfHearts: current.hearts === 0,
          msUntilNextHeart: msUntilNextHeart(current),
        });
      }

      if (action === "practice_refill") {
        // One practice reward per local calendar day. Previously this endpoint
        // granted +1 heart and +10 XP on every POST, with no limit at all.
        const today = toDateKey();
        if (user.lastPracticeRewardDate === today) {
          return NextResponse.json(
            {
              error: "Today's practice heart has already been earned. Come back tomorrow!",
              code: "PRACTICE_REWARD_CLAIMED",
              hearts: user.hearts,
            },
            { status: 429 }
          );
        }

        const newHearts = Math.min(user.maxHearts, user.hearts + 1);

        const [updated] = await db
          .update(users)
          .set({
            hearts: newHearts,
            xp: sql`${users.xp} + ${PRACTICE_REFILL_XP_BONUS}`,
            lastPracticeRewardDate: today,
            ...(user.hearts >= user.maxHearts ? {} : { lastHeartRefill: new Date() }),
          })
          .where(eq(users.id, DEMO_USER_ID))
          .returning();

        const current = updated ?? { ...user, hearts: newHearts };
        return NextResponse.json({
          hearts: current.hearts,
          xp: current.xp,
          xpBonus: PRACTICE_REFILL_XP_BONUS,
          message:
            newHearts > user.hearts
              ? `You earned +1 heart and +${PRACTICE_REFILL_XP_BONUS} XP by practicing!`
              : `You earned +${PRACTICE_REFILL_XP_BONUS} XP by practicing! Your hearts are already full.`,
        });
      }

      if (action === "gem_refill") {
        if (user.hearts >= user.maxHearts) {
          return NextResponse.json(
            { error: "Hearts are already full", code: "HEARTS_FULL", hearts: user.hearts },
            { status: 400 }
          );
        }

        // Guarded update so two concurrent requests cannot both spend the gems.
        const [updated] = await db
          .update(users)
          .set({
            hearts: user.maxHearts,
            gems: sql`${users.gems} - ${GEM_REFILL_COST}`,
            lastHeartRefill: new Date(),
          })
          .where(
            and(
              eq(users.id, DEMO_USER_ID),
              gte(users.gems, GEM_REFILL_COST),
              lt(users.hearts, user.maxHearts)
            )
          )
          .returning();

        if (!updated) {
          return NextResponse.json(
            {
              error: `Not enough gems. You need ${GEM_REFILL_COST} gems to refill hearts.`,
              code: "NOT_ENOUGH_GEMS",
            },
            { status: 400 }
          );
        }

        return NextResponse.json({
          hearts: updated.hearts,
          gems: updated.gems,
          message: `All ${updated.maxHearts} hearts fully restored!`,
        });
      }

      return NextResponse.json(
        { error: "Invalid action", allowed: ["lose", "practice_refill", "gem_refill"] },
        { status: 400 }
      );
    } catch (error) {
      return jsonError(error);
    }
  });
}
