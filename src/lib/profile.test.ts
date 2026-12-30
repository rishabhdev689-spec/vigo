import { describe, expect, it } from "vitest";
import {
  AVATAR_OPTIONS,
  MAX_BIO_LENGTH,
  MAX_PHOTO_DATA_URL_LENGTH,
  avatarEmoji,
  initialsFor,
  isAvatarId,
  sanitizePhotoDataUrl,
  sanitizeProfileFields,
} from "./profile";

describe("profile photo validation", () => {
  const pngDataUrl = `data:image/png;base64,${Buffer.from("fake png bytes for tests").toString("base64")}`;

  it("accepts PNG, JPEG, WebP and GIF data URLs", () => {
    const payload = Buffer.from("fake image bytes here").toString("base64");
    for (const mime of ["image/png", "image/jpeg", "image/webp", "image/gif"]) {
      const result = sanitizePhotoDataUrl(`data:${mime};base64,${payload}`);
      expect(result.ok, mime).toBe(true);
    }
  });

  it("accepts null and empty string to remove the photo", () => {
    expect(sanitizePhotoDataUrl(null)).toEqual({ ok: true, value: null });
    expect(sanitizePhotoDataUrl("")).toEqual({ ok: true, value: null });
    expect(sanitizePhotoDataUrl("   ")).toEqual({ ok: true, value: null });
  });

  it("rejects SVG, remote URLs, non-base64 and oversized payloads", () => {
    expect(sanitizePhotoDataUrl("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=").ok).toBe(false);
    expect(sanitizePhotoDataUrl("https://example.com/me.png").ok).toBe(false);
    expect(sanitizePhotoDataUrl("data:image/png,notbase64").ok).toBe(false);
    expect(sanitizePhotoDataUrl(42).ok).toBe(false);
    const huge = `data:image/png;base64,${"A".repeat(MAX_PHOTO_DATA_URL_LENGTH)}`;
    expect(sanitizePhotoDataUrl(huge).ok).toBe(false);
  });

  it("rejects an empty image payload", () => {
    expect(sanitizePhotoDataUrl("data:image/png;base64,AAAA").ok).toBe(false);
  });

  it("round-trips a valid PNG data URL unchanged", () => {
    const result = sanitizePhotoDataUrl(`  ${pngDataUrl}  `);
    expect(result).toEqual({ ok: true, value: pngDataUrl });
  });
});

describe("profile field validation", () => {
  it("normalises name and email", () => {
    const result = sanitizeProfileFields({
      name: "  Alex   Learner ",
      email: "  Alex@Example.COM ",
    });
    expect(result).toEqual({
      ok: true,
      fields: { name: "Alex Learner", email: "alex@example.com" },
    });
  });

  it("rejects an empty name and invalid emails", () => {
    expect(sanitizeProfileFields({ name: "   " }).ok).toBe(false);
    expect(sanitizeProfileFields({ name: 123 }).ok).toBe(false);
    expect(sanitizeProfileFields({ email: "not-an-email" }).ok).toBe(false);
    expect(sanitizeProfileFields({ email: "a@b" }).ok).toBe(false);
    expect(sanitizeProfileFields({ email: "a@b.co" }).ok).toBe(true);
  });

  it("allows clearing the email with an empty string", () => {
    expect(sanitizeProfileFields({ email: "" })).toEqual({ ok: true, fields: { email: "" } });
  });

  it("accepts only known avatar ids", () => {
    for (const option of AVATAR_OPTIONS) {
      expect(isAvatarId(option.id)).toBe(true);
    }
    expect(isAvatarId("dragon")).toBe(false);
    expect(isAvatarId(null)).toBe(false);
    expect(sanitizeProfileFields({ avatar: "fox" }).ok).toBe(true);
    expect(sanitizeProfileFields({ avatar: "dragon" }).ok).toBe(false);
  });

  it("enforces length limits on bio, country and learning goal", () => {
    expect(sanitizeProfileFields({ bio: "x".repeat(MAX_BIO_LENGTH) }).ok).toBe(true);
    expect(sanitizeProfileFields({ bio: "x".repeat(MAX_BIO_LENGTH + 1) }).ok).toBe(false);
    expect(sanitizeProfileFields({ country: "India" })).toEqual({
      ok: true,
      fields: { country: "India" },
    });
    expect(sanitizeProfileFields({ learningGoal: "x".repeat(400) }).ok).toBe(false);
  });

  it("returns only the keys present in the body", () => {
    const result = sanitizeProfileFields({ bio: "Hi" });
    expect(result).toEqual({ ok: true, fields: { bio: "Hi" } });
  });

  it("validates avatarUrl through the photo validator", () => {
    expect(sanitizeProfileFields({ avatarUrl: "javascript:alert(1)" }).ok).toBe(false);
    expect(sanitizeProfileFields({ avatarUrl: null })).toEqual({
      ok: true,
      fields: { avatarUrl: null },
    });
  });
});

describe("avatar helpers", () => {
  it("maps avatar ids to emoji with an owl fallback", () => {
    expect(avatarEmoji("owl")).toBe("🦉");
    expect(avatarEmoji("fox")).toBe("🦊");
    expect(avatarEmoji(null)).toBe("🦉");
    expect(avatarEmoji("unknown")).toBe("🦉");
  });

  it("computes initials for the fallback avatar", () => {
    expect(initialsFor("Alex Learner")).toBe("AL");
    expect(initialsFor("Alex")).toBe("AL");
    expect(initialsFor("")).toBe("?");
    expect(initialsFor(null)).toBe("?");
  });
});
