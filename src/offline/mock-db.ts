/**
 * Offline API layer for the Android build.
 *
 * The web app calls `/api/*` and the Next.js server code answers from Postgres.
 * The APK has no server, so `installOfflineApi()` replaces `window.fetch` for
 * same-origin `/api/*` requests with an in-memory implementation that runs the
 * SAME pure rule functions as the server routes (src/lib/game.ts,
 * src/lib/lesson-path.ts, src/lib/answer.ts, src/lib/ai-assistant.ts), and
 * persists state to IndexedDB / localStorage between launches.
 *
 * Everything in this module is dependency-free apart from those pure libs, so
 * it can be bundled for the WebView with esbuild.
 */
import { buildOfflineCatalogue } from "./content";
import { shuffle } from "@/lib/answer";
import { computeLearningPath, nextLessonInUnit, sortLessons } from "@/lib/lesson-path";
import {
  GEM_REFILL_COST,
  PRACTICE_REFILL_XP_BONUS,
  applyHeartRefill,
  computeStreak,
  firstCompletionReward,
  msUntilNextHeart,
  nextMastery,
  progressId,
  toDateKey,
  vocabId,
} from "@/lib/game";
import { getAIChatResponse, getExerciseExplanation } from "@/lib/ai-assistant";
import { LANGUAGE_CODES } from "@/lib/languages";
import { sanitizeProfileFields } from "@/lib/profile";

type Row = Record<string, any>;

type LangCode = (typeof LANGUAGE_CODES)[number];
const asLang = (value: unknown, fallback: LangCode = "es"): LangCode =>
  (LANGUAGE_CODES as readonly string[]).includes(String(value)) ? (String(value) as LangCode) : fallback;

interface OfflineState {
  user: Row;
  progress: Row[];
  vocabulary: Row[];
  chat: Row[];
  lastPracticeRewardDate?: string | null;
}

const STORAGE_KEY = "lingomaster-offline-v1";
const PROGRESS_PREFIX = "progress:";

let catalogue: {
  languages: Row[];
  units: Row[];
  lessons: Row[];
  exercises: Row[];
} | null = null;
let state: OfflineState | null = null;
let loadPromise: Promise<OfflineState> | null = null;

async function ensureCatalogue() {
  if (catalogue) return catalogue;
  const built = await buildOfflineCatalogue();
  catalogue = {
    languages: built.languages,
    units: built.units,
    lessons: built.lessons,
    exercises: built.exercises,
  };
  // Stash the initial state for first-run hydration.
  initialSeed = built;
  return catalogue;
}

let initialSeed: Awaited<ReturnType<typeof buildOfflineCatalogue>> | null = null;

function freshState(seed: NonNullable<typeof initialSeed>): OfflineState {
  const now = new Date();
  return {
    user: {
      ...(seed.user ?? {}),
      lastHeartRefill: now.toISOString(),
      createdAt: now.toISOString(),
      lastPracticeRewardDate: null,
    },
    progress: seed.progress.map((p) => ({ ...p, completedAt: p.completedAt ?? null })),
    vocabulary: seed.vocabulary.map((v) => ({ ...v })),
    chat: seed.chat.map((c) => ({ ...c, createdAt: c.createdAt ?? now.toISOString() })),
    lastPracticeRewardDate: null,
  };
}

async function persist(next: OfflineState) {
  state = next;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    /* storage full/unavailable — state still lives in memory for this session */
  }
  try {
    if (typeof indexedDB !== "undefined") {
      await new Promise<void>((resolve) => {
        const req = indexedDB.open("lingomaster-offline", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("state");
        req.onsuccess = () => {
          const db = req.result;
          try {
            const tx = db.transaction("state", "readwrite");
            tx.objectStore("state").put(next, "current");
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onerror = () => {
              db.close();
              resolve();
            };
          } catch {
            db.close();
            resolve();
          }
        };
        req.onerror = () => resolve();
      });
    }
  } catch {
    /* ignore */
  }
}

async function loadState(): Promise<OfflineState> {
  if (state) return state;
  if (!loadPromise) {
    loadPromise = (async () => {
      await ensureCatalogue();
      const seed = initialSeed!;
      // Try localStorage first (synchronous, reliable in WebView), then IndexedDB.
      try {
        const raw = typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
        if (raw) {
          const parsed = JSON.parse(raw) as OfflineState;
          if (parsed && parsed.user && Array.isArray(parsed.progress)) {
            return parsed;
          }
        }
      } catch {
        /* fall through to fresh state */
      }
      try {
        if (typeof indexedDB !== "undefined") {
          const fromIdb = await new Promise<OfflineState | null>((resolve) => {
            const req = indexedDB.open("lingomaster-offline", 1);
            req.onupgradeneeded = () => req.result.createObjectStore("state");
            req.onsuccess = () => {
              const db = req.result;
              try {
                const tx = db.transaction("state", "readonly");
                const get = tx.objectStore("state").get("current");
                get.onsuccess = () => {
                  db.close();
                  resolve((get.result as OfflineState) ?? null);
                };
                get.onerror = () => {
                  db.close();
                  resolve(null);
                };
              } catch {
                db.close();
                resolve(null);
              }
            };
            req.onerror = () => resolve(null);
          });
          if (fromIdb && fromIdb.user) return fromIdb;
        }
      } catch {
        /* ignore */
      }
      return freshState(seed);
    })();
  }
  state = await loadPromise;
  return state;
}

// ---------------------------------------------------------------------------
// Response helpers
// ---------------------------------------------------------------------------

function jsonResponse(body: unknown, status = 200): Response {
  const text = JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? "OK" : "",
    headers: new Headers({ "Content-Type": "application/json" }),
    json: async () => JSON.parse(text),
    text: async () => text,
    clone() {
      return jsonResponse(body, status);
    },
  } as unknown as Response;
}

function errorResponse(message: string, status = 400, extra: Row = {}) {
  return jsonResponse({ error: message, ...extra }, status);
}

// ---------------------------------------------------------------------------
// Domain operations (mirror the server routes)
// ---------------------------------------------------------------------------

function currentPath(st: OfflineState, languageCode: string) {
  const cat = catalogue!;
  const langUnits = cat.units
    .filter((u) => u.languageCode === languageCode)
    .sort((a, b) => a.unitNumber - b.unitNumber);
  const unitIds = new Set(langUnits.map((u) => u.id));
  const langLessons = cat.lessons.filter((l) => unitIds.has(l.unitId));
  return computeLearningPath(langUnits as never, langLessons as never, st.progress as never);
}

function allLanguageExercises(languageCode: string): Row[] {
  const cat = catalogue!;
  const unitIds = new Set(cat.units.filter((u) => u.languageCode === languageCode).map((u) => u.id));
  const lessonIds = new Set(cat.lessons.filter((l) => unitIds.has(l.unitId)).map((l) => l.id));
  return cat.exercises
    .filter((e) => lessonIds.has(e.lessonId))
    .sort((a, b) => a.orderIndex - b.orderIndex);
}

function getUserView(st: OfflineState) {
  const user = st.user;
  const refill = applyHeartRefill({
    hearts: user.hearts,
    maxHearts: user.maxHearts,
    lastHeartRefill: user.lastHeartRefill ? new Date(user.lastHeartRefill) : null,
  });
  if (refill.heartsAdded > 0) {
    user.hearts = refill.hearts;
    user.lastHeartRefill = refill.lastHeartRefill?.toISOString() ?? user.lastHeartRefill;
  }
  return {
    ...user,
    msUntilNextHeart: msUntilNextHeart({
      hearts: user.hearts,
      maxHearts: user.maxHearts,
      lastHeartRefill: user.lastHeartRefill ? new Date(user.lastHeartRefill) : null,
    }),
  };
}

const COMPETITORS = [
  { id: "comp_1", name: "Mateo Silva", avatar: "fox", xp: 540, streak: 18, country: "🇪🇸" },
  { id: "comp_2", name: "Elena Rostova", avatar: "cat", xp: 480, streak: 14, country: "🇷🇺" },
  { id: "comp_3", name: "Liam O'Connor", avatar: "bear", xp: 395, streak: 8, country: "🇮🇪" },
  { id: "comp_4", name: "Yuki Tanaka", avatar: "panda", xp: 350, streak: 12, country: "🇯🇵" },
  { id: "comp_5", name: "Chloe Martin", avatar: "koala", xp: 245, streak: 6, country: "🇫🇷" },
  { id: "comp_6", name: "Marco Bianchi", avatar: "lion", xp: 210, streak: 4, country: "🇮🇹" },
  { id: "comp_7", name: "Sarah Jenkins", avatar: "rabbit", xp: 180, streak: 5, country: "🇬🇧" },
  { id: "comp_8", name: "Felix Weber", avatar: "dog", xp: 140, streak: 3, country: "🇩🇪" },
  { id: "comp_9", name: "Sofia Garcia", avatar: "duck", xp: 95, streak: 2, country: "🇲🇽" },
];

async function handleApi(path: string, init: RequestInit, url: URL): Promise<Response> {
  const method = (init.method ?? "GET").toUpperCase();
  let body: Row = {};
  if (method !== "GET" && method !== "HEAD") {
    try {
      const raw = init.body;
      if (typeof raw === "string") body = JSON.parse(raw || "{}");
      else if (raw && typeof (raw as Blob).text === "function") body = JSON.parse(await (raw as Blob).text());
    } catch {
      body = {};
    }
  }
  const route = url.pathname;

  const st = await loadState();

  // GET /api/user
  if (route === "/api/user" && method === "GET") {
    const view = getUserView(st);
    await persist(st);
    return jsonResponse(view);
  }

  // PATCH /api/user
  if (route === "/api/user" && (method === "PATCH" || method === "PUT")) {
    const allowed = [
      "name",
      "email",
      "avatar",
      "avatarUrl",
      "bio",
      "country",
      "learningGoal",
      "targetLanguage",
      "soundEnabled",
      "dailyGoalXp",
    ];
    const next = { ...st.user };
    let changed = false;
    if (
      body.name !== undefined ||
      body.email !== undefined ||
      body.avatar !== undefined ||
      body.avatarUrl !== undefined ||
      body.bio !== undefined ||
      body.country !== undefined ||
      body.learningGoal !== undefined
    ) {
      const profile = sanitizeProfileFields(body);
      if (!profile.ok) return errorResponse(profile.error, 400);
      Object.assign(next, profile.fields);
      changed = true;
    }
    if (body.targetLanguage !== undefined) {
      next.targetLanguage = asLang(body.targetLanguage);
      changed = true;
    }
    if (body.soundEnabled !== undefined) {
      next.soundEnabled = Boolean(body.soundEnabled);
      changed = true;
    }
    if (body.dailyGoalXp !== undefined) {
      const n = Number(body.dailyGoalXp);
      next.dailyGoalXp = Number.isFinite(n) ? Math.min(1000, Math.max(10, Math.trunc(n))) : 50;
      changed = true;
    }
    if (!changed) {
      return errorResponse("No updatable fields provided", 400, { allowed });
    }
    st.user = next;
    await persist(st);
    return jsonResponse(next);
  }

  // GET /api/languages
  if (route === "/api/languages" && method === "GET") {
    const cat = catalogue!;
    const order = (code: string) => {
      const i = (LANGUAGE_CODES as readonly string[]).indexOf(code);
      return i === -1 ? LANGUAGE_CODES.length : i;
    };
    const result = (cat.languages as Row[])
      .map(
        (lang): Row => ({
          ...lang,
          unitCount: cat.units.filter((u) => u.languageCode === lang.code).length,
        })
      )
      .sort(
        (a, b) =>
          order(String(a.code)) - order(String(b.code)) || String(a.name).localeCompare(String(b.name))
      );
    return jsonResponse(result);
  }

  // GET /api/path
  if (route === "/api/path" && method === "GET") {
    const requested = url.searchParams.get("language");
    const languageCode = requested
      ? asLang(requested)
      : asLang(st.user.targetLanguage, "es");
    return jsonResponse({ languageCode, units: currentPath(st, languageCode) });
  }

  // GET /api/lessons/[lessonId]
  const lessonMatch = /^\/api\/lessons\/([^/]+)$/.exec(route);
  if (lessonMatch && method === "GET") {
    const lessonId = decodeURIComponent(lessonMatch[1]);
    const cat = catalogue!;
    const lesson = cat.lessons.find((l) => l.id === lessonId);
    if (!lesson) return errorResponse("Lesson not found", 404);
    const unit = cat.units.find((u) => u.id === lesson.unitId) ?? null;
    const exerciseList = cat.exercises
      .filter((e) => e.lessonId === lessonId)
      .sort((a, b) => a.orderIndex - b.orderIndex);
    return jsonResponse({ lesson, unit, exercises: exerciseList });
  }

  // POST /api/lessons/[lessonId]
  if (lessonMatch && method === "POST") {
    const lessonId = decodeURIComponent(lessonMatch[1]);
    const cat = catalogue!;
    const lesson = cat.lessons.find((l) => l.id === lessonId);
    if (!lesson) return errorResponse("Lesson not found", 404);
    const unit = cat.units.find((u) => u.id === lesson.unitId);
    if (!unit) return errorResponse("Unit not found for lesson", 404);
    const starsRaw = Number(body.stars ?? 3);
    const stars = Number.isFinite(starsRaw) ? Math.min(3, Math.max(1, Math.trunc(starsRaw))) : 3;
    const heartsLostRaw = Number(body.heartsLost ?? 0);
    const heartsLost = Number.isFinite(heartsLostRaw)
      ? Math.min(5, Math.max(0, Math.trunc(heartsLostRaw)))
      : 0;

    const path = currentPath(st, String(unit.languageCode));
    const pathLesson = path.flatMap((u) => u.lessons).find((l) => l.id === lessonId);
    if (!pathLesson) return errorResponse("Lesson not found in learning path", 404);
    if (pathLesson.status === "locked") {
      return errorResponse("This lesson is locked. Complete the previous lesson first.", 403);
    }

    const langUnitIds = new Set(
      cat.units.filter((u) => u.languageCode === unit.languageCode).map((u) => u.id)
    );
    const languageLessons = cat.lessons.filter((l) => langUnitIds.has(l.unitId));
    const nextLessonId = nextLessonInUnit(lesson as never, sortLessons(languageLessons as never) as never);

    const existing = st.progress.find((p) => p.lessonId === lessonId);
    if (existing?.status === "completed") {
      return jsonResponse({
        success: true,
        alreadyCompleted: true,
        xpGained: 0,
        gemsGained: 0,
        newStreak: st.user.streak,
        totalXp: st.user.xp,
        totalGems: st.user.gems,
        stars: existing.stars ?? stars,
        heartsLost,
        nextLessonId,
      });
    }

    const pid = progressId(st.user.id, lessonId);
    const row = st.progress.find((p) => p.id === pid) ?? st.progress.find((p) => p.lessonId === lessonId);
    if (row) {
      row.status = "completed";
      row.stars = stars;
      row.completedAt = new Date().toISOString();
    } else {
      st.progress.push({
        id: pid,
        userId: st.user.id,
        lessonId,
        status: "completed",
        stars,
        completedAt: new Date().toISOString(),
      });
    }

    const reward = firstCompletionReward(lesson.xpReward);
    const today = toDateKey();
    const streakResult = computeStreak(st.user.streak, st.user.lastStreakDate ?? null, today);
    st.user.xp += reward.xp;
    st.user.gems += reward.gems;
    st.user.streak = streakResult.streak;
    st.user.lastStreakDate = today;

    if (nextLessonId && !st.progress.some((p) => p.lessonId === nextLessonId)) {
      st.progress.push({
        id: progressId(st.user.id, nextLessonId),
        userId: st.user.id,
        lessonId: nextLessonId,
        status: "unlocked",
        stars: 0,
        completedAt: null,
      });
    }

    await persist(st);
    return jsonResponse({
      success: true,
      alreadyCompleted: false,
      xpGained: reward.xp,
      gemsGained: reward.gems,
      newStreak: st.user.streak,
      totalXp: st.user.xp,
      totalGems: st.user.gems,
      stars,
      heartsLost,
      nextLessonId,
    });
  }

  // POST /api/hearts
  if (route === "/api/hearts" && method === "POST") {
    const action = body.action;
    if (action === "lose") {
      const wasFull = st.user.hearts >= st.user.maxHearts;
      st.user.hearts = Math.max(0, st.user.hearts - 1);
      if (wasFull) st.user.lastHeartRefill = new Date().toISOString();
      const view = getUserView(st);
      await persist(st);
      return jsonResponse({
        hearts: st.user.hearts,
        outOfHearts: st.user.hearts === 0,
        msUntilNextHeart: view.msUntilNextHeart,
      });
    }
    if (action === "practice_refill") {
      const today = toDateKey();
      if (st.user.lastPracticeRewardDate === today) {
        return errorResponse("Today's practice heart has already been earned. Come back tomorrow!", 429, {
          code: "PRACTICE_REWARD_CLAIMED",
          hearts: st.user.hearts,
        });
      }
      const before = st.user.hearts;
      st.user.hearts = Math.min(st.user.maxHearts, st.user.hearts + 1);
      st.user.xp += PRACTICE_REFILL_XP_BONUS;
      st.user.lastPracticeRewardDate = today;
      if (st.user.hearts < st.user.maxHearts) st.user.lastHeartRefill = new Date().toISOString();
      await persist(st);
      return jsonResponse({
        hearts: st.user.hearts,
        xp: st.user.xp,
        xpBonus: PRACTICE_REFILL_XP_BONUS,
        message:
          st.user.hearts > before
            ? `You earned +1 heart and +${PRACTICE_REFILL_XP_BONUS} XP by practicing!`
            : `You earned +${PRACTICE_REFILL_XP_BONUS} XP by practicing! Your hearts are already full.`,
      });
    }
    if (action === "gem_refill") {
      if (st.user.hearts >= st.user.maxHearts) {
        return errorResponse("Hearts are already full", 400, { code: "HEARTS_FULL" });
      }
      if (st.user.gems < GEM_REFILL_COST) {
        return errorResponse(`Not enough gems. You need ${GEM_REFILL_COST} gems to refill hearts.`, 400, {
          code: "NOT_ENOUGH_GEMS",
        });
      }
      st.user.gems -= GEM_REFILL_COST;
      st.user.hearts = st.user.maxHearts;
      st.user.lastHeartRefill = new Date().toISOString();
      await persist(st);
      return jsonResponse({
        hearts: st.user.hearts,
        gems: st.user.gems,
        message: `All ${st.user.maxHearts} hearts fully restored!`,
      });
    }
    return errorResponse("Invalid action", 400, { allowed: ["lose", "practice_refill", "gem_refill"] });
  }

  // GET /api/practice
  if (route === "/api/practice" && method === "GET") {
    const requestedSkill = url.searchParams.get("skill") || "all";
    const skill = ["speaking", "listening", "reading", "writing", "all"].includes(requestedSkill)
      ? requestedSkill
      : "all";
    const languageCode = asLang(url.searchParams.get("language"));
    const all = allLanguageExercises(languageCode);
    const filtered =
      skill === "all" ? all : all.filter((e) => e.skill === skill || e.type === skill);
    const picked = shuffle(filtered).slice(0, 8);
    return jsonResponse({ skill, language: languageCode, count: picked.length, exercises: picked });
  }

  // GET /api/vocabulary
  if (route === "/api/vocabulary" && method === "GET") {
    const languageCode = asLang(url.searchParams.get("language"));
    const list = st.vocabulary
      .filter((v) => v.languageCode === languageCode)
      .sort((a, b) => String(b.lastReviewed ?? "").localeCompare(String(a.lastReviewed ?? "")));
    return jsonResponse(list);
  }

  // POST /api/vocabulary
  if (route === "/api/vocabulary" && (method === "POST" || method === "PUT")) {
    const id = typeof body.id === "string" ? body.id : "";
    if (id) {
      const current = st.vocabulary.find((v) => v.id === id);
      if (!current) return errorResponse("Word not found", 404);
      current.mastery = nextMastery(current.mastery);
      current.lastReviewed = new Date().toISOString();
      await persist(st);
      return jsonResponse({ success: true, mastery: current.mastery });
    }
    const term = String(body.term ?? "").trim();
    const translation = String(body.translation ?? "").trim();
    if (!term || !translation) {
      return errorResponse("Term and translation are required", 400);
    }
    if (term.length > 200 || translation.length > 200) {
      return errorResponse("Term and translation must be under 200 chars", 400);
    }
    const partOfSpeech = String(body.partOfSpeech ?? "phrase").trim() || "phrase";
    const example = String(body.example ?? "").trim();
    const languageCode = asLang(body.languageCode);
    const newId = vocabId(st.user.id, languageCode, term);
    const now = new Date().toISOString();
    const existing = st.vocabulary.find((v) => v.id === newId);
    if (existing) {
      existing.translation = translation;
      existing.partOfSpeech = partOfSpeech;
      existing.example = example;
      existing.lastReviewed = now;
      await persist(st);
      return jsonResponse(existing);
    }
    const row = {
      id: newId,
      userId: st.user.id,
      languageCode,
      term,
      translation,
      partOfSpeech,
      example,
      mastery: 1,
      lastReviewed: now,
    };
    st.vocabulary.unshift(row);
    await persist(st);
    return jsonResponse(row);
  }

  // GET /api/leaderboard
  if (route === "/api/leaderboard" && method === "GET") {
    const players = [
      ...COMPETITORS,
      {
        id: st.user.id,
        name: st.user.name,
        avatar: st.user.avatar || "owl",
        avatarUrl: st.user.avatarUrl ?? null,
        xp: st.user.xp,
        streak: st.user.streak,
        country: "🌟",
        isCurrentUser: true,
      },
    ].sort((a, b) => b.xp - a.xp);
    const ranked = players.map((player, idx) => ({ ...player, rank: idx + 1 }));
    return jsonResponse({
      league: st.user.league || "Sapphire League",
      timeRemaining: "2 days 14 hrs",
      isDemoData: true,
      leaderboard: ranked,
    });
  }

  // GET /api/ai/chat
  if (route === "/api/ai/chat" && method === "GET") {
    const scenario = ["cafe_order", "hotel_checkin", "speaking_coach", "grammar_doctor", "free_chat"].includes(
      String(url.searchParams.get("scenario"))
    )
      ? String(url.searchParams.get("scenario"))
      : "free_chat";
    const languageCode = asLang(url.searchParams.get("language"));
    const list = st.chat
      .filter((m) => m.languageCode === languageCode && m.scenario === scenario)
      .slice(-30);
    return jsonResponse(list);
  }

  // POST /api/ai/chat
  if (route === "/api/ai/chat" && method === "POST") {
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!message) return errorResponse("Message is required", 400);
    if (message.length > 2000) return errorResponse("Message is too long (max 2000 chars)", 400);
    const scenarioRaw = body.scenario;
    const scenario = ["cafe_order", "hotel_checkin", "speaking_coach", "grammar_doctor", "free_chat"].includes(
      String(scenarioRaw)
    )
      ? String(scenarioRaw)
      : "free_chat";
    const languageCode = asLang(body.languageCode);

    const userMsgId = `msg_user_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    st.chat.push({
      id: userMsgId,
      userId: st.user.id,
      languageCode,
      scenario,
      role: "user",
      content: message,
      audioText: message,
      correction: null,
      createdAt: new Date().toISOString(),
    });

    const aiResp = await getAIChatResponse(message, languageCode as never, scenario as never, {
      apiKey: "",
      // The offline app never calls OpenAI; pass a fetch that rejects so the
      // offline coach knowledge is always used and no network request is tried.
      fetchImpl: (() => Promise.reject(new Error("offline build"))) as unknown as typeof fetch,
    });

    const assistantMsgId = `msg_asst_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    st.chat.push({
      id: assistantMsgId,
      userId: st.user.id,
      languageCode,
      scenario,
      role: "assistant",
      content: aiResp.reply,
      correction: aiResp.correction ?? null,
      audioText: aiResp.audioText ?? null,
      createdAt: new Date().toISOString(),
    });
    await persist(st);
    return jsonResponse({
      id: assistantMsgId,
      userMessageId: userMsgId,
      reply: aiResp.reply,
      audioText: aiResp.audioText,
      correction: aiResp.correction,
      suggestedReplies: aiResp.suggestedReplies,
    });
  }

  // POST /api/ai/explain
  if (route === "/api/ai/explain" && method === "POST") {
    const prompt = String(body.prompt ?? "");
    const sourceText = String(body.sourceText ?? "");
    const targetText = String(body.targetText ?? "");
    const userAnswer = String(body.userAnswer ?? "");
    if (!targetText) return errorResponse("targetText is required (the expected answer)", 400);
    const languageCode = asLang(body.languageCode);
    const explanation = await getExerciseExplanation(
      prompt,
      sourceText,
      targetText,
      userAnswer,
      languageCode as never,
      {
        apiKey: "",
        fetchImpl: (() => Promise.reject(new Error("offline build"))) as unknown as typeof fetch,
      }
    );
    return jsonResponse(explanation);
  }

  // GET /api/health
  if (route === "/api/health" && method === "GET") {
    return jsonResponse({ ok: true, dbConfigured: true });
  }

  return errorResponse(`No offline route for ${method} ${route}`, 404);
}

// ---------------------------------------------------------------------------
// fetch shim
// ---------------------------------------------------------------------------

let installed = false;

/**
 * Replace `window.fetch` for same-origin `/api/*` requests with the offline
 * implementation. Any other URL (e.g. OpenAI when a key is configured) falls
 * through to the original fetch.
 */
export function installOfflineApi(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const originalFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    let url: URL | null = null;
    try {
      const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      url = new URL(raw, window.location.href);
    } catch {
      url = null;
    }
    if (url && url.origin === window.location.origin && url.pathname.startsWith("/api/")) {
      return handleApi(url.pathname, init ?? {}, url).catch((err) => {
        console.error("Offline API error:", err);
        return errorResponse("Offline API error: " + String(err), 500);
      });
    }
    return originalFetch(input as never, init);
  };
}

/** True when running bundled offline (no Next.js server). */
export function isOfflineBuild(): boolean {
  return typeof window !== "undefined" && "__LINGOMASTER_OFFLINE__" in window;
}
