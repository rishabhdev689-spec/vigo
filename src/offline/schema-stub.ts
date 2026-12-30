/**
 * Minimal stand-in for `@/db/schema` when bundling the offline (Android) API.
 *
 * The real schema imports drizzle-orm/pg-core; the offline seed only needs the
 * table objects to carry their SQL table name and column references, so this
 * stub avoids bundling drizzle into the WebView bundle.
 */
const col = (name: string) => ({ name });

const table = (name: string, columns: string[]) => {
  const obj: Record<string | symbol, unknown> = {
    [Symbol.for("drizzle:Name")]: name,
  };
  for (const column of columns) obj[column] = col(column);
  return obj;
};

export const users = table("users", [
  "id",
  "name",
  "email",
  "avatar",
  "avatarUrl",
  "bio",
  "country",
  "learningGoal",
  "targetLanguage",
  "hearts",
  "maxHearts",
  "lastHeartRefill",
  "gems",
  "xp",
  "streak",
  "lastStreakDate",
  "soundEnabled",
  "dailyGoalXp",
  "league",
  "lastPracticeRewardDate",
  "createdAt",
]);

export const languages = table("languages", ["code", "name", "flag", "nativeName", "speechCode", "description"]);

export const units = table("units", [
  "id",
  "languageCode",
  "unitNumber",
  "title",
  "description",
  "color",
]);

export const lessons = table("lessons", [
  "id",
  "unitId",
  "lessonNumber",
  "title",
  "topic",
  "type",
  "xpReward",
  "icon",
]);

export const exercises = table("exercises", [
  "id",
  "lessonId",
  "orderIndex",
  "type",
  "skill",
  "prompt",
  "sourceText",
  "targetText",
  "audioText",
  "phonetic",
  "options",
  "pairs",
  "explanation",
]);

export const userLessonProgress = table("user_lesson_progress", [
  "id",
  "userId",
  "lessonId",
  "status",
  "stars",
  "completedAt",
]);

export const vocabulary = table("vocabulary", [
  "id",
  "userId",
  "languageCode",
  "term",
  "translation",
  "partOfSpeech",
  "example",
  "mastery",
  "lastReviewed",
]);

export const aiChatMessages = table("ai_chat_messages", [
  "id",
  "userId",
  "languageCode",
  "scenario",
  "role",
  "content",
  "correction",
  "audioText",
  "createdAt",
]);
