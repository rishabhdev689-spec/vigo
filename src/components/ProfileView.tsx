"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  Globe2,
  Heart,
  Flame,
  Gem,
  Save,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  UserRound,
  Info,
  BookOpen,
  Languages as LanguagesIcon,
} from "lucide-react";
import { sounds } from "@/lib/sound";
import {
  AVATAR_OPTIONS,
  MAX_BIO_LENGTH,
  MAX_COUNTRY_LENGTH,
  MAX_EMAIL_LENGTH,
  MAX_LEARNING_GOAL_LENGTH,
  MAX_NAME_LENGTH,
  avatarEmoji,
  sanitizePhotoDataUrl,
} from "@/lib/profile";

export interface ProfileUser {
  id: string;
  name: string;
  email?: string | null;
  avatar?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  country?: string | null;
  learningGoal?: string | null;
  targetLanguage: string;
  hearts: number;
  maxHearts: number;
  gems: number;
  xp: number;
  streak: number;
  dailyGoalXp: number;
  league: string;
  createdAt?: string | null;
}

export interface ProfileLanguage {
  code: string;
  name: string;
  flag: string;
  nativeName: string;
}

interface ProfileViewProps {
  user: ProfileUser;
  languages: ProfileLanguage[];
  /** Called after a successful PATCH so the parent can refresh shared state. */
  onProfileSaved?: (updated: Partial<ProfileUser>) => void;
}

const DAILY_GOAL_OPTIONS = [20, 30, 50, 100];
const MAX_PHOTO_FILE_BYTES = 100 * 1024; // 100 KB raw → ~134 KB base64

function formatMemberSince(date?: string | null): string {
  if (!date) return "—";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
}

export function ProfileView({ user, languages, onProfileSaved }: ProfileViewProps) {
  const [name, setName] = useState(user.name ?? "");
  const [email, setEmail] = useState(user.email ?? "");
  const [country, setCountry] = useState(user.country ?? "");
  const [learningGoal, setLearningGoal] = useState(user.learningGoal ?? "");
  const [bio, setBio] = useState(user.bio ?? "");
  const [avatar, setAvatar] = useState(user.avatar ?? "owl");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user.avatarUrl ?? null);
  const [dailyGoalXp, setDailyGoalXp] = useState(user.dailyGoalXp ?? 50);

  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentLang = useMemo(
    () => languages.find((l) => l.code === user.targetLanguage),
    [languages, user.targetLanguage]
  );

  const isDirty =
    name.trim() !== (user.name ?? "") ||
    email.trim().toLowerCase() !== (user.email ?? "").toLowerCase() ||
    country.trim() !== (user.country ?? "") ||
    learningGoal.trim() !== (user.learningGoal ?? "") ||
    bio.trim() !== (user.bio ?? "") ||
    avatar !== (user.avatar ?? "owl") ||
    (avatarUrl ?? null) !== (user.avatarUrl ?? null) ||
    dailyGoalXp !== (user.dailyGoalXp ?? 50);

  const handlePhotoPicked = (file: File | undefined) => {
    setPhotoError(null);
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
      setPhotoError("Please choose a PNG, JPEG, WebP or GIF image.");
      return;
    }
    if (file.size > MAX_PHOTO_FILE_BYTES) {
      setPhotoError("That photo is larger than 100 KB. Choose a smaller image or resize it first.");
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setPhotoError("Couldn't read that file — please try another image.");
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const check = sanitizePhotoDataUrl(result);
      if (!check.ok) {
        setPhotoError(check.error);
        return;
      }
      setAvatarUrl(check.value);
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setPhotoError(null);
    setAvatarUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/user", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          country,
          learningGoal,
          bio,
          avatar,
          avatarUrl,
          dailyGoalXp,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload.error || `Couldn't save your profile (${res.status})`);
      }
      sounds.playCorrect?.();
      setSavedAt(Date.now());
      onProfileSaved?.({
        name: payload.name ?? name,
        email: payload.email ?? email,
        country: payload.country ?? country,
        learningGoal: payload.learningGoal ?? learningGoal,
        bio: payload.bio ?? bio,
        avatar: payload.avatar ?? avatar,
        avatarUrl: payload.avatarUrl ?? avatarUrl,
        dailyGoalXp: payload.dailyGoalXp ?? dailyGoalXp,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const displayInitials = (name.trim() || "?").slice(0, 2).toUpperCase();
  const shownAvatar = avatarUrl || avatarEmoji(avatar);

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-8 space-y-6">
      {/* Title */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl md:text-3xl font-black text-slate-800 tracking-tight flex items-center gap-2">
            <UserRound className="w-7 h-7 text-teal-500" />
            My profile
          </h1>
          <p className="text-sm font-semibold text-slate-400 mt-1">
            Customise how you look and what we know about you.
          </p>
        </div>
        {savedAt && (
          <span className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-50 border-2 border-emerald-200 text-emerald-700 text-xs font-black px-3 py-1.5">
            <Check className="w-4 h-4" /> Profile saved
          </span>
        )}
      </div>

      {/* Header card with photo */}
      <section className="rounded-3xl border-2 border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="h-24 bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400" />
        <div className="px-5 md:px-7 pb-6 -mt-12 flex flex-col sm:flex-row sm:items-end gap-4">
          <div className="relative">
            <div className="w-24 h-24 rounded-3xl bg-white p-1.5 shadow-md ring-2 ring-white">
              <div className="w-full h-full rounded-2xl bg-emerald-500 flex items-center justify-center text-4xl overflow-hidden">
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- data URL, not a remote asset
                  <img src={avatarUrl} alt="Profile photo" className="w-full h-full object-cover" />
                ) : (
                  <span aria-hidden>{shownAvatar}</span>
                )}
              </div>
            </div>
          </div>
          <div className="flex-1 pb-1 min-w-0">
            <div className="text-xl font-black text-slate-800 truncate flex items-center gap-2">
              {name.trim() || "Learner"}
              <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
                Demo profile
              </span>
            </div>
            <div className="text-xs font-bold text-slate-400 truncate">
              {email || "No email saved"} · Member since {formatMemberSince(user.createdAt)}
            </div>
          </div>
          <div className="flex items-center gap-2 pb-1">
            <button
              type="button"
              onClick={() => {
                sounds.playClick?.();
                fileInputRef.current?.click();
              }}
              className="inline-flex items-center gap-2 rounded-2xl border-2 border-slate-200 px-4 py-2 text-xs font-black uppercase tracking-wide text-slate-600 hover:bg-slate-50 transition"
            >
              <Camera className="w-4 h-4" /> {avatarUrl ? "Change photo" : "Add photo"}
            </button>
            {avatarUrl && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick?.();
                  handleRemovePhoto();
                }}
                className="inline-flex items-center gap-2 rounded-2xl border-2 border-rose-200 px-3 py-2 text-xs font-black uppercase tracking-wide text-rose-500 hover:bg-rose-50 transition"
              >
                <Trash2 className="w-4 h-4" /> Remove
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => handlePhotoPicked(e.target.files?.[0])}
            />
          </div>
        </div>
        {photoError && (
          <div className="px-5 md:px-7 pb-5">
            <p className="text-xs font-bold text-rose-600 bg-rose-50 border-2 border-rose-200 rounded-2xl px-3 py-2">
              {photoError}
            </p>
          </div>
        )}
      </section>

      {/* Customise form */}
      <form onSubmit={handleSave} className="rounded-3xl border-2 border-slate-200 bg-white shadow-sm p-5 md:p-7 space-y-6">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-amber-500" />
          <h2 className="font-black text-slate-800 tracking-tight">Customise profile</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="block">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              Display name
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={MAX_NAME_LENGTH}
              placeholder="e.g. Alex Learner"
              className="mt-1 w-full rounded-2xl border-2 border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 focus:border-emerald-400 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              Email
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={MAX_EMAIL_LENGTH}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-2xl border-2 border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 focus:border-emerald-400 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              Country
            </span>
            <input
              type="text"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              maxLength={MAX_COUNTRY_LENGTH}
              placeholder="e.g. India"
              className="mt-1 w-full rounded-2xl border-2 border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 focus:border-emerald-400 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              Daily XP goal
            </span>
            <select
              value={dailyGoalXp}
              onChange={(e) => setDailyGoalXp(Number(e.target.value))}
              className="mt-1 w-full rounded-2xl border-2 border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 bg-white focus:border-emerald-400 focus:outline-none"
            >
              {DAILY_GOAL_OPTIONS.map((xp) => (
                <option key={xp} value={xp}>
                  {xp} XP per day
                </option>
              ))}
              {!DAILY_GOAL_OPTIONS.includes(dailyGoalXp) && (
                <option value={dailyGoalXp}>{dailyGoalXp} XP per day</option>
              )}
            </select>
          </label>
        </div>

        <label className="block">
          <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
            Learning goal
          </span>
          <input
            type="text"
            value={learningGoal}
            onChange={(e) => setLearningGoal(e.target.value)}
            maxLength={MAX_LEARNING_GOAL_LENGTH}
            placeholder="Why are you learning? e.g. Speak English at work"
            className="mt-1 w-full rounded-2xl border-2 border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 focus:border-emerald-400 focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-slate-400">
            <span>About me</span>
            <span className="font-bold normal-case tracking-normal">
              {bio.trim().length}/{MAX_BIO_LENGTH}
            </span>
          </span>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={MAX_BIO_LENGTH}
            rows={3}
            placeholder="A few words about yourself and your learning journey…"
            className="mt-1 w-full rounded-2xl border-2 border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 focus:border-emerald-400 focus:outline-none resize-none"
          />
        </label>

        {/* Avatar picker */}
        <div>
          <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
            Avatar
          </span>
          <div className="mt-2 flex flex-wrap gap-2">
            {AVATAR_OPTIONS.map((option) => {
              const selected = option.id === avatar && !avatarUrl;
              return (
                <button
                  key={option.id}
                  type="button"
                  title={option.label}
                  aria-label={option.label}
                  aria-pressed={option.id === avatar}
                  onClick={() => {
                    sounds.playClick?.();
                    setAvatar(option.id);
                    // Choosing an emoji avatar replaces the uploaded photo.
                    setAvatarUrl(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className={`w-11 h-11 rounded-2xl text-2xl flex items-center justify-center border-2 transition ${
                    option.id === avatar
                      ? "border-emerald-400 bg-emerald-50 scale-105"
                      : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                  } ${selected ? "ring-2 ring-emerald-300" : ""}`}
                >
                  <span aria-hidden>{option.emoji}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] font-semibold text-slate-400 mt-2">
            Pick an emoji avatar, or upload a photo above (PNG, JPEG, WebP or GIF up to 100 KB).
            {avatarUrl ? " Your uploaded photo is shown instead of the emoji." : ""}
          </p>
        </div>

        {error && (
          <p className="text-xs font-bold text-rose-600 bg-rose-50 border-2 border-rose-200 rounded-2xl px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="text-[11px] font-semibold text-slate-400">
            {isDirty ? "You have unsaved changes." : "Everything is saved."}
          </p>
          <button
            type="submit"
            disabled={saving || !isDirty}
            onClick={() => sounds.playClick?.()}
            className="duo-btn-green inline-flex items-center gap-2 px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving…" : "Save details"}
          </button>
        </div>
      </form>

      {/* About details */}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-3xl border-2 border-slate-200 bg-white shadow-sm p-5 md:p-6">
          <h2 className="font-black text-slate-800 tracking-tight flex items-center gap-2 mb-4">
            <UserRound className="w-5 h-5 text-teal-500" /> About you
          </h2>
          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="font-semibold text-slate-400">Display name</dt>
              <dd className="font-black text-slate-700 text-right truncate">{name.trim() || "—"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="font-semibold text-slate-400">Email</dt>
              <dd className="font-black text-slate-700 text-right truncate">{email.trim() || "—"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="font-semibold text-slate-400 flex items-center gap-1">
                <Globe2 className="w-4 h-4" /> Country
              </dt>
              <dd className="font-black text-slate-700 text-right truncate">{country.trim() || "—"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="font-semibold text-slate-400 flex items-center gap-1">
                <LanguagesIcon className="w-4 h-4" /> Learning
              </dt>
              <dd className="font-black text-slate-700 text-right truncate">
                {currentLang ? `${currentLang.flag} ${currentLang.name}` : user.targetLanguage}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="font-semibold text-slate-400 flex items-center gap-1">
                <Target className="w-4 h-4" /> Goal
              </dt>
              <dd className="font-black text-slate-700 text-right truncate">
                {learningGoal.trim() || "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="font-semibold text-slate-400">Bio</dt>
              <dd className="font-black text-slate-700 text-right">
                {bio.trim() || <span className="font-semibold text-slate-300">Not set</span>}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="font-semibold text-slate-400">Member since</dt>
              <dd className="font-black text-slate-700 text-right">{formatMemberSince(user.createdAt)}</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-3xl border-2 border-slate-200 bg-white shadow-sm p-5 md:p-6">
          <h2 className="font-black text-slate-800 tracking-tight flex items-center gap-2 mb-4">
            <Trophy className="w-5 h-5 text-amber-500" /> Your progress
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-amber-50 border-2 border-amber-100 p-3">
              <div className="text-[10px] font-black uppercase tracking-wider text-amber-600 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5" /> Streak
              </div>
              <div className="text-xl font-black text-slate-800">{user.streak} days</div>
            </div>
            <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-100 p-3">
              <div className="text-[10px] font-black uppercase tracking-wider text-emerald-600 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Total XP
              </div>
              <div className="text-xl font-black text-slate-800">{user.xp}</div>
            </div>
            <div className="rounded-2xl bg-sky-50 border-2 border-sky-100 p-3">
              <div className="text-[10px] font-black uppercase tracking-wider text-sky-600 flex items-center gap-1">
                <Gem className="w-3.5 h-3.5" /> Gems
              </div>
              <div className="text-xl font-black text-slate-800">{user.gems}</div>
            </div>
            <div className="rounded-2xl bg-rose-50 border-2 border-rose-100 p-3">
              <div className="text-[10px] font-black uppercase tracking-wider text-rose-600 flex items-center gap-1">
                <Heart className="w-3.5 h-3.5" /> Hearts
              </div>
              <div className="text-xl font-black text-slate-800">
                {user.hearts}/{user.maxHearts}
              </div>
            </div>
          </div>
          <div className="mt-4 rounded-2xl bg-slate-50 border-2 border-slate-100 p-3 text-xs font-semibold text-slate-500 space-y-1">
            <div className="flex justify-between">
              <span>League</span>
              <span className="font-black text-slate-700">{user.league}</span>
            </div>
            <div className="flex justify-between">
              <span>Daily XP goal</span>
              <span className="font-black text-slate-700">{dailyGoalXp} XP</span>
            </div>
            <div className="flex justify-between">
              <span>Initials fallback</span>
              <span className="font-black text-slate-700">{displayInitials}</span>
            </div>
          </div>
        </section>
      </div>

      {/* About the app */}
      <section className="rounded-3xl border-2 border-slate-200 bg-white shadow-sm p-5 md:p-6">
        <h2 className="font-black text-slate-800 tracking-tight flex items-center gap-2 mb-3">
          <Info className="w-5 h-5 text-sky-500" /> About LingoMaster
        </h2>
        <p className="text-sm font-semibold text-slate-500 leading-relaxed">
          LingoMaster is a gamified AI language-learning demo: a progressive lesson path with hearts,
          streaks, gems, quests, leagues, a vocabulary notebook and a 24/7 AI tutor. Your profile details
          are stored in the app database and survive restarts.
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-3 text-xs font-bold text-slate-600">
          <div className="rounded-2xl bg-slate-50 border-2 border-slate-100 px-3 py-2.5 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-500" /> Version 0.1.0
          </div>
          <div className="rounded-2xl bg-slate-50 border-2 border-slate-100 px-3 py-2.5 flex items-center gap-2">
            <LanguagesIcon className="w-4 h-4 text-sky-500" /> {languages.length || 9} languages
          </div>
          <div className="rounded-2xl bg-slate-50 border-2 border-slate-100 px-3 py-2.5 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" /> AI tutor · offline + OpenAI
          </div>
        </div>
      </section>
    </div>
  );
}
