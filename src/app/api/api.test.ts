import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Route-level smoke tests that do not need a database.
 *
 * - Every DB-backed route must answer 503 (not crash) when DATABASE_URL is unset.
 * - /api/ai/explain runs entirely offline and validates its body.
 */

describe("routes without a database", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.doMock("@/db", () => ({
      getDb: () => null,
      getPool: () => null,
      isDatabaseConfigured: () => false,
      closeDb: async () => {},
    }));
  });

  afterEach(() => {
    vi.doUnmock("@/db");
  });

  it("GET /api/health returns 503 with dbConfigured=false", async () => {
    const { GET } = await import("./health/route");
    const res = await GET();
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.dbConfigured).toBe(false);
  });

  it("DB-backed routes return 503 JSON instead of throwing", async () => {
    const cases: [string, string, () => Promise<Response>][] = [];
    const user = await import("./user/route");
    cases.push(["user", "GET", () => user.GET()]);
    const languages = await import("./languages/route");
    cases.push(["languages", "GET", () => languages.GET()]);
    const path = await import("./path/route");
    cases.push(["path", "GET", () => path.GET(new Request("http://localhost/api/path"))]);
    const leaderboard = await import("./leaderboard/route");
    cases.push(["leaderboard", "GET", () => leaderboard.GET()]);
    const hearts = await import("./hearts/route");
    cases.push([
      "hearts",
      "POST",
      () =>
        hearts.POST(
          new Request("http://localhost/api/hearts", {
            method: "POST",
            body: JSON.stringify({ action: "lose" }),
          })
        ),
    ]);
    const vocab = await import("./vocabulary/route");
    cases.push(["vocabulary", "GET", () => vocab.GET(new Request("http://localhost/api/vocabulary"))]);
    const practice = await import("./practice/route");
    cases.push(["practice", "GET", () => practice.GET(new Request("http://localhost/api/practice"))]);
    const chat = await import("./ai/chat/route");
    cases.push(["ai/chat", "GET", () => chat.GET(new Request("http://localhost/api/ai/chat"))]);
    const lesson = await import("./lessons/[lessonId]/route");
    cases.push([
      "lessons/[lessonId]",
      "GET",
      () => lesson.GET(new Request("http://localhost/api/lessons/es_u1_l1"), { params: Promise.resolve({ lessonId: "es_u1_l1" }) }),
    ]);

    for (const [name, method, call] of cases) {
      const res = await call();
      expect(res.status, `${method} ${name} status`).toBe(503);
      const body = await res.json();
      expect(body.error, `${name} error message`).toBeTruthy();
      expect(body.hint, `${name} hint`).toContain("DATABASE_URL");
    }
  });
});

describe("POST /api/ai/explain (offline)", () => {
  it("requires targetText", async () => {
    const { POST } = await import("./ai/explain/route");
    const res = await POST(
      new Request("http://localhost/api/ai/explain", {
        method: "POST",
        body: JSON.stringify({ prompt: "Translate", userAnswer: "hola" }),
      })
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("targetText");
  });

  it("grades an answer without OpenAI configured", async () => {
    const { POST } = await import("./ai/explain/route");
    const res = await POST(
      new Request("http://localhost/api/ai/explain", {
        method: "POST",
        body: JSON.stringify({
          prompt: "Type in Spanish",
          sourceText: "The check, please",
          targetText: "La cuenta, por favor",
          userAnswer: "la cuenta por favor",
          languageCode: "es",
        }),
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.verdict).toBe("correct");
  });

  it("handles an empty body without throwing", async () => {
    const { POST } = await import("./ai/explain/route");
    const res = await POST(new Request("http://localhost/api/ai/explain", { method: "POST" }));
    expect(res.status).toBe(400);
  });
});
