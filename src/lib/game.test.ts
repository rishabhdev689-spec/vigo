import { describe, expect, it } from "vitest";
import {
  applyHeartRefill,
  canRefillWithGems,
  computeStreak,
  daysBetweenKeys,
  firstCompletionReward,
  msUntilNextHeart,
  nextMastery,
  progressId,
  starsForMistakes,
  toDateKey,
  vocabId,
} from "./game";

const at = (iso: string) => new Date(iso);

describe("heart regeneration", () => {
  it("does nothing when hearts are full", () => {
    const result = applyHeartRefill(
      { hearts: 5, maxHearts: 5, lastHeartRefill: at("2026-01-01T00:00:00Z") },
      at("2026-01-01T05:00:00Z")
    );
    expect(result).toEqual({ hearts: 5, lastHeartRefill: null, heartsAdded: 0 });
  });

  it("adds one heart after 30 minutes and advances the anchor by exactly 30 min", () => {
    const result = applyHeartRefill(
      { hearts: 3, maxHearts: 5, lastHeartRefill: at("2026-01-01T00:00:00Z") },
      at("2026-01-01T00:45:00Z")
    );
    expect(result.heartsAdded).toBe(1);
    expect(result.hearts).toBe(4);
    // Anchor must be 00:30, not 00:45 — the extra 15 minutes carry over to the next heart.
    expect(result.lastHeartRefill?.toISOString()).toBe("2026-01-01T00:30:00.000Z");
  });

  it("adds multiple hearts after a long absence, capped at max", () => {
    const result = applyHeartRefill(
      { hearts: 1, maxHearts: 5, lastHeartRefill: at("2026-01-01T00:00:00Z") },
      at("2026-01-01T10:00:00Z")
    );
    expect(result.hearts).toBe(5);
    expect(result.heartsAdded).toBe(4);
  });

  it("resets the anchor to now when reaching max", () => {
    const now = at("2026-01-01T10:00:00Z");
    const result = applyHeartRefill(
      { hearts: 4, maxHearts: 5, lastHeartRefill: at("2026-01-01T00:00:00Z") },
      now
    );
    expect(result.hearts).toBe(5);
    expect(result.lastHeartRefill?.getTime()).toBe(now.getTime());
  });

  it("does not add hearts before the interval has elapsed", () => {
    const result = applyHeartRefill(
      { hearts: 2, maxHearts: 5, lastHeartRefill: at("2026-01-01T00:00:00Z") },
      at("2026-01-01T00:29:59Z")
    );
    expect(result.heartsAdded).toBe(0);
    expect(result.lastHeartRefill).toBeNull();
  });

  it("handles string timestamps (serialised rows)", () => {
    const result = applyHeartRefill(
      { hearts: 2, maxHearts: 5, lastHeartRefill: "2026-01-01T00:00:00.000Z" },
      at("2026-01-01T01:00:00Z")
    );
    expect(result.heartsAdded).toBe(2);
    expect(result.hearts).toBe(4);
  });

  it("treats a missing anchor as starting now", () => {
    const result = applyHeartRefill(
      { hearts: 2, maxHearts: 5, lastHeartRefill: null },
      at("2026-01-01T01:00:00Z")
    );
    expect(result.heartsAdded).toBe(0);
  });

  it("never exceeds maxHearts even if stored hearts are invalid", () => {
    const result = applyHeartRefill(
      { hearts: 99, maxHearts: 5, lastHeartRefill: at("2026-01-01T00:00:00Z") },
      at("2026-01-01T05:00:00Z")
    );
    expect(result.hearts).toBe(5);
    expect(result.heartsAdded).toBe(0);
  });
});

describe("msUntilNextHeart", () => {
  it("returns 0 when full", () => {
    expect(msUntilNextHeart({ hearts: 5, maxHearts: 5, lastHeartRefill: null })).toBe(0);
  });

  it("returns the remaining time in the current window", () => {
    const ms = msUntilNextHeart(
      { hearts: 3, maxHearts: 5, lastHeartRefill: at("2026-01-01T00:00:00Z") },
      at("2026-01-01T00:10:00Z")
    );
    expect(ms).toBe(20 * 60_000);
  });
});

describe("starsForMistakes", () => {
  it("awards 3, 2 or 1 stars", () => {
    expect(starsForMistakes(0)).toBe(3);
    expect(starsForMistakes(1)).toBe(2);
    expect(starsForMistakes(2)).toBe(1);
    expect(starsForMistakes(10)).toBe(1);
    expect(starsForMistakes(-1)).toBe(3);
  });
});

describe("computeStreak", () => {
  it("keeps the streak for same-day activity", () => {
    expect(computeStreak(5, "2026-03-10", "2026-03-10")).toEqual({
      streak: 5,
      changed: false,
      reset: false,
    });
  });

  it("increments the streak on the next day", () => {
    expect(computeStreak(5, "2026-03-09", "2026-03-10")).toEqual({
      streak: 6,
      changed: true,
      reset: false,
    });
  });

  it("resets the streak after a gap of 2+ days", () => {
    expect(computeStreak(5, "2026-03-08", "2026-03-10")).toEqual({
      streak: 1,
      changed: true,
      reset: true,
    });
  });

  it("starts at 1 for a first-ever activity", () => {
    expect(computeStreak(0, null, "2026-03-10")).toEqual({
      streak: 1,
      changed: true,
      reset: false,
    });
  });

  it("handles month and year boundaries", () => {
    expect(computeStreak(3, "2025-12-31", "2026-01-01").streak).toBe(4);
  });
});

describe("daysBetweenKeys", () => {
  it("computes whole calendar days", () => {
    expect(daysBetweenKeys("2026-03-10", "2026-03-11")).toBe(1);
    expect(daysBetweenKeys("2026-03-10", "2026-03-10")).toBe(0);
    expect(daysBetweenKeys("2026-02-28", "2026-03-01")).toBe(1);
    expect(daysBetweenKeys(null, "2026-03-11")).toBeNull();
    expect(daysBetweenKeys("not-a-date", "2026-03-11")).toBeNull();
  });
});

describe("firstCompletionReward", () => {
  it("returns the lesson XP and 15 gems", () => {
    expect(firstCompletionReward(20)).toEqual({ xp: 20, gems: 15 });
  });
  it("falls back to the default XP for missing values", () => {
    expect(firstCompletionReward(null)).toEqual({ xp: 15, gems: 15 });
    expect(firstCompletionReward(0)).toEqual({ xp: 15, gems: 15 });
  });
});

describe("canRefillWithGems", () => {
  it("requires missing hearts and enough gems", () => {
    expect(canRefillWithGems(3, 5, 50)).toBe(true);
    expect(canRefillWithGems(5, 5, 500)).toBe(false);
    expect(canRefillWithGems(3, 5, 49)).toBe(false);
  });
});

describe("nextMastery", () => {
  it("increments and caps at 5", () => {
    expect(nextMastery(1)).toBe(2);
    expect(nextMastery(5)).toBe(5);
    expect(nextMastery(null)).toBe(2);
    expect(nextMastery(0)).toBe(2);
  });
});

describe("deterministic ids", () => {
  it("progressId is stable and shared by seed + API", () => {
    expect(progressId("user_default", "es_u1_l1")).toBe("progress:user_default:es_u1_l1");
    // The exact bug from the seed: seed rows and API rows must use the same scheme.
    expect(progressId("user_default", "es_u1_l2")).toBe("progress:user_default:es_u1_l2");
  });

  it("vocabId normalises case and trims", () => {
    expect(vocabId("user_default", "es", " Hola ")).toBe("vocab:user_default:es:hola");
    expect(vocabId("user_default", "es", "Hola")).toBe(vocabId("user_default", "es", "hola"));
  });
});

describe("toDateKey", () => {
  it("formats a local date as YYYY-MM-DD", () => {
    expect(toDateKey(new Date(2026, 2, 5))).toBe("2026-03-05");
  });
});
