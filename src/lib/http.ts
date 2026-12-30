import { NextResponse } from "next/server";
import { isLanguageCode, type LanguageCode } from "@/lib/languages";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export function badRequest(message: string): HttpError {
  return new HttpError(400, message);
}

export function notFound(message: string): HttpError {
  return new HttpError(404, message);
}

/** Parse JSON body, never throwing: returns {} on empty/invalid body. */
export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    if (body && typeof body === "object" && !Array.isArray(body)) {
      return body as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

export function jsonError(error: unknown) {
  if (error instanceof HttpError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error("Unhandled API error:", error);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

export function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function asInt(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

export function clampInt(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

export function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export type { LanguageCode };
export { LANGUAGE_CODES } from "@/lib/languages";

export function asLanguageCode(value: unknown, fallback: LanguageCode = "es"): LanguageCode {
  return isLanguageCode(value) ? value : fallback;
}

export const EXERCISE_SKILLS = ["speaking", "listening", "reading", "writing", "all"] as const;
export type ExerciseSkill = (typeof EXERCISE_SKILLS)[number];

export function asSkill(value: unknown, fallback: ExerciseSkill = "all"): ExerciseSkill {
  return typeof value === "string" && (EXERCISE_SKILLS as readonly string[]).includes(value)
    ? (value as ExerciseSkill)
    : fallback;
}

export const AI_SCENARIOS = [
  "cafe_order",
  "hotel_checkin",
  "speaking_coach",
  "grammar_doctor",
  "free_chat",
] as const;
export type AiScenario = (typeof AI_SCENARIOS)[number];

export function asScenario(value: unknown, fallback: AiScenario = "free_chat"): AiScenario {
  return typeof value === "string" && (AI_SCENARIOS as readonly string[]).includes(value)
    ? (value as AiScenario)
    : fallback;
}
