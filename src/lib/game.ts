/**
 * Pure game-rule helpers shared by API routes, components and tests.
 * No database or DOM imports here.
 */

export const HEART_REFILL_INTERVAL_MINUTES = 30;
export const MAX_HEARTS_DEFAULT = 5;
export const GEM_REFILL_COST = 50;
export const PRACTICE_REFILL_XP_BONUS = 10;
export const LESSON_GEMS_REWARD = 15;
export const DEFAULT_LESSON_XP_REWARD = 15;
export const MAX_STARS = 3;
export const MAX_MASTERY = 5;

/** Local calendar date as YYYY-MM-DD (not UTC, so "today" matches the user's clock). */
export function toDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Difference in whole calendar days between two YYYY-MM-DD keys (b - a). */
export function daysBetweenKeys(a: string | null | undefined, b: string): number | null {
  if (!a) return null;
  const parse = (key: string) => {
    const [y, m, d] = key.split("-").map(Number);
    if (!y || !m || !d) return null;
    return Date.UTC(y, m - 1, d);
  };
  const ta = parse(a);
  const tb = parse(b);
  if (ta === null || tb === null) return null;
  return Math.round((tb - ta) / 86_400_000);
}

export interface HeartState {
  hearts: number;
  maxHearts: number;
  lastHeartRefill: Date | string | null;
}

export interface HeartRefillResult {
  hearts: number;
  /** New value for last_heart_refill, or null when nothing changed. */
  lastHeartRefill: Date | null;
  heartsAdded: number;
}

/**
 * Hearts regenerate at 1 per 30 minutes while below max.
 *
 * `lastHeartRefill` is the start of the current 30-minute window. When a heart
 * is gained we advance the anchor by exactly 30 min per heart (not to "now"),
 * otherwise partially elapsed time would be lost when a route is polled.
 */
export function applyHeartRefill(state: HeartState, now: Date = new Date()): HeartRefillResult {
  const maxHearts = Math.max(1, state.maxHearts);
  const hearts = Math.min(maxHearts, Math.max(0, state.hearts));

  if (hearts >= maxHearts) {
    return { hearts, lastHeartRefill: null, heartsAdded: 0 };
  }

  const anchor =
    state.lastHeartRefill instanceof Date
      ? state.lastHeartRefill
      : state.lastHeartRefill
        ? new Date(state.lastHeartRefill)
        : now;

  const elapsedMs = now.getTime() - anchor.getTime();
  if (!Number.isFinite(elapsedMs) || elapsedMs < HEART_REFILL_INTERVAL_MINUTES * 60_000) {
    return { hearts, lastHeartRefill: null, heartsAdded: 0 };
  }

  const windows = Math.floor(elapsedMs / (HEART_REFILL_INTERVAL_MINUTES * 60_000));
  const heartsAdded = Math.min(maxHearts - hearts, windows);
  if (heartsAdded <= 0) {
    return { hearts, lastHeartRefill: null, heartsAdded: 0 };
  }

  const nextAnchor = new Date(
    anchor.getTime() + heartsAdded * HEART_REFILL_INTERVAL_MINUTES * 60_000
  );

  return {
    hearts: hearts + heartsAdded,
    // If we're at max, reset the anchor to now so a future heart loss starts a fresh window.
    lastHeartRefill: hearts + heartsAdded >= maxHearts ? now : nextAnchor,
    heartsAdded,
  };
}

/** Time until the next heart regenerates, in ms (0 when full). */
export function msUntilNextHeart(state: HeartState, now: Date = new Date()): number {
  if (state.hearts >= state.maxHearts) return 0;
  const anchor =
    state.lastHeartRefill instanceof Date
      ? state.lastHeartRefill
      : state.lastHeartRefill
        ? new Date(state.lastHeartRefill)
        : now;
  const nextAt = anchor.getTime() + HEART_REFILL_INTERVAL_MINUTES * 60_000;
  return Math.max(0, nextAt - now.getTime());
}

/** Stars awarded for a completed lesson based on mistakes made. */
export function starsForMistakes(mistakes: number): number {
  if (mistakes <= 0) return 3;
  if (mistakes === 1) return 2;
  return 1;
}

export interface StreakResult {
  streak: number;
  /** True when the streak changed today (caller should persist lastStreakDate). */
  changed: boolean;
  /** True when the previous streak was broken (more than 1 day since last activity). */
  reset: boolean;
}

/**
 * Streak rules: same-day activity keeps the streak; next-day activity increments it;
 * a gap of 2+ days resets it to 1.
 */
export function computeStreak(
  currentStreak: number,
  lastStreakDate: string | null | undefined,
  today: string
): StreakResult {
  if (lastStreakDate === today) {
    return { streak: currentStreak, changed: false, reset: false };
  }
  const gap = daysBetweenKeys(lastStreakDate, today);
  if (gap === 1) {
    return { streak: currentStreak + 1, changed: true, reset: false };
  }
  // gap >= 2, gap === null (first ever activity) or an invalid/backwards date
  return { streak: 1, changed: true, reset: currentStreak > 1 };
}

/** XP + gems awarded the first time a lesson is completed. */
export function firstCompletionReward(
  lessonXpReward: number | null | undefined
): { xp: number; gems: number } {
  return {
    xp: Math.max(1, lessonXpReward || DEFAULT_LESSON_XP_REWARD),
    gems: LESSON_GEMS_REWARD,
  };
}

/** Whether the first heart is restored with gems at all. */
export function canRefillWithGems(hearts: number, maxHearts: number, gems: number): boolean {
  return hearts < maxHearts && gems >= GEM_REFILL_COST;
}

/** Mastery increases by one per review, capped at 5. */
export function nextMastery(mastery: number | null | undefined): number {
  return Math.min(MAX_MASTERY, Math.max(1, mastery || 1) + 1);
}

/** Deterministic id for a user's progress row on a lesson. */
export function progressId(userId: string, lessonId: string): string {
  return `progress:${userId}:${lessonId}`;
}

/** Deterministic id for a vocabulary entry (user, language, term). */
export function vocabId(userId: string, languageCode: string, term: string): string {
  const normalized = term.trim().toLowerCase();
  return `vocab:${userId}:${languageCode}:${normalized}`;
}
