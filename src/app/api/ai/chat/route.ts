import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq } from "drizzle-orm";
import { aiChatMessages } from "@/db/schema";
import { getAIChatResponse } from "@/lib/ai-assistant";
import { DEMO_USER_ID, withDb } from "@/lib/user";
import { asLanguageCode, asScenario, jsonError, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

const HISTORY_LIMIT = 30;

export async function GET(req: Request) {
  return withDb(async (db) => {
    try {
      const { searchParams } = new URL(req.url);
      const scenario = asScenario(searchParams.get("scenario"), "free_chat");
      const languageCode = asLanguageCode(searchParams.get("language"), "es");

      // Take the most RECENT messages, then present them oldest-first.
      const recent = await db
        .select()
        .from(aiChatMessages)
        .where(
          and(
            eq(aiChatMessages.userId, DEMO_USER_ID),
            eq(aiChatMessages.languageCode, languageCode),
            eq(aiChatMessages.scenario, scenario)
          )
        )
        .orderBy(desc(aiChatMessages.createdAt))
        .limit(HISTORY_LIMIT);

      return NextResponse.json(recent.reverse());
    } catch (error) {
      return jsonError(error);
    }
  });
}

export async function POST(req: Request) {
  return withDb(async (db) => {
    try {
      const body = await readJson(req);
      const message = typeof body.message === "string" ? body.message.trim() : "";
      const scenario = asScenario(body.scenario, "free_chat");
      const languageCode = asLanguageCode(body.languageCode, "es");

      if (!message) {
        return NextResponse.json({ error: "Message is required" }, { status: 400 });
      }
      if (message.length > 2000) {
        return NextResponse.json({ error: "Message is too long (max 2000 chars)" }, { status: 400 });
      }

      // 1. Save user message (UUID ids: Date.now() collided under concurrent sends).
      const userMsgId = `msg_user_${randomUUID()}`;
      await db.insert(aiChatMessages).values({
        id: userMsgId,
        userId: DEMO_USER_ID,
        languageCode,
        scenario,
        role: "user",
        content: message,
        audioText: message,
        createdAt: new Date(),
      });

      // 2. Generate AI response.
      const aiResp = await getAIChatResponse(message, languageCode, scenario);

      // 3. Save assistant message.
      const assistantMsgId = `msg_asst_${randomUUID()}`;
      await db.insert(aiChatMessages).values({
        id: assistantMsgId,
        userId: DEMO_USER_ID,
        languageCode,
        scenario,
        role: "assistant",
        content: aiResp.reply,
        correction: aiResp.correction,
        audioText: aiResp.audioText,
        createdAt: new Date(),
      });

      return NextResponse.json({
        id: assistantMsgId,
        userMessageId: userMsgId,
        reply: aiResp.reply,
        audioText: aiResp.audioText,
        correction: aiResp.correction,
        suggestedReplies: aiResp.suggestedReplies,
      });
    } catch (error) {
      return jsonError(error);
    }
  });
}
