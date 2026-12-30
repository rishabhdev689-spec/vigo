"use client";

import React, { useState } from "react";
import {
  BookOpen,
  Check,
  Lock,
  Star,
  Trophy,
  Coffee,
  Mic,
  Headphones,
  Compass,
  Sparkles,
  Flame,
  Award,
  ChevronRight,
} from "lucide-react";
import { sounds } from "@/lib/sound";
import { UnitGuidebookModal } from "./UnitGuidebookModal";

interface LessonNode {
  id: string;
  unitId: string;
  lessonNumber: number;
  title: string;
  topic: string;
  type: string;
  xpReward: number;
  icon: string;
  status: "locked" | "unlocked" | "completed";
  stars: number;
}

interface Unit {
  id: string;
  languageCode?: string;
  unitNumber: number;
  title: string;
  description: string;
  color: string;
  lessons: LessonNode[];
  progressPercent: number;
}

interface PathViewProps {
  units: Unit[];
  currentLanguage: {
    name: string;
    flag: string;
    code: string;
  };
  userXp: number;
  userStreak: number;
  onSelectLesson: (lessonId: string) => void;
  onOpenLeaderboard: () => void;
  onOpenQuests: () => void;
}

export function PathView({
  units,
  currentLanguage,
  userXp,
  userStreak,
  onSelectLesson,
  onOpenLeaderboard,
  onOpenQuests,
}: PathViewProps) {
  const [selectedGuidebookUnit, setSelectedGuidebookUnit] = useState<Unit | null>(null);

  // Icon map
  const getIcon = (iconName: string) => {
    switch (iconName) {
      case "coffee":
        return Coffee;
      case "mic":
        return Mic;
      case "headphones":
        return Headphones;
      case "compass":
        return Compass;
      case "trophy":
        return Trophy;
      default:
        return BookOpen;
    }
  };

  // Unit theme color styling
  const getUnitTheme = (color: string) => {
    switch (color) {
      case "amber":
        return {
          bg: "bg-amber-500",
          border: "border-amber-600",
          btnColor: "duo-btn-amber",
          lightBg: "bg-amber-50",
          textColor: "text-amber-600",
        };
      case "blue":
        return {
          bg: "bg-sky-500",
          border: "border-sky-600",
          btnColor: "duo-btn-blue",
          lightBg: "bg-sky-50",
          textColor: "text-sky-600",
        };
      case "purple":
        return {
          bg: "bg-purple-500",
          border: "border-purple-600",
          btnColor: "duo-btn-purple",
          lightBg: "bg-purple-50",
          textColor: "text-purple-600",
        };
      case "rose":
        return {
          bg: "bg-rose-500",
          border: "border-rose-600",
          btnColor: "duo-btn-rose",
          lightBg: "bg-rose-50",
          textColor: "text-rose-600",
        };
      default:
        return {
          bg: "bg-emerald-500",
          border: "border-emerald-600",
          btnColor: "duo-btn-green",
          lightBg: "bg-emerald-50",
          textColor: "text-emerald-600",
        };
    }
  };

  // Sinusoidal offsets for classic Duolingo winding road
  const getXOffsetClass = (index: number) => {
    const pattern = [0, 45, 75, 45, 0, -45, -75, -45];
    const offset = pattern[index % pattern.length];
    return offset;
  };

  return (
    <div className="flex justify-center gap-8 max-w-6xl mx-auto py-6 px-4">
      {/* Central Learning Road */}
      <div className="w-full max-w-xl flex flex-col items-center">
        {units.map((unit) => {
          const theme = getUnitTheme(unit.color);

          return (
            <div key={unit.id} className="w-full mb-12">
              {/* Unit Header Card */}
              <div
                className={`w-full rounded-3xl p-5 ${theme.bg} text-white shadow-lg border-b-6 ${theme.border} mb-8 transition-transform hover:-translate-y-0.5`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <span className="text-xs font-black uppercase tracking-widest text-white/80">
                      Unit {unit.unitNumber}
                    </span>
                    <h2 className="text-xl md:text-2xl font-black">{unit.title}</h2>
                  </div>
                  <button
                    onClick={() => {
                      sounds.playClick();
                      setSelectedGuidebookUnit(unit);
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-white/20 hover:bg-white/30 text-white font-black text-xs uppercase tracking-wider backdrop-blur-xs transition"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>Guidebook</span>
                  </button>
                </div>
                <p className="text-xs md:text-sm text-white/90 font-medium">
                  {unit.description}
                </p>

                {/* Unit Progress Bar */}
                <div className="mt-4 flex items-center gap-3">
                  <div className="flex-1 h-2.5 bg-black/20 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-white rounded-full transition-all duration-500"
                      style={{ width: `${unit.progressPercent}%` }}
                    />
                  </div>
                  <span className="text-xs font-black">{unit.progressPercent}%</span>
                </div>
              </div>

              {/* Lesson Nodes Path */}
              <div className="flex flex-col items-center space-y-7 relative">
                {unit.lessons.map((lesson, idx) => {
                  const IconComponent = getIcon(lesson.icon);
                  const isLocked = lesson.status === "locked";
                  const isUnlocked = lesson.status === "unlocked";
                  const isCompleted = lesson.status === "completed";
                  const xOffset = getXOffsetClass(idx);

                  return (
                    <div
                      key={lesson.id}
                      className="relative flex flex-col items-center"
                      style={{ transform: `translateX(${xOffset}px)` }}
                    >
                      {/* Active "START" speech bubble pointer */}
                      {isUnlocked && (
                        <div className="absolute -top-9 z-20 animate-bounce">
                          <div
                            className={`px-3 py-1 rounded-xl ${theme.bg} text-white font-black text-[11px] uppercase tracking-wider shadow-md`}
                          >
                            Start
                            <div
                              className={`w-2 h-2 ${theme.bg} transform rotate-45 mx-auto -mb-1`}
                            />
                          </div>
                        </div>
                      )}

                      {/* 3D Round Lesson Button */}
                      <button
                        disabled={isLocked}
                        onClick={() => {
                          sounds.playClick();
                          onSelectLesson(lesson.id);
                        }}
                        className={`w-20 h-20 rounded-full flex items-center justify-center transition-all duration-150 relative ${
                          isCompleted
                            ? "bg-amber-400 border-b-6 border-amber-600 text-white shadow-md hover:scale-105 active:border-b-0 active:translate-y-1.5"
                            : isUnlocked
                            ? `${theme.bg} border-b-6 ${theme.border} text-white shadow-lg ring-4 ring-emerald-200 hover:scale-105 active:border-b-0 active:translate-y-1.5`
                            : "bg-slate-200 border-b-6 border-slate-300 text-slate-400 cursor-not-allowed"
                        }`}
                      >
                        {isLocked ? (
                          <Lock className="w-8 h-8 text-slate-400" />
                        ) : isCompleted ? (
                          <Check className="w-9 h-9 stroke-[3.5] text-white" />
                        ) : (
                          <IconComponent className="w-8 h-8" />
                        )}
                      </button>

                      {/* Stars underneath */}
                      {isCompleted && (
                        <div className="flex gap-0.5 mt-1">
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              className={`w-3.5 h-3.5 ${
                                s <= lesson.stars
                                  ? "fill-amber-400 text-amber-500"
                                  : "text-slate-300"
                              }`}
                            />
                          ))}
                        </div>
                      )}

                      {/* Title label */}
                      <div className="text-[11px] font-extrabold text-slate-600 mt-1 max-w-[120px] text-center truncate">
                        {lesson.title}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Right Desktop Companion Sidebar */}
      <div className="hidden lg:flex flex-col w-80 space-y-5">
        {/* Streak card */}
        <div className="p-4 rounded-3xl bg-white border-2 border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Flame className="w-6 h-6 text-amber-500 fill-amber-500" />
              <span className="font-extrabold text-sm text-slate-800">
                {userStreak} Day Streak
              </span>
            </div>
            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
              Active
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Practice every day to keep your streak alive and sharpen your mind!
          </p>
        </div>

        {/* League snippet */}
        <div className="p-4 rounded-3xl bg-white border-2 border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-sky-500 fill-sky-100" />
              <span className="font-extrabold text-sm text-slate-800">
                Sapphire League
              </span>
            </div>
            <button
              onClick={onOpenLeaderboard}
              className="text-xs font-extrabold text-sky-600 hover:text-sky-700 flex items-center"
            >
              View <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50">
              <div className="flex items-center gap-2 font-bold text-slate-700">
                <span className="text-amber-500">#1</span>
                <span>Mateo Silva</span>
              </div>
              <span className="font-black text-slate-600">540 XP</span>
            </div>
            <div className="flex items-center justify-between p-2 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="flex items-center gap-2 font-black text-emerald-700">
                <span>#5</span>
                <span>You (Alex)</span>
              </div>
              <span className="font-black text-emerald-600">{userXp} XP</span>
            </div>
          </div>
        </div>

        {/* Daily Quests widget */}
        <div className="p-4 rounded-3xl bg-white border-2 border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-purple-500" />
              <span className="font-extrabold text-sm text-slate-800">
                Daily Quests
              </span>
            </div>
            <button
              onClick={onOpenQuests}
              className="text-xs font-extrabold text-purple-600 hover:text-purple-700 flex items-center"
            >
              All <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-2.5 mt-3">
            <div>
              <div className="flex justify-between text-xs font-bold text-slate-600 mb-1">
                <span>Earn 50 XP</span>
                <span className="text-purple-600">30/50 XP</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-purple-500 rounded-full" style={{ width: "60%" }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs font-bold text-slate-600 mb-1">
                <span>Complete 1 Speaking Drill</span>
                <span className="text-purple-600">1/1</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full" style={{ width: "100%" }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Guidebook Modal */}
      {selectedGuidebookUnit && (
        <UnitGuidebookModal
          unit={selectedGuidebookUnit}
          onClose={() => setSelectedGuidebookUnit(null)}
        />
      )}
    </div>
  );
}
