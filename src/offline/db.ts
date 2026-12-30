/**
 * Offline data layer for the Android build of LingoMaster.
 *
 * The web app stores everything in PostgreSQL and reads it through API routes.
 * Inside the APK there is no server, so this module keeps the same tables in
 * WebView storage and exposes the same operations (path, lessons, user,
 * hearts, vocabulary, leaderboard) backed by the same pure rule functions in
 * src/lib/game.ts, src/lib/lesson-path.ts and src/lib/answer.ts.
 *
 * Storage: a single JSON document in IndexedDB (falls back to localStorage).
 * The seed below mirrors src/db/seed.ts + content-*.ts exactly (the unit test
 * src/offline/offline.test.ts checks that the data matches the real seed).
 */
import type { enUnits } from "@/db/content-en-pt";
import { enLessons, enExercises } from "@/db/content-en-pt";
import { enExtraUnits, enExtraLessons, enExtraExercises } from "@/db/content-en-extra";

export type OfflineUnit = (typeof enUnits)[number];
export type OfflineLesson = (typeof enLessons)[number];
export type OfflineExercise = (typeof enExercises)[number];

export interface OfflineProgress {
  id: string;
  userId: string;
  lessonId: string;
  status: "locked" | "unlocked" | "completed";
  stars: number;
  completedAt: string | null;
}

export interface OfflineVocab {
  id: string;
  userId: string;
  languageCode: string;
  term: string;
  translation: string;
  partOfSpeech: string;
  example: string;
  mastery: number;
  lastReviewed: string;
}

export interface OfflineUser {
  id: string;
  name: string;
  email: string | null;
  avatar: string;
  avatarUrl: string | null;
  bio: string;
  country: string;
  learningGoal: string;
  targetLanguage: string;
  hearts: number;
  maxHearts: number;
  lastHeartRefill: string | null;
  gems: number;
  xp: number;
  streak: number;
  lastStreakDate: string | null;
  soundEnabled: boolean;
  dailyGoalXp: number;
  league: string;
  lastPracticeRewardDate: string | null;
  createdAt: string;
}

export interface OfflineLanguage {
  code: string;
  name: string;
  flag: string;
  nativeName: string;
  speechCode: string;
  description: string;
}

export interface OfflineChatMessage {
  id: string;
  userId: string;
  languageCode: string;
  scenario: string;
  role: "user" | "assistant";
  content: string;
  correction: string | null;
  audioText: string | null;
  createdAt: string;
}

export interface OfflineState {
  version: 1;
  user: OfflineUser;
  progress: OfflineProgress[];
  vocabulary: OfflineVocab[];
  chat: OfflineChatMessage[];
}

export const OFFLINE_USER_ID = "user_default";
export const OFFLINE_DB_KEY = "lingomaster-offline-v1";

/** Full content catalogue is loaded from the bundled seed module (see offline-seed.ts). */
export interface OfflineCatalogue {
  languages: OfflineLanguage[];
  units: any[];
  lessons: any[];
  exercises: any[];
  initialProgress: OfflineProgress[];
  initialVocabulary: OfflineVocab[];
}

/**
 * Build the offline user from the same defaults the web demo uses
 * (DEFAULT_USER_VALUES in src/lib/user.ts).
 */
export function createOfflineUser(now: Date = new Date()): OfflineUser {
  return {
    id: OFFLINE_USER_ID,
    name: "Alex Learner",
    email: "alex@example.com",
    avatar: "owl",
    avatarUrl: null,
    bio: "Learning English one lesson at a time.",
    country: "India",
    learningGoal: "Speak English confidently at work and while travelling",
    targetLanguage: "en",
    hearts: 5,
    maxHearts: 5,
    lastHeartRefill: now.toISOString(),
    gems: 320,
    xp: 280,
    streak: 5,
    lastStreakDate: now.toISOString().split("T")[0],
    soundEnabled: true,
    dailyGoalXp: 50,
    league: "Sapphire League",
    lastPracticeRewardDate: null,
    createdAt: now.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Persistence (IndexedDB with localStorage fallback)
// ---------------------------------------------------------------------------

const IDB_NAME = "lingomaster-offline";
const IDB_STORE = "state";
const IDB_KEY = "current";

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(IDB_NAME, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore(IDB_STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadPersistedState(): Promise<OfflineState | null> {
  const db = await openIdb();
  if (db) {
    const value = await new Promise<OfflineState | null>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, "readonly");
        const result = tx.objectStore(IDB_STORE).get(IDB_KEY);
        result.onsuccess = () => resolve((result.result as OfflineState) ?? null);
        result.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    db.close();
    if (value) return value;
  }
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(OFFLINE_DB_KEY) : null;
    if (raw) return JSON.parse(raw) as OfflineState;
  } catch {
    /* ignore */
  }
  return null;
}

export async function persistState(state: OfflineState): Promise<void> {
  const db = await openIdb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).put(state, IDB_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
    db.close();
  }
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(OFFLINE_DB_KEY, JSON.stringify(state));
    }
  } catch {
    // localStorage may be disabled or full — IndexedDB already has the state.
  }
}
