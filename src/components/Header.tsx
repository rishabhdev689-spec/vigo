"use client";

import React, { useState } from "react";
import { Flame, Gem, Heart, Volume2, VolumeX, ChevronDown, Check } from "lucide-react";
import { sounds } from "@/lib/sound";
import { avatarEmoji } from "@/lib/profile";

interface HeaderProps {
  user: {
    name: string;
    targetLanguage: string;
    hearts: number;
    maxHearts: number;
    gems: number;
    xp: number;
    streak: number;
    soundEnabled: boolean;
    avatar?: string | null;
    avatarUrl?: string | null;
  } | null;
  languages: {
    code: string;
    name: string;
    flag: string;
    nativeName: string;
  }[];
  onLanguageChange: (code: string) => void;
  onOpenHeartModal: () => void;
  onSoundToggle: () => void;
}

export function Header({
  user,
  languages,
  onLanguageChange,
  onOpenHeartModal,
  onSoundToggle,
}: HeaderProps) {
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [streakDropdownOpen, setStreakDropdownOpen] = useState(false);

  const currentLang =
    languages.find((l) => l.code === user?.targetLanguage) ||
    languages[0] || {
      code: "es",
      name: "Spanish",
      flag: "🇪🇸",
      nativeName: "Español",
    };

  // Keep the dropdown usable even before /api/languages resolves.
  const languageOptions = languages.length > 0 ? languages : [currentLang];

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b-2 border-slate-200 px-4 lg:px-8 py-3">
      <div className="max-w-6xl mx-auto flex items-center justify-between">
        {/* Left: Language Selector */}
        <div className="relative">
          <button
            onClick={() => {
              sounds.playClick();
              setLangDropdownOpen(!langDropdownOpen);
              setStreakDropdownOpen(false);
            }}
            className="flex items-center gap-2.5 px-3 py-1.5 rounded-2xl hover:bg-slate-100 transition border border-transparent hover:border-slate-200 font-bold text-slate-700"
          >
            <span className="text-2xl">{currentLang.flag}</span>
            <span className="hidden sm:inline font-bold text-sm tracking-wide">
              {currentLang.name}
            </span>
            <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${langDropdownOpen ? "rotate-180" : ""}`} />
          </button>

          {/* Language dropdown menu */}
          {langDropdownOpen && (
            <div className="absolute left-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border-2 border-slate-200 p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="text-xs font-bold uppercase text-slate-400 px-3 py-1.5">
                I want to learn
              </div>
              {languageOptions.map((lang) => {
                const isSelected = lang.code === user?.targetLanguage;
                return (
                  <button
                    key={lang.code}
                    onClick={() => {
                      sounds.playClick();
                      onLanguageChange(lang.code);
                      setLangDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left font-semibold text-sm transition ${
                      isSelected
                        ? "bg-sky-50 text-sky-600 border border-sky-200"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-xl">{lang.flag}</span>
                      <div>
                        <div className="font-bold text-slate-800">
                          {lang.name}
                          {lang.code === "en" && (
                            <span className="ml-2 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-emerald-700">
                              Popular
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400">{lang.nativeName}</div>
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-sky-600" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Center / Right stats indicators */}
        <div className="flex items-center gap-2 sm:gap-4 md:gap-6">
          {/* Streak indicator */}
          <div className="relative">
            <button
              onClick={() => {
                sounds.playClick();
                setStreakDropdownOpen(!streakDropdownOpen);
                setLangDropdownOpen(false);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl hover:bg-amber-50 text-amber-500 font-extrabold text-sm md:text-base transition"
            >
              <Flame className="w-5 h-5 fill-amber-500 text-amber-500 animate-pulse" />
              <span>{user?.streak ?? 1}</span>
            </button>

            {streakDropdownOpen && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border-2 border-slate-200 p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-150 text-slate-700">
                <div className="flex items-center gap-2 mb-2">
                  <Flame className="w-6 h-6 fill-amber-500 text-amber-500" />
                  <span className="font-extrabold text-lg text-slate-800">
                    {user?.streak ?? 1} Day Streak!
                  </span>
                </div>
                <p className="text-xs text-slate-500 mb-3">
                  Practice daily to keep your flame blazing and build long-term memory fluency!
                </p>
                <div className="grid grid-cols-7 gap-1 text-center font-bold text-xs text-slate-500">
                  {["M", "T", "W", "T", "F", "S", "S"].map((day, i) => (
                    <div
                      key={i}
                      className={`py-1.5 rounded-lg ${
                        i <= (user?.streak ?? 1) % 7
                          ? "bg-amber-500 text-white"
                          : "bg-slate-100 text-slate-400"
                      }`}
                    >
                      {day}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Gems indicator */}
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-sky-500 font-extrabold text-sm md:text-base">
            <Gem className="w-5 h-5 fill-sky-500 text-sky-500" />
            <span>{user?.gems ?? 0}</span>
          </div>

          {/* Hearts indicator */}
          <button
            onClick={() => {
              sounds.playClick();
              onOpenHeartModal();
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl font-extrabold text-sm md:text-base transition ${
              (user?.hearts ?? 5) <= 1
                ? "bg-rose-100 text-rose-600 animate-bounce"
                : "text-rose-500 hover:bg-rose-50"
            }`}
            title="Click to refill hearts"
          >
            <Heart className="w-5 h-5 fill-rose-500 text-rose-500" />
            <span>{user?.hearts ?? 5}</span>
          </button>

          {/* Audio toggle button */}
          <button
            onClick={() => {
              onSoundToggle();
            }}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
            title={user?.soundEnabled ? "Mute sounds" : "Enable sounds"}
          >
            {user?.soundEnabled ? (
              <Volume2 className="w-5 h-5 text-emerald-600" />
            ) : (
              <VolumeX className="w-5 h-5 text-slate-400" />
            )}
          </button>

          {/* User Avatar (uploaded photo → emoji avatar → owl) */}
          <div className="flex items-center gap-2 pl-2 border-l-2 border-slate-200">
            <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center text-white font-extrabold text-sm shadow-sm ring-2 ring-emerald-300 overflow-hidden">
              {user?.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- data URL, not a remote asset
                <img
                  src={user.avatarUrl}
                  alt="Your profile photo"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span aria-hidden>{avatarEmoji(user?.avatar)}</span>
              )}
            </div>
            <span className="hidden md:inline font-bold text-xs text-slate-600">
              {user?.name?.split(" ")[0] || "Learner"}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
