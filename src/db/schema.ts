import { pgTable, text, integer, boolean, timestamp, jsonb, index, uniqueIndex } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull().default("Language Learner"),
  email: text("email"),
  avatar: text("avatar").default("owl"),
  // Profile ("pofile") details — editable from the Profile/About tab.
  avatarUrl: text("avatar_url"), // data URL of an uploaded profile photo (or null)
  bio: text("bio").notNull().default(""),
  country: text("country").notNull().default(""),
  learningGoal: text("learning_goal").notNull().default(""),
  targetLanguage: text("target_language").notNull().default("es"),
  hearts: integer("hearts").notNull().default(5),
  maxHearts: integer("max_hearts").notNull().default(5),
  lastHeartRefill: timestamp("last_heart_refill").defaultNow(),
  gems: integer("gems").notNull().default(250),
  xp: integer("xp").notNull().default(120),
  streak: integer("streak").notNull().default(4),
  lastStreakDate: text("last_streak_date"),
  soundEnabled: boolean("sound_enabled").notNull().default(true),
  dailyGoalXp: integer("daily_goal_xp").notNull().default(50),
  league: text("league").notNull().default("Silver League"),
  // ISO date (YYYY-MM-DD) of the last day the user claimed a practice heart.
  // Used to rate-limit practice_refill to once per day.
  lastPracticeRewardDate: text("last_practice_reward_date"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const languages = pgTable("languages", {
  code: text("code").primaryKey(), // 'es', 'fr', 'ja', 'de', 'it'
  name: text("name").notNull(),
  flag: text("flag").notNull(),
  nativeName: text("native_name").notNull(),
  speechCode: text("speech_code").notNull(),
  description: text("description").notNull(),
});

export const units = pgTable(
  "units",
  {
    id: text("id").primaryKey(),
    languageCode: text("language_code").notNull(),
    unitNumber: integer("unit_number").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    color: text("color").notNull().default("green"), // green, purple, blue, amber, rose
  },
  (table) => [index("units_language_code_idx").on(table.languageCode)]
);

export const lessons = pgTable(
  "lessons",
  {
    id: text("id").primaryKey(),
    unitId: text("unit_id").notNull(),
    lessonNumber: integer("lesson_number").notNull(),
    title: text("title").notNull(),
    topic: text("topic").notNull(),
    type: text("type").notNull().default("standard"), // standard, speaking, listening, reading, checkpoint
    xpReward: integer("xp_reward").notNull().default(15),
    icon: text("icon").notNull().default("book"), // book, coffee, mic, headphones, compass, trophy, flame, star
  },
  (table) => [index("lessons_unit_id_idx").on(table.unitId)]
);

export const exercises = pgTable(
  "exercises",
  {
    id: text("id").primaryKey(),
    lessonId: text("lesson_id").notNull(),
    orderIndex: integer("order_index").notNull(),
    type: text("type").notNull(), // 'word_bank', 'translate_text', 'listening', 'speaking', 'match_pairs', 'fill_blank'
    skill: text("skill").notNull(), // 'reading', 'writing', 'listening', 'speaking'
    prompt: text("prompt").notNull(),
    sourceText: text("source_text").notNull(),
    targetText: text("target_text").notNull(),
    audioText: text("audio_text"),
    phonetic: text("phonetic"),
    options: jsonb("options"), // Array of string options or tokens
    pairs: jsonb("pairs"), // For match pairs: [{ id: 1, left: 'hola', right: 'hello' }, ...]
    explanation: text("explanation"),
  },
  (table) => [index("exercises_lesson_id_idx").on(table.lessonId)]
);

export const userLessonProgress = pgTable(
  "user_lesson_progress",
  {
    // Deterministic id so progress rows are stable across seeds and writes:
    // progressId("user_default", "es_u1_l1") -> "progress:user_default:es_u1_l1"
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    lessonId: text("lesson_id").notNull(),
    status: text("status").notNull().default("locked"), // 'locked', 'unlocked', 'completed'
    stars: integer("stars").notNull().default(0), // 0 to 3
    completedAt: timestamp("completed_at"),
  },
  (table) => [
    uniqueIndex("user_lesson_progress_user_lesson_idx").on(table.userId, table.lessonId),
    index("user_lesson_progress_user_id_idx").on(table.userId),
  ]
);

export const vocabulary = pgTable(
  "vocabulary",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    languageCode: text("language_code").notNull(),
    term: text("term").notNull(),
    translation: text("translation").notNull(),
    partOfSpeech: text("part_of_speech").notNull().default("noun"),
    example: text("example"),
    mastery: integer("mastery").notNull().default(1), // 1 to 5
    lastReviewed: timestamp("last_reviewed").defaultNow(),
  },
  (table) => [
    index("vocabulary_user_language_idx").on(table.userId, table.languageCode),
    uniqueIndex("vocabulary_user_language_term_idx").on(
      table.userId,
      table.languageCode,
      table.term
    ),
  ]
);

export const aiChatMessages = pgTable(
  "ai_chat_messages",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    languageCode: text("language_code").notNull(),
    scenario: text("scenario").notNull().default("free_chat"),
    role: text("role").notNull(), // 'user' or 'assistant'
    content: text("content").notNull(),
    correction: text("correction"),
    audioText: text("audio_text"),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => [
    index("ai_chat_messages_lookup_idx").on(
      table.userId,
      table.languageCode,
      table.scenario,
      table.createdAt
    ),
  ]
);
