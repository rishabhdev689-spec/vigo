CREATE TABLE "ai_chat_messages" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"language_code" text NOT NULL,
	"scenario" text DEFAULT 'free_chat' NOT NULL,
	"role" text NOT NULL,
	"content" text NOT NULL,
	"correction" text,
	"audio_text" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "exercises" (
	"id" text PRIMARY KEY NOT NULL,
	"lesson_id" text NOT NULL,
	"order_index" integer NOT NULL,
	"type" text NOT NULL,
	"skill" text NOT NULL,
	"prompt" text NOT NULL,
	"source_text" text NOT NULL,
	"target_text" text NOT NULL,
	"audio_text" text,
	"phonetic" text,
	"options" jsonb,
	"pairs" jsonb,
	"explanation" text
);
--> statement-breakpoint
CREATE TABLE "languages" (
	"code" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"flag" text NOT NULL,
	"native_name" text NOT NULL,
	"speech_code" text NOT NULL,
	"description" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lessons" (
	"id" text PRIMARY KEY NOT NULL,
	"unit_id" text NOT NULL,
	"lesson_number" integer NOT NULL,
	"title" text NOT NULL,
	"topic" text NOT NULL,
	"type" text DEFAULT 'standard' NOT NULL,
	"xp_reward" integer DEFAULT 15 NOT NULL,
	"icon" text DEFAULT 'book' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "units" (
	"id" text PRIMARY KEY NOT NULL,
	"language_code" text NOT NULL,
	"unit_number" integer NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"color" text DEFAULT 'green' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_lesson_progress" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"lesson_id" text NOT NULL,
	"status" text DEFAULT 'locked' NOT NULL,
	"stars" integer DEFAULT 0 NOT NULL,
	"completed_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text DEFAULT 'Language Learner' NOT NULL,
	"email" text,
	"avatar" text DEFAULT 'owl',
	"target_language" text DEFAULT 'es' NOT NULL,
	"hearts" integer DEFAULT 5 NOT NULL,
	"max_hearts" integer DEFAULT 5 NOT NULL,
	"last_heart_refill" timestamp DEFAULT now(),
	"gems" integer DEFAULT 250 NOT NULL,
	"xp" integer DEFAULT 120 NOT NULL,
	"streak" integer DEFAULT 4 NOT NULL,
	"last_streak_date" text,
	"sound_enabled" boolean DEFAULT true NOT NULL,
	"daily_goal_xp" integer DEFAULT 50 NOT NULL,
	"league" text DEFAULT 'Silver League' NOT NULL,
	"last_practice_reward_date" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "vocabulary" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"language_code" text NOT NULL,
	"term" text NOT NULL,
	"translation" text NOT NULL,
	"part_of_speech" text DEFAULT 'noun' NOT NULL,
	"example" text,
	"mastery" integer DEFAULT 1 NOT NULL,
	"last_reviewed" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX "ai_chat_messages_lookup_idx" ON "ai_chat_messages" USING btree ("user_id","language_code","scenario","created_at");--> statement-breakpoint
CREATE INDEX "exercises_lesson_id_idx" ON "exercises" USING btree ("lesson_id");--> statement-breakpoint
CREATE INDEX "lessons_unit_id_idx" ON "lessons" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX "units_language_code_idx" ON "units" USING btree ("language_code");--> statement-breakpoint
CREATE UNIQUE INDEX "user_lesson_progress_user_lesson_idx" ON "user_lesson_progress" USING btree ("user_id","lesson_id");--> statement-breakpoint
CREATE INDEX "user_lesson_progress_user_id_idx" ON "user_lesson_progress" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "vocabulary_user_language_idx" ON "vocabulary" USING btree ("user_id","language_code");--> statement-breakpoint
CREATE UNIQUE INDEX "vocabulary_user_language_term_idx" ON "vocabulary" USING btree ("user_id","language_code","term");