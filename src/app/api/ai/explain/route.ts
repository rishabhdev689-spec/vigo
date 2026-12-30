import { NextResponse } from "next/server";
import { getExerciseExplanation } from "@/lib/ai-assistant";
import { asLanguageCode, asString, jsonError, readJson } from "@/lib/http";

export async function POST(req: Request) {
  try {
    const body = await readJson(req);
    const prompt = asString(body.prompt);
    const sourceText = asString(body.sourceText);
    const targetText = asString(body.targetText);
    const userAnswer = asString(body.userAnswer);
    const languageCode = asLanguageCode(body.languageCode, "es");

    if (!targetText) {
      return NextResponse.json(
        { error: "targetText is required (the expected answer)" },
        { status: 400 }
      );
    }

    const explanation = await getExerciseExplanation(
      prompt,
      sourceText,
      targetText,
      userAnswer,
      languageCode
    );

    return NextResponse.json(explanation);
  } catch (error) {
    return jsonError(error);
  }
}
