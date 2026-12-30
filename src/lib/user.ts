import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { users } from "@/db/schema";

/**
 * The app is a single-user demo: every API route acts as this user. Override with
 * DEMO_USER_ID to start from a clean profile without wiping the database.
 */
export const DEMO_USER_ID = process.env.DEMO_USER_ID || "user_default";

export const DEFAULT_USER_VALUES = {
  name: "Alex Learner",
  avatar: "owl",
  bio: "Learning English one lesson at a time.",
  country: "India",
  learningGoal: "Speak English confidently at work and while travelling",
  // English is the default learning language (offered first in the picker).
  targetLanguage: "en",
  hearts: 5,
  maxHearts: 5,
  gems: 320,
  xp: 280,
  streak: 5,
  soundEnabled: true,
  dailyGoalXp: 50,
  league: "Sapphire League",
} as const;

export type Db = NonNullable<ReturnType<typeof getDb>>;

/** A route handler with a database instance. `withDb` handles the 503. */
export type DbHandler = (db: Db) => Promise<Response>;

/**
 * Run a route handler with a database connection.
 * - No DATABASE_URL → 503 with a clear message (never a crash).
 * - Any thrown error → logged + 500 JSON.
 */
export async function withDb(handler: DbHandler): Promise<Response> {
  const db = getDb();
  if (!db) {
    return NextResponse.json(
      {
        error: "Database is not configured",
        hint: "Set DATABASE_URL (see .env.example) and run `npm run db:push && npm run db:seed`.",
      },
      { status: 503 }
    );
  }
  try {
    return await handler(db);
  } catch (error) {
    console.error("API error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export function databaseNotConfigured(): boolean {
  return !isDatabaseConfigured();
}

/** Fetch the demo user, creating it on first access. */
export async function getOrCreateDemoUser(db: Db) {
  const existing = await db.select().from(users).where(eq(users.id, DEMO_USER_ID)).limit(1);
  if (existing.length > 0) {
    return existing[0];
  }

  const newUser = {
    id: DEMO_USER_ID,
    ...DEFAULT_USER_VALUES,
    lastStreakDate: null,
    lastHeartRefill: new Date(),
  };

  // onConflictDoNothing handles two parallel first requests racing to create the user.
  await db.insert(users).values(newUser).onConflictDoNothing();
  const created = await db.select().from(users).where(eq(users.id, DEMO_USER_ID)).limit(1);
  return created[0] ?? newUser;
}
