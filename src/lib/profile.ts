/**
 * Profile helpers shared by the API routes and the UI.
 *
 * The profile ("pofile") is the demo user's identity: name, email, avatar,
 * bio, country, learning goals and a custom profile photo uploaded from the
 * browser. Everything here is pure and safe to import on the server or client.
 */

/** Max length of the free-text profile photo data URL (~150 KB raw ≈ 200 KB base64). */
export const MAX_PHOTO_DATA_URL_LENGTH = 200_000;

/** Allowed image mime types for the profile photo. */
export const PHOTO_MIME_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;

/** Emoji avatars offered in the picker (the DB `avatar` column holds one of these). */
export const AVATAR_OPTIONS = [
  { id: "owl", emoji: "🦉", label: "Owl" },
  { id: "fox", emoji: "🦊", label: "Fox" },
  { id: "cat", emoji: "🐱", label: "Cat" },
  { id: "panda", emoji: "🐼", label: "Panda" },
  { id: "koala", emoji: "🐨", label: "Koala" },
  { id: "lion", emoji: "🦁", label: "Lion" },
  { id: "bear", emoji: "🐻", label: "Bear" },
  { id: "dog", emoji: "🐶", label: "Dog" },
  { id: "rabbit", emoji: "🐰", label: "Rabbit" },
  { id: "frog", emoji: "🐸", label: "Frog" },
  { id: "penguin", emoji: "🐧", label: "Penguin" },
  { id: "duck", emoji: "🦆", label: "Duck" },
] as const;

export type AvatarId = (typeof AVATAR_OPTIONS)[number]["id"];

const AVATAR_IDS = AVATAR_OPTIONS.map((a) => a.id);

export const MAX_NAME_LENGTH = 40;
export const MAX_EMAIL_LENGTH = 120;
export const MAX_BIO_LENGTH = 280;
export const MAX_COUNTRY_LENGTH = 40;
export const MAX_LEARNING_GOAL_LENGTH = 120;

/** The emoji shown for an avatar id; falls back to the owl when unknown. */
export function avatarEmoji(avatarId: string | null | undefined): string {
  const match = AVATAR_OPTIONS.find((a) => a.id === (avatarId ?? ""));
  return match ? match.emoji : "🦉";
}

/** True when `value` is one of the offered avatar ids. */
export function isAvatarId(value: unknown): value is AvatarId {
  return typeof value === "string" && (AVATAR_IDS as readonly string[]).includes(value);
}

export interface SanitizedProfileFields {
  name?: string;
  email?: string;
  avatar?: AvatarId;
  bio?: string;
  country?: string;
  learningGoal?: string;
  avatarUrl?: string | null;
}

export type ProfileValidation =
  | { ok: true; fields: SanitizedProfileFields }
  | { ok: false; error: string };

/**
 * Validate and normalise the client-settable profile fields.
 *
 * Only keys present in `body` are returned, so this works for PATCH semantics.
 * Invalid values for one field fail the whole request with a clear message
 * rather than being silently dropped.
 */
export function sanitizeProfileFields(body: Record<string, unknown>): ProfileValidation {
  const fields: SanitizedProfileFields = {};

  if (body.name !== undefined) {
    if (typeof body.name !== "string") return { ok: false, error: "Name must be a string" };
    const name = body.name.trim().replace(/\s+/g, " ");
    if (name.length < 1) return { ok: false, error: "Name cannot be empty" };
    if (name.length > MAX_NAME_LENGTH) {
      return { ok: false, error: `Name must be ${MAX_NAME_LENGTH} characters or fewer` };
    }
    fields.name = name;
  }

  if (body.email !== undefined) {
    if (typeof body.email !== "string") return { ok: false, error: "Email must be a string" };
    const email = body.email.trim().toLowerCase();
    // Empty string clears the email; anything else must look like an address.
    if (email.length > 0) {
      if (email.length > MAX_EMAIL_LENGTH) {
        return { ok: false, error: `Email must be ${MAX_EMAIL_LENGTH} characters or fewer` };
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        return { ok: false, error: "Please enter a valid email address" };
      }
    }
    fields.email = email;
  }

  if (body.avatar !== undefined) {
    if (!isAvatarId(body.avatar)) return { ok: false, error: "Unknown avatar" };
    fields.avatar = body.avatar;
  }

  if (body.bio !== undefined) {
    if (typeof body.bio !== "string") return { ok: false, error: "Bio must be a string" };
    const bio = body.bio.trim();
    if (bio.length > MAX_BIO_LENGTH) {
      return { ok: false, error: `Bio must be ${MAX_BIO_LENGTH} characters or fewer` };
    }
    fields.bio = bio;
  }

  if (body.country !== undefined) {
    if (typeof body.country !== "string") return { ok: false, error: "Country must be a string" };
    const country = body.country.trim();
    if (country.length > MAX_COUNTRY_LENGTH) {
      return { ok: false, error: `Country must be ${MAX_COUNTRY_LENGTH} characters or fewer` };
    }
    fields.country = country;
  }

  if (body.learningGoal !== undefined) {
    if (typeof body.learningGoal !== "string") {
      return { ok: false, error: "Learning goal must be a string" };
    }
    const learningGoal = body.learningGoal.trim();
    if (learningGoal.length > MAX_LEARNING_GOAL_LENGTH) {
      return {
        ok: false,
        error: `Learning goal must be ${MAX_LEARNING_GOAL_LENGTH} characters or fewer`,
      };
    }
    fields.learningGoal = learningGoal;
  }

  if (body.avatarUrl !== undefined) {
    const result = sanitizePhotoDataUrl(body.avatarUrl);
    if (!result.ok) return result;
    fields.avatarUrl = result.value;
  }

  return { ok: true, fields };
}

export type PhotoValidation =
  | { ok: true; value: string | null }
  | { ok: false; error: string };

/**
 * Validate a profile photo.
 *
 * Accepts `null` or `""` (removes the photo) or a base64 data URL of a
 * PNG/JPEG/WebP/GIF image up to `MAX_PHOTO_DATA_URL_LENGTH` characters.
 * Rejects remote URLs and `data:image/svg+xml` (SVG can carry scripts).
 */
export function sanitizePhotoDataUrl(value: unknown): PhotoValidation {
  if (value === null) return { ok: true, value: null };
  if (typeof value !== "string") return { ok: false, error: "Profile photo must be a data URL or null" };

  const trimmed = value.trim();
  if (trimmed === "") return { ok: true, value: null };
  if (trimmed.length > MAX_PHOTO_DATA_URL_LENGTH) {
    return { ok: false, error: "Profile photo is too large (max ~150 KB)" };
  }

  const match = /^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/]+=*)$/.exec(trimmed);
  if (!match) {
    return { ok: false, error: "Profile photo must be a base64 image data URL" };
  }
  const mime = match[1].toLowerCase();
  if (!(PHOTO_MIME_TYPES as readonly string[]).includes(mime)) {
    return { ok: false, error: "Profile photo must be a PNG, JPEG, WebP or GIF image" };
  }
  if (match[2].length < 16) {
    return { ok: false, error: "Profile photo looks empty" };
  }
  return { ok: true, value: trimmed };
}

/** Initials for the fallback avatar (e.g. "Alex Learner" → "AL"). */
export function initialsFor(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
