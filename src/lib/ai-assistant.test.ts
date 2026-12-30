import { describe, expect, it, vi } from "vitest";
import {
  ROLEPLAY_KNOWLEDGE,
  getAIChatResponse,
  getExerciseExplanation,
  getScenarioKnowledge,
  normalizeLanguageCode,
} from "./ai-assistant";

describe("normalizeLanguageCode", () => {
  it("normalises BCP-47 codes, names and junk", () => {
    expect(normalizeLanguageCode("es-ES")).toBe("es");
    expect(normalizeLanguageCode("FR")).toBe("fr");
    expect(normalizeLanguageCode("ja-JP")).toBe("ja");
    expect(normalizeLanguageCode("Spanish")).toBe("es");
    expect(normalizeLanguageCode("klingon")).toBe("es");
    expect(normalizeLanguageCode(null)).toBe("es");
  });
});

describe("offline knowledge base coverage", () => {
  it("has a free_chat fallback for every supported language", () => {
    for (const lang of ["en", "es", "fr", "ja", "de", "it", "pt", "zh", "ko"] as const) {
      expect(ROLEPLAY_KNOWLEDGE[lang].free_chat).toBeDefined();
      expect(ROLEPLAY_KNOWLEDGE[lang].free_chat.defaults.length).toBeGreaterThan(0);
      expect(ROLEPLAY_KNOWLEDGE[lang].free_chat.suggested.length).toBeGreaterThan(0);
    }
  });

  it("covers every AI tutor scenario for Spanish (the default language)", () => {
    for (const scenario of [
      "cafe_order",
      "hotel_checkin",
      "speaking_coach",
      "grammar_doctor",
      "free_chat",
    ]) {
      expect(ROLEPLAY_KNOWLEDGE.es[scenario]).toBeDefined();
    }
  });

  it("falls back to free_chat rather than Spanish when a scenario is missing", () => {
    const knowledge = getScenarioKnowledge("fr", "speaking_coach");
    expect(knowledge).toBe(ROLEPLAY_KNOWLEDGE.fr.free_chat);
  });
});

describe("trigger regexes", () => {
  it("does not match the Spanish 'rr' response on any message containing an r", () => {
    const speaking = ROLEPLAY_KNOWLEDGE.es.speaking_coach.responses;
    const rr = speaking.find((r) => r.reply.includes("RR"));
    expect(rr).toBeDefined();
    // "hello" contains an r — the old `/r|rr|perro/i` trigger matched this.
    expect(rr!.trigger.test("hello there")).toBe(false);
    expect(rr!.trigger.test("gracias")).toBe(false);
    expect(rr!.trigger.test("perro")).toBe(true);
    expect(rr!.trigger.test("rr")).toBe(true);
  });

  it("does not match the Spanish 'z/c' response on any message containing a c", () => {
    const speaking = ROLEPLAY_KNOWLEDGE.es.speaking_coach.responses;
    const theta = speaking.find((r) => r.reply.includes("seseo"));
    expect(theta).toBeDefined();
    expect(theta!.trigger.test("hello")).toBe(false);
    expect(theta!.trigger.test("comida")).toBe(false);
    expect(theta!.trigger.test("cerveza")).toBe(true);
    expect(theta!.trigger.test("gracias")).toBe(true);
  });

  it("matches cafe orders in French with word boundaries", () => {
    const fr = ROLEPLAY_KNOWLEDGE.fr.cafe_order.responses;
    expect(fr[0].trigger.test("Je voudrais un café")).toBe(true);
    // "thé" used to be matched by the bare /the/ alternative.
    expect(fr[0].trigger.test("the")).toBe(false);
  });

  it("matches Japanese orders without relying on \\b word boundaries", () => {
    const ja = ROLEPLAY_KNOWLEDGE.ja.cafe_order.responses;
    expect(ja[0].trigger.test("コーヒーをください")).toBe(true);
    expect(ja[0].trigger.test("coffee please")).toBe(true);
    expect(ja[1].trigger.test("緑茶はありますか")).toBe(true);
  });
});

describe("getAIChatResponse (offline fallback)", () => {
  it("answers Spanish cafe orders with a translation and suggestions", async () => {
    const res = await getAIChatResponse(
      "Quiero un café con leche, por favor",
      "es",
      "cafe_order",
      { apiKey: "" }
    );
    expect(res.reply).toContain("café");
    expect(res.reply).toContain("🇬🇧");
    expect(res.audioText.length).toBeGreaterThan(0);
    expect(res.suggestedReplies?.length).toBeGreaterThan(0);
    expect(res.scenario).toBe("cafe_order");
  });

  it("answers in the requested language, not Spanish", async () => {
    const de = await getAIChatResponse("Ich möchte einen Kaffee", "de", "cafe_order", {
      apiKey: "",
    });
    expect(de.reply).toContain("Kaffee");
    expect(de.reply).not.toContain("¡Excelente!");

    const fr = await getAIChatResponse("Je voudrais un café", "fr", "cafe_order", {
      apiKey: "",
    });
    expect(fr.reply).toContain("café");
  });

  it("returns that language's suggestions for unknown scenarios instead of Spanish", async () => {
    const res = await getAIChatResponse("hola", "it", "some_unknown_scenario", { apiKey: "" });
    expect(res.suggestedReplies?.[0]).toMatch(/Sto bene|Raccontami|musica/);
  });

  it("adds a coaching correction for a known Spanish learner mistake", async () => {
    const res = await getAIChatResponse("Yo tener un perro", "es", "free_chat", { apiKey: "" });
    expect(res.correction).toContain("Yo tengo");
  });

  it("uses OpenAI when a key is provided and parses the Pro Tip", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content:
                  "¡Muy bien! ¿Qué más te gusta? (Great! What else do you like?)\n💡 Pro Tip: Use 'me gusta'.",
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const res = await getAIChatResponse("Me gusta el café", "es", "free_chat", {
      apiKey: "test-key",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    expect(fetchImpl).toHaveBeenCalledOnce();
    expect(res.reply).toContain("¡Muy bien!");
    expect(res.correction).toBe("💡 Pro Tip: Use 'me gusta'.");
    expect(res.audioText).not.toContain("(Great!");
  });

  it("falls back to the offline coach when OpenAI fails", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("network down");
    });
    const res = await getAIChatResponse("Quiero un café", "es", "cafe_order", {
      apiKey: "test-key",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(res.reply).toContain("café");
  });
});

describe("getExerciseExplanation", () => {
  it("marks an exact answer correct", async () => {
    const res = await getExerciseExplanation(
      "Type in Spanish",
      "The check, please",
      "La cuenta, por favor",
      "la cuenta por favor",
      "es",
      { apiKey: "" }
    );
    expect(res.verdict).toBe("correct");
    expect(res.breakdown.length).toBeGreaterThan(0);
    expect(res.encouragement.length).toBeGreaterThan(0);
  });

  it("marks a wrong answer incorrect and shows the intended answer", async () => {
    const res = await getExerciseExplanation(
      "Type in Spanish",
      "The check, please",
      "La cuenta, por favor",
      "la mesa",
      "es",
      { apiKey: "" }
    );
    expect(res.verdict).toBe("incorrect");
    expect(res.summary).toContain("La cuenta, por favor");
  });

  it("uses the prompt in the rule text instead of generic boilerplate", async () => {
    const res = await getExerciseExplanation(
      "Translate to English",
      "Quiero un café",
      "I want a coffee",
      "I want a coffee",
      "es",
      { apiKey: "" }
    );
    expect(res.rule).toContain("Translate to English");
  });

  it("uses the OpenAI JSON response when available", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  rule: "Use 'ser' for identity.",
                  breakdown: [{ word: "soy", meaning: "I am (identity)" }],
                  culturalNote: null,
                  encouragement: "Great job!",
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    const res = await getExerciseExplanation(
      "Translate",
      "I am a student",
      "Soy estudiante",
      "soy estudiante",
      "es",
      { apiKey: "test-key", fetchImpl: fetchImpl as unknown as typeof fetch }
    );
    expect(res.rule).toBe("Use 'ser' for identity.");
    expect(res.breakdown[0].word).toBe("soy");
  });
});

describe("new languages (English, Portuguese, Chinese, Korean)", () => {
  it("normalises their codes and names", () => {
    expect(normalizeLanguageCode("en-GB")).toBe("en");
    expect(normalizeLanguageCode("English")).toBe("en");
    expect(normalizeLanguageCode("pt")).toBe("pt");
    expect(normalizeLanguageCode("pt-BR")).toBe("pt");
    expect(normalizeLanguageCode("Portuguese")).toBe("pt");
    expect(normalizeLanguageCode("zh-CN")).toBe("zh");
    expect(normalizeLanguageCode("Chinese")).toBe("zh");
    expect(normalizeLanguageCode("ko-KR")).toBe("ko");
    expect(normalizeLanguageCode("Korean")).toBe("ko");
  });

  it("has every AI tutor scenario for English", () => {
    for (const scenario of [
      "cafe_order",
      "hotel_checkin",
      "speaking_coach",
      "grammar_doctor",
      "free_chat",
    ]) {
      expect(ROLEPLAY_KNOWLEDGE.en[scenario]).toBeDefined();
    }
  });

  it("has all scenarios for pt, zh and ko too", () => {
    for (const lang of ["pt", "zh", "ko"] as const) {
      for (const scenario of [
        "cafe_order",
        "hotel_checkin",
        "speaking_coach",
        "grammar_doctor",
        "free_chat",
      ]) {
        expect(ROLEPLAY_KNOWLEDGE[lang][scenario], `${lang}/${scenario}`).toBeDefined();
      }
    }
  });

  it("answers English cafe orders in English", async () => {
    const res = await getAIChatResponse("Could I have a coffee, please?", "en", "cafe_order", {
      apiKey: "",
    });
    expect(res.reply).toContain("coffee");
    expect(res.reply).not.toContain("¡");
    expect(res.suggestedReplies?.[0]).toMatch(/Could I have|green tea|bill|card/);
  });

  it("answers English grammar questions about articles", async () => {
    const res = await getAIChatResponse("When do I use a and the?", "en", "grammar_doctor", {
      apiKey: "",
    });
    expect(res.reply).toContain("a/an");
    expect(res.reply).toContain("the");
  });

  it("answers Portuguese, Chinese and Korean cafe orders in their language", async () => {
    const pt = await getAIChatResponse("Quero um cafezinho", "pt", "cafe_order", { apiKey: "" });
    expect(pt.reply).toContain("café");

    const zh = await getAIChatResponse("我要一杯咖啡", "zh", "cafe_order", { apiKey: "" });
    expect(zh.reply).toContain("咖啡");

    const ko = await getAIChatResponse("커피 한 잔 주세요", "ko", "cafe_order", { apiKey: "" });
    expect(ko.reply).toContain("커피");
  });

  it("answers Portuguese, Chinese and Korean grammar questions", async () => {
    const pt = await getAIChatResponse("Qual a diferença entre ser e estar?", "pt", "grammar_doctor", {
      apiKey: "",
    });
    expect(pt.reply).toContain("SER");

    const zh = await getAIChatResponse("量词怎么用？", "zh", "grammar_doctor", { apiKey: "" });
    expect(zh.reply).toContain("量词");

    const ko = await getAIChatResponse("존댓말은 언제 써요?", "ko", "grammar_doctor", {
      apiKey: "",
    });
    expect(ko.reply).toContain("존댓말");
  });

  it("never leaks Spanish defaults into English, Portuguese, Chinese or Korean replies", async () => {
    for (const [msg, lang] of [
      ["random text", "en"],
      ["texto aleatório", "pt"],
      ["随便说点什么", "zh"],
      ["아무 말", "ko"],
    ] as const) {
      const res = await getAIChatResponse(msg, lang, "free_chat", { apiKey: "" });
      expect(res.reply, lang).not.toContain("¡Excelente!");
      expect(res.reply, lang).not.toContain("Entendido");
    }
  });
});
