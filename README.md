# LingoMaster — Gamified AI Language App

A Duolingo-style language learning app built with **Next.js 16 (App Router)**, **PostgreSQL + Drizzle ORM**, **Tailwind CSS 4** and an optional **OpenAI-backed AI tutor** (with a built-in offline coach fallback).

- **9 languages**: English 🇬🇧, Spanish 🇪🇸, French 🇫🇷, Japanese 🇯🇵, German 🇩🇪, Italian 🇮🇹, Portuguese 🇧🇷, Chinese 🇨🇳, Korean 🇰🇷
- **Profile tab**: customise your name, email, country, learning goal, bio, daily XP goal and avatar, upload a profile photo (stored as a data URL in the DB), and read an "About you / About LingoMaster" summary
- Progressive learning path (units → lessons → exercises)
- Exercise types: word bank, translate/type, listening, speaking (Web Speech API), match pairs
- Gamification: hearts with 30-minute regeneration, XP, gems, streaks, leagues, quests, badges
- AI Tutor with role-play scenarios (café, hotel, speaking coach, grammar doctor, free chat)
- Vocabulary notebook with spaced mastery + text-to-speech pronunciation

## Quick start

Requirements: Node.js **20.9+**, PostgreSQL 14+ (or any Postgres connection string).

```bash
# 1. Install dependencies
npm install

# 2. Configure the environment
cp .env.example .env
# Edit .env and set DATABASE_URL (e.g. postgresql://postgres:postgres@127.0.0.1:5432/app_db)

# 3. Create the schema and seed demo content
npm run db:push
npm run db:seed

# 4. Run the app
npm run dev          # http://localhost:3000
```

The app **starts without `DATABASE_URL`** (every page renders and API routes answer `503` with a setup hint), but you need a database for any real functionality.

## Run the demo in one command (no Postgres install needed)

```bash
npm install
npm run demo
```

`npm run demo` boots a self-contained demo environment and leaves the app running on
<http://localhost:5433> with all 9 languages, lessons, exercises, vocabulary and chat history seeded:

1. starts **PGlite** — Postgres compiled to WebAssembly — and exposes it over the Postgres wire
   protocol on a **Unix socket** (`./.pglite/.s.PGSQL.5432`), so the app talks to it with the normal
   `pg` driver and no extra TCP port is opened;
2. creates the schema from the SQL migrations in `drizzle/`;
3. seeds the database with the app's real `src/db/seed-runner.ts`;
4. starts `next dev` on port `5433`.

The demo database is persisted in `./.pglite/` (gitignored) and reused between runs; delete that folder to
start fresh. Extra arguments are forwarded to `next dev`, e.g. `npm run demo -- -p 3001`; set `DEMO_PORT`
to move the app port without passing flags. PGlite is a dev-only dependency — production deploys should
point `DATABASE_URL` at a real Postgres instance (see [Quick start](#quick-start) above) and ignore
`scripts/demo.mjs`.

## Download the Android app (APK)

A ready-to-install Android build is published to the rolling pre-release
[`apk-latest`](https://github.com/rishabhdev689-spec/vigo/releases/tag/apk-latest):

**⬇️ [LingoMaster.apk](https://github.com/rishabhdev689-spec/vigo/releases/download/apk-latest/LingoMaster.apk)** (checksum: `LingoMaster.apk.sha256`)

The APK is a small WebView shell around an offline static export of this app, so it needs **no server
and no internet connection** (it does not even request the `INTERNET` permission):

- all 9 languages, 19 units, 42 lessons and 76 exercises are bundled inside the APK;
- the `/api/*` routes are replaced by an in-memory shim (`src/offline/`) that runs the real seed data
  and mirrors the server's responses, so progress, XP, hearts, gems, streaks, vocabulary and the AI tutor
  all work offline and persist in the WebView's `localStorage`;
- Android text-to-speech is wired to `window.speechSynthesis` so "Listen" buttons speak the lesson
  language; profile-photo upload uses the system file picker.

**To install:** open the link on an Android phone, download the file, tap it and allow
"Install unknown apps" for your browser or file manager when prompted (Android 7.0+ / API 24 or newer).

**To rebuild:** `.github/workflows/android.yml` runs on every push to `main` and on this project's
branch, and re-uploads the APK to the same `apk-latest` release. Locally, after building the offline
export, run `node scripts/make-icon.mjs` and `node scripts/build-apk.mjs --out dist/LingoMaster.apk`
(this needs a JDK and an Android SDK with `aapt2`, `d8`, `apksigner` and `zipalign`; no Gradle required):

```bash
node scripts/build-offline.mjs   # static export + offline API shim -> out/
node scripts/make-icon.mjs       # launcher icons -> android/res/mipmap-*/ic_launcher.png
node scripts/build-apk.mjs --out dist/LingoMaster.apk
```

## Languages

| Code | Language   | Speech code | Course content (seed)                                   |
| ---- | ---------- | ----------- | ------------------------------------------------------- |
| `en` | English    | `en-GB`     | 4 units, 8 lessons, 18 exercises (translate into English) |
| `es` | Spanish    | `es-ES`     | 4 units, 16 lessons, 17 exercises                        |
| `fr` | French     | `fr-FR`     | 2 units, 4 lessons, 4 exercises                          |
| `ja` | Japanese   | `ja-JP`     | 1 unit, 2 lessons, 3 exercises                           |
| `de` | German     | `de-DE`     | 1 unit, 2 lessons, 2 exercises                           |
| `it` | Italian    | `it-IT`     | 1 unit, 1 lesson, 1 exercise                             |
| `pt` | Portuguese | `pt-BR`     | 2 units, 3 lessons, 8 exercises                          |
| `zh` | Chinese    | `zh-CN`     | 2 units, 3 lessons, 8 exercises                          |
| `ko` | Korean     | `ko-KR`     | 2 units, 3 lessons, 8 exercises                          |

Language metadata (flag, native name, speech code, accent shortcut keys) lives in `src/lib/languages.ts` and is
shared by request validation (`src/lib/http.ts`), the AI tutor and the UI. To add another language:

1. Add it to `LANGUAGE_CODES` / `LANGUAGE_META` in `src/lib/languages.ts`.
2. Add a `languages` row plus units/lessons/exercises to `src/db/seed.ts` (or a new `content-*.ts` module).
3. Optionally add offline AI knowledge in `src/lib/ai-assistant.ts` and guidebook content in
   `src/components/UnitGuidebookModal.tsx`.

The English track is written for beginners whose app language is English: exercises ask the learner to
translate **into English** and speak English out loud, while exercise prompts and explanations stay in English.
English is also the default learning language for the demo user — the path opens straight onto the English
course (Units 1–2 greetings & café, Units 3–4 everyday life & getting around), and the header picker lists it
first with a "Popular" badge.
CJK answers (Chinese, Japanese, Korean) are compared with whitespace ignored and no fuzzy matching, and the
typing exercise shows language-specific accent keys (e.g. `ñ` for Spanish, `ß` for German, `。` for Chinese).

## Environment variables

| Variable         | Required | Purpose                                                                 |
| ---------------- | -------- | ----------------------------------------------------------------------- |
| `DATABASE_URL`   | Yes      | Postgres connection string used by the app and drizzle-kit              |
| `OPENAI_API_KEY` | No       | Enables OpenAI chat + grammar explanations. Unset → offline coach runs  |
| `OPENAI_MODEL`   | No       | Model name for OpenAI requests (default `gpt-4o-mini`)                  |
| `DEMO_USER_ID`   | No       | Single-user demo profile id (default `user_default`)                    |

## Scripts

| Command              | What it does                                                   |
| -------------------- | -------------------------------------------------------------- |
| `npm run dev`        | Start the dev server                                           |
| `npm run build`      | Production build (works without `DATABASE_URL`)                |
| `npm run start`      | Start the production server                                     |
| `npm run lint`       | ESLint (Next.js core-web-vitals + React Compiler rules)       |
| `npm run typecheck`  | `tsc --noEmit`                                                 |
| `npm run test`       | Vitest unit + route tests                                      |
| `npm run verify`     | lint → typecheck → test → build (what CI runs)                 |
| `npm run db:push`    | Push `src/db/schema.ts` to the database (drizzle-kit)          |
| `npm run db:generate`| Generate SQL migrations into `./drizzle`                       |
| `npm run db:seed`    | Seed languages, units, lessons, exercises, demo user + vocab   |
| `npm run db:studio`  | Open Drizzle Studio                                            |
| `npm run android:offline` | Build the static offline web export into `out/`            |
| `npm run android:apk` | Package `out/` into `dist/LingoMaster.apk` (needs Android SDK) |
| `npm run android:build` | `android:offline` + `android:apk`                           |

CI (`.github/workflows/ci.yml`) runs `npm ci`, lint, typecheck, test and build on every push/PR.

## Project structure

```
src/
  app/
    page.tsx                 Client app shell (tabs, modals, state)
    layout.tsx               Metadata + html shell
    globals.css              Tailwind + Duolingo-style button utilities
    api/
      user/                  GET/PATCH demo profile (PATCH: targetLanguage, soundEnabled, dailyGoalXp only)
      languages/             GET language catalogue with unit counts
      path/                  GET learning path (units → lessons with status/stars)
      lessons/[lessonId]/    GET lesson + exercises · POST completion (idempotent)
      hearts/                POST lose | practice_refill (1/day) | gem_refill (50 gems, guarded)
      practice/              GET exercises filtered by language + skill
      vocabulary/            GET list · POST add/review word
      leaderboard/           GET demo league table around the current user
      ai/chat/               GET recent history (last 30) · POST message
      ai/explain/            POST grammar explanation for a graded answer
      health/                GET readiness probe (503 without DB)
  components/                Header, Sidebar, PathView, LessonModal, PracticeHub, AITutorView,
                             LeaderboardView, QuestsView, VocabularyView, HeartRefillModal, UnitGuidebookModal
  db/
    schema.ts                Drizzle tables + indexes
    index.ts                 Lazy pool + getDb() (never throws at import)
    seed.ts / seed-runner.ts Demo content + idempotent seeding
  scripts/demo.mjs           One-command local demo: PGlite + schema + seed + next dev
    content-en-pt.ts         English & Portuguese units/lessons/exercises
    content-zh-ko.ts         Chinese & Korean units/lessons/exercises
  lib/
    languages.ts             Supported language codes + metadata (flags, speech codes, accent keys)
    profile.ts               Profile validation: avatar list, photo data-URL checks, field limits
    game.ts                  Pure game rules: heart refill, streaks, stars, rewards, ids
    answer.ts                Answer normalisation, grading, word-bank builder, shuffle
    lesson-path.ts           Path state machine (unlock rules, progress %)
    speech.ts / native-speech.ts  Speech scoring (pure) / Web Speech wrappers (client)
    ai-assistant.ts          Offline knowledge base + optional OpenAI integration
    sound.ts                 WebAudio sound effects
    http.ts                  Request parsing/validation helpers + HttpError
    user.ts                  DEMO_USER_ID + withDb() route wrapper
    exercises.ts             Shared exercise/pair types
```

## API notes

- **Single-user demo**: every route operates on `DEMO_USER_ID` (`user_default`). There is no auth.
- **Game economy is server-owned**: `PATCH /api/user` accepts profile details + `targetLanguage`, `soundEnabled`, `dailyGoalXp` only. XP, gems, hearts and streak are changed only by `/api/hearts` and `/api/lessons/[lessonId]`.
- **Lesson completion is idempotent**: the first `POST /api/lessons/[lessonId]` awards XP + gems and can advance the streak; repeats return `alreadyCompleted: true` with 0 rewards. Locked lessons are rejected with `403`. `stars` is clamped to 1–3.
- **Hearts**: 1 heart regenerates per 30 minutes (anchor-based, so no time is lost between polls). `practice_refill` is limited to once per local calendar day (`429` afterwards). `gem_refill` costs 50 gems and is guarded against concurrent double-spend and full hearts.
- **Profile updates**: `PATCH /api/user` accepts `name`, `email`, `avatar` (one of the emoji ids in
  `src/lib/profile.ts`), `avatarUrl` (base64 PNG/JPEG/WebP/GIF data URL ≤ ~150 KB, or `null` to remove),
  `bio`, `country`, `learningGoal`, `targetLanguage`, `soundEnabled` and `dailyGoalXp`. Invalid values return
  `400` with a readable message; economy fields (`xp`, `gems`, `hearts`, `streak`, `league`) are still rejected.
  Profile details and preferences (target language, sound, daily XP goal) are preserved across restarts and
  re-seeds — the seed only resets the demo baseline stats (hearts, gems, XP, streak, league).
- **AI tutor**: when `OPENAI_API_KEY` is set, chat and explanations call OpenAI. On any failure (or without a key) the offline knowledge base answers in the learner's language (`en`, `es`, `fr`, `ja`, `de`, `it`, `pt`, `zh`, `ko`) with a per-language starting greeting and scenario set.

## Known limitations

- No authentication or multi-user support (demo profile only).
- Leaderboard competitors and the "Top 3 advance" league banner are static demo data (`isDemoData: true`).
- Quests and badges are computed from current XP/streak/gems; quest claims show a toast but gem rewards are not persisted server-side.
- Practice hub skill cards open the first unlocked lesson matching that skill (there is no separate practice session store).
- Mobile support is a bottom navigation bar; layout is tuned for ≥360px width.

## Testing

```bash
npm run test
```

Vitest covers the pure game rules (`src/lib/game.ts`), answer grading including CJK handling (`src/lib/answer.ts`), the learning-path state machine (`src/lib/lesson-path.ts`), speech similarity (`src/lib/speech.ts`), the AI assistant's offline knowledge base for all 9 languages and OpenAI fallback handling (`src/lib/ai-assistant.ts`), language metadata (`src/lib/languages.ts`), seed-content integrity for the new languages (`src/db/content.test.ts`), plus route smoke tests for the no-database path (`src/app/api/api.test.ts`).
