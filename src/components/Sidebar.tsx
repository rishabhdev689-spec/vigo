"use client";

import React from "react";
import Image from "next/image";
import {
  Compass,
  Dumbbell,
  Bot,
  Trophy,
  Target,
  BookMarked,
  Sparkles,
  UserRound,
} from "lucide-react";
import { sounds } from "@/lib/sound";

export type NavTab =
  | "learn"
  | "practice"
  | "ai-tutor"
  | "leaderboard"
  | "quests"
  | "vocabulary"
  | "profile";

interface SidebarProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  userXp?: number;
  userDailyGoal?: number;
}

export function Sidebar({ activeTab, onTabChange, userXp = 120, userDailyGoal = 50 }: SidebarProps) {
  const navItems = [
    {
      id: "learn" as NavTab,
      label: "LEARN",
      icon: Compass,
      color: "text-emerald-500",
      activeBg: "bg-emerald-50 text-emerald-600 border-emerald-300",
    },
    {
      id: "practice" as NavTab,
      label: "PRACTICE",
      icon: Dumbbell,
      color: "text-sky-500",
      activeBg: "bg-sky-50 text-sky-600 border-sky-300",
    },
    {
      id: "ai-tutor" as NavTab,
      label: "AI TUTOR",
      icon: Bot,
      color: "text-purple-500",
      badge: "AI 24/7",
      activeBg: "bg-purple-50 text-purple-600 border-purple-300",
    },
    {
      id: "leaderboard" as NavTab,
      label: "LEAGUES",
      icon: Trophy,
      color: "text-amber-500",
      activeBg: "bg-amber-50 text-amber-600 border-amber-300",
    },
    {
      id: "quests" as NavTab,
      label: "QUESTS",
      icon: Target,
      color: "text-rose-500",
      activeBg: "bg-rose-50 text-rose-600 border-rose-300",
    },
    {
      id: "vocabulary" as NavTab,
      label: "WORDS",
      icon: BookMarked,
      color: "text-indigo-500",
      activeBg: "bg-indigo-50 text-indigo-600 border-indigo-300",
    },
    {
      id: "profile" as NavTab,
      label: "PROFILE",
      icon: UserRound,
      color: "text-teal-500",
      activeBg: "bg-teal-50 text-teal-600 border-teal-300",
    },
  ];

  const safeGoal = Math.max(1, userDailyGoal || 50);
  const dailyProgress = Math.min(100, Math.round(((userXp % safeGoal) / safeGoal) * 100));

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex flex-col w-64 lg:w-72 border-r-2 border-slate-200 bg-white min-h-screen p-4 sticky top-0 justify-between">
        <div>
          {/* Brand & Mascot */}
          <div className="flex items-center gap-3 px-3 py-4 mb-4">
            <div className="relative w-11 h-11 rounded-2xl overflow-hidden shadow-md ring-2 ring-emerald-400">
              <Image
                src="/images/mascot.svg"
                alt="Lingo Mascot"
                fill
                className="object-cover"
                priority
              />
            </div>
            <div>
              <div className="text-2xl font-black text-emerald-500 tracking-tight flex items-center gap-1">
                Lingo<span className="text-slate-800">Master</span>
              </div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-400 fill-amber-400" />
                AI-Powered Polyglot
              </div>
            </div>
          </div>

          {/* Nav links */}
          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    sounds.playClick();
                    onTabChange(item.id);
                  }}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl font-extrabold text-sm tracking-wide transition-all border-2 ${
                    isActive
                      ? `${item.activeBg} shadow-sm translate-x-1`
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <Icon className={`w-6 h-6 ${item.color}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-gradient-to-r from-purple-500 to-indigo-500 text-white shadow-xs">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer Widget: Daily XP Goal */}
        <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50 via-teal-50 to-white border-2 border-emerald-200">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-bold uppercase text-emerald-800 tracking-wider">
              Daily XP Goal
            </span>
            <span className="text-xs font-black text-emerald-600">
              {dailyProgress}%
            </span>
          </div>
          <div className="w-full h-3 bg-emerald-100 rounded-full overflow-hidden border border-emerald-200">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-500"
              style={{ width: `${dailyProgress}%` }}
            />
          </div>
          <p className="text-[11px] font-medium text-slate-500 mt-2">
            Earn {userDailyGoal} XP daily to build solid neuro-linguistic memory!
          </p>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t-2 border-slate-200 px-2 py-1.5 flex items-center justify-around shadow-lg">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                sounds.playClick();
                onTabChange(item.id);
              }}
              className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition ${
                isActive ? "text-emerald-600 font-extrabold" : "text-slate-400 font-semibold"
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? item.color : "text-slate-400"}`} />
              <span className="text-[10px] mt-0.5 tracking-tight">{item.label}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
