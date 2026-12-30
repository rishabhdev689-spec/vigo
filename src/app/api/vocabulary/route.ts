import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { vocabulary } from "@/db/schema";
import { DEMO_USER_ID, withDb } from "@/lib/user";
import { asLanguageCode, asString, jsonError, readJson } from "@/lib/http";
import { nextMastery, vocabId } from "@/lib/game";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return withDb(async (db) => {
    try {
      const { searchParams } = new URL(req.url);
      const languageCode = asLanguageCode(searchParams.get("language"), "es");

      const list = await db
        .select()
        .from(vocabulary)
        .where(
          and(eq(vocabulary.userId, DEMO_USER_ID), eq(vocabulary.languageCode, languageCode))
        )
        .orderBy(desc(vocabulary.lastReviewed));

      return NextResponse.json(list);
    } catch (error) {
      return jsonError(error);
    }
  });
}

export async function POST(req: Request) {
  return withDb(async (db) => {
    try {
      const body = await readJson(req);
      const id = asString(body.id);
      const term = asString(body.term).trim();
      const translation = asString(body.translation).trim();
      const partOfSpeech = asString(body.partOfSpeech, "phrase").trim() || "phrase";
      const example = asString(body.example).trim();
      const languageCode = asLanguageCode(body.languageCode, "es");

      // Review an existing entry: bump mastery (capped at 5) and refresh lastReviewed.
      if (id) {
        const current = await db
          .select()
          .from(vocabulary)
          .where(and(eq(vocabulary.id, id), eq(vocabulary.userId, DEMO_USER_ID)))
          .limit(1);
        if (!current.length) {
          return NextResponse.json({ error: "Word not found" }, { status: 404 });
        }
        const mastery = nextMastery(current[0].mastery);
        await db
          .update(vocabulary)
          .set({ mastery, lastReviewed: new Date() })
          .where(eq(vocabulary.id, id));
        return NextResponse.json({ success: true, mastery });
      }

      if (!term || !translation) {
        return NextResponse.json(
          { error: "Term and translation are required" },
          { status: 400 }
        );
      }
      if (term.length > 200 || translation.length > 200) {
        return NextResponse.json({ error: "Term and translation must be under 200 chars" }, { status: 400 });
      }

      // Deterministic id + upsert: adding the same term twice refreshes the entry
      // instead of creating duplicates or colliding on Date.now() ids.
      const newId = vocabId(DEMO_USER_ID, languageCode, term);
      const now = new Date();
      const [saved] = await db
        .insert(vocabulary)
        .values({
          id: newId,
          userId: DEMO_USER_ID,
          languageCode,
          term,
          translation,
          partOfSpeech,
          example,
          mastery: 1,
          lastReviewed: now,
        })
        .onConflictDoUpdate({
          target: vocabulary.id,
          set: { translation, partOfSpeech, example, lastReviewed: now },
        })
        .returning();

      return NextResponse.json(saved, { status: 201 });
    } catch (error) {
      return jsonError(error);
    }
  });
}
