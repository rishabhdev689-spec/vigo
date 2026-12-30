"use client";

import React, { useState } from "react";
import {
  Target,
  Award,
  Sparkles,
  Flame,
  Gem,
  CheckCircle2,
  Clock,
  ShieldCheck,
} from "lucide-react";
import { sounds } from "@/lib/sound";

interface QuestsViewProps {
  userXp: number;
  userStreak: number;
  userGems: number;
  /** Called when a completed quest reward is claimed (gem total is server-owned). */
  onRewardGems?: (amount: number) => void | Promise<void>;
}

export function QuestsView({ userXp, userStreak, userGems, onRewardGems }: QuestsViewProps) {
  const [claimedQuestIds, setClaimedQuestIds] = useState<string[]>([]);

  const dailyQuests = [
    {
      id: "q1",
      title: "Earn 50 XP Today",
      desc: "Complete lessons, practice drills, or speak with LingoAI.",
      // Progress is derived from real XP earned toward today's goal; there is no
      // separate per-day XP tracker in the demo database.
      current: Math.min(50, userXp % 50),
      target: 50,
      rewardGems: 10,
      icon: Flame,
      color: "text-amber-500",
      bg: "bg-amber-50",
    },
    {
      id: "q2",
      title: "Master 1 Speaking Session",
      desc: "Practice clear pronunciation with your microphone in the Speaking Lab.",
      // No speaking-session tracking exists in the demo DB; show it as not started
      // rather than pretending it is already complete.
      current: 0,
      target: 1,
      rewardGems: 15,
      icon: Sparkles,
      color: "text-purple-500",
      bg: "bg-purple-50",
    },
    {
      id: "q3",
      title: "Score 85%+ Accuracy in a Lesson",
      desc: "Keep your hearts safe by answering carefully without mistakes.",
      current: 0,
      target: 1,
      rewardGems: 15,
      icon: ShieldCheck,
      color: "text-emerald-500",
      bg: "bg-emerald-50",
    },
  ];

  const badges = [
    {
      id: "b1",
      title: "Wildfire Streak",
      desc: "Reach a 5-day daily practice streak.",
      level: "Gold",
      unlocked: userStreak >= 5,
      icon: "🔥",
    },
    {
      id: "b2",
      title: "Oral Virtuoso",
      desc: "Complete your first interactive microphone speaking exercise.",
      level: "Silver",
      unlocked: false,
      icon: "🎙️",
    },
    {
      id: "b3",
      title: "AI Conversationist",
      desc: "Complete a full roleplay scenario with LingoAI.",
      level: "Gold",
      unlocked: false,
      icon: "🤖",
    },
    {
      id: "b4",
      title: "Gem Collector",
      desc: "Accumulate more than 200 lingots / gems.",
      level: "Diamond",
      unlocked: userGems >= 200,
      icon: "💎",
    },
    {
      id: "b5",
      title: "Polyglot Pioneer",
      desc: "Explore lessons across multiple world languages.",
      level: "Bronze",
      unlocked: userXp > 0,
      icon: "🌍",
    },
    {
      id: "b6",
      title: "Flawless Victor",
      desc: "Finish a unit checkpoint with 3 full stars.",
      level: "Gold",
      unlocked: false,
      icon: "👑",
    },
  ];

  const handleClaim = (questId: string, rewardGems: number) => {
    if (claimedQuestIds.includes(questId)) return;
    sounds.playCorrect();
    setClaimedQuestIds((prev) => [...prev, questId]);
    void onRewardGems?.(rewardGems);
  };

  return (
    <div className="max-w-3xl mx-auto py-6 px-4">
      {/* Header */}
      <div className="mb-6">
        <span className="text-xs font-black uppercase tracking-wider text-rose-600 bg-rose-50 px-3 py-1 rounded-full border border-rose-200">
          Challenges & Milestones
        </span>
        <h1 className="text-2xl md:text-3xl font-black text-slate-800 tracking-tight mt-1">
          Quests & Achievements
        </h1>
        <p className="text-xs md:text-sm text-slate-500 font-medium">
          Complete daily challenges to earn bonus gems and unlock prestigious polyglot badges!
        </p>
      </div>

      {/* Daily Quests Section */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-black text-slate-800 flex items-center gap-2">
            <Target className="w-5 h-5 text-rose-500" />
            Daily Quests (Resets at midnight)
          </h2>
          <div className="flex items-center gap-1 text-xs font-bold text-slate-400">
            <Clock className="w-3.5 h-3.5" />
            <span>Today</span>
          </div>
        </div>

        <div className="space-y-3">
          {dailyQuests.map((quest) => {
            const Icon = quest.icon;
            const isCompleted = quest.current >= quest.target;
            const isClaimed = claimedQuestIds.includes(quest.id);
            const percent = Math.min(100, Math.round((quest.current / quest.target) * 100));

            return (
              <div
                key={quest.id}
                className="p-4 rounded-3xl bg-white border-2 border-slate-200 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 flex-1">
                  <div className={`p-3 rounded-2xl ${quest.bg} ${quest.color}`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="flex-1">
                    <div className="font-extrabold text-sm text-slate-800">{quest.title}</div>
                    <div className="text-xs text-slate-500 mb-2">{quest.desc}</div>
                    <div className="flex items-center gap-2 max-w-xs">
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-black text-slate-500">
                        {quest.current}/{quest.target}
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  {isClaimed ? (
                    <span className="flex items-center gap-1 text-xs font-black text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                      <CheckCircle2 className="w-4 h-4" /> Claimed
                    </span>
                  ) : isCompleted ? (
                    <button
                      onClick={() => handleClaim(quest.id, quest.rewardGems)}
                      className="duo-btn-amber px-4 py-2 rounded-2xl text-xs font-black uppercase flex items-center gap-1.5 shadow-sm"
                    >
                      <Gem className="w-3.5 h-3.5 fill-white" />
                      <span>Claim +{quest.rewardGems}</span>
                    </button>
                  ) : (
                    <span className="text-xs font-extrabold text-slate-400 bg-slate-100 px-3 py-1.5 rounded-xl">
                      In Progress
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Achievement Badges Grid */}
      <div>
        <h2 className="text-base font-black text-slate-800 flex items-center gap-2 mb-4">
          <Award className="w-5 h-5 text-amber-500" />
          Mastery Badges
        </h2>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`p-4 rounded-3xl border-2 text-center transition-all ${
                badge.unlocked
                  ? "bg-white border-amber-200 shadow-xs hover:-translate-y-1"
                  : "bg-slate-50 border-slate-200 opacity-60 grayscale"
              }`}
            >
              <div className="text-3xl mb-1.5">{badge.icon}</div>
              <div className="font-extrabold text-sm text-slate-800 mb-0.5">
                {badge.title}
              </div>
              <div className="text-[11px] text-slate-500 leading-snug mb-2">
                {badge.desc}
              </div>
              <span
                className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                  badge.unlocked
                    ? "bg-amber-100 text-amber-800 border border-amber-200"
                    : "bg-slate-200 text-slate-500"
                }`}
              >
                {badge.unlocked ? `${badge.level} Unlocked` : "Locked"}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
