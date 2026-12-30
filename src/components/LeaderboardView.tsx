"use client";

import React, { useState, useEffect } from "react";
import { Trophy, Flame, ChevronUp, Shield, Clock, Sparkles } from "lucide-react";
import { avatarEmoji } from "@/lib/profile";

interface LeaderboardPlayer {
  id: string;
  name: string;
  avatar: string;
  avatarUrl?: string | null;
  xp: number;
  streak: number;
  country: string;
  rank: number;
  isCurrentUser?: boolean;
}

export function LeaderboardView() {
  const [loading, setLoading] = useState(true);
  const [players, setPlayers] = useState<LeaderboardPlayer[]>([]);
  const [leagueName, setLeagueName] = useState("Sapphire League");
  const [timeRemaining, setTimeRemaining] = useState("2 days 14 hrs");

  useEffect(() => {
    async function fetchLeaderboard() {
      try {
        setLoading(true);
        const res = await fetch("/api/leaderboard");
        if (res.ok) {
          const data = await res.json();
          setPlayers(data.leaderboard || []);
          if (data.league) setLeagueName(data.league);
          if (data.timeRemaining) setTimeRemaining(data.timeRemaining);
        }
      } catch (err) {
        console.error("Leaderboard fetch error:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchLeaderboard();
  }, []);

  return (
    <div className="max-w-2xl mx-auto py-6 px-4">
      {/* League Header Banner */}
      <div className="text-center mb-6">
        <div className="w-16 h-16 mx-auto mb-2 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center text-white shadow-lg ring-4 ring-sky-200">
          <Trophy className="w-9 h-9 fill-white/20" />
        </div>
        <h1 className="text-2xl md:text-3xl font-black text-slate-800 tracking-tight">
          {leagueName}
        </h1>
        <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-400 mt-1">
          <Clock className="w-3.5 h-3.5" />
          <span>Ends in {timeRemaining}</span>
        </div>
        <div className="mt-2 text-xs font-extrabold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200 inline-block">
          ✨ Top 3 advance to the Ruby League!
        </div>
      </div>

      {/* Leaderboard Table */}
      <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-400 font-bold">
            Loading league standings...
          </div>
        ) : (
          <div className="divide-y-2 divide-slate-100">
            {players.map((player) => {
              const isTop3 = player.rank <= 3;
              const isCurrentUser = player.isCurrentUser;

              return (
                <div
                  key={player.id}
                  className={`flex items-center justify-between p-3.5 md:p-4 transition ${
                    isCurrentUser
                      ? "bg-emerald-50/80 border-l-6 border-l-emerald-500 font-black"
                      : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-3 md:gap-4">
                    {/* Rank Badge */}
                    <div className="w-7 text-center">
                      {player.rank === 1 ? (
                        <span className="text-xl">🥇</span>
                      ) : player.rank === 2 ? (
                        <span className="text-xl">🥈</span>
                      ) : player.rank === 3 ? (
                        <span className="text-xl">🥉</span>
                      ) : (
                        <span className="text-sm font-black text-slate-400">
                          {player.rank}
                        </span>
                      )}
                    </div>

                    {/* Avatar & Flag */}
                    <div className="relative">
                      <div
                        className={`w-10 h-10 rounded-2xl flex items-center justify-center text-lg font-black shadow-xs ${
                          isCurrentUser
                            ? "bg-emerald-500 text-white ring-2 ring-emerald-300"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {isCurrentUser ? (
                          player.avatarUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element -- data URL, not a remote asset
                            <img
                              src={player.avatarUrl}
                              alt="Your profile photo"
                              className="w-full h-full object-cover rounded-2xl"
                            />
                          ) : (
                            <span aria-hidden>{avatarEmoji(player.avatar)}</span>
                          )
                        ) : (
                          player.country
                        )}
                      </div>
                    </div>

                    {/* Player Info */}
                    <div>
                      <div className="font-extrabold text-sm md:text-base text-slate-800 flex items-center gap-1.5">
                        <span>{player.name}</span>
                        {isCurrentUser && (
                          <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-200 text-emerald-800 px-1.5 py-0.5 rounded-md">
                            YOU
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-400 font-semibold">
                        <span className="flex items-center gap-0.5 text-amber-500">
                          <Flame className="w-3 h-3 fill-amber-500" />
                          {player.streak} day streak
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* XP */}
                  <div className="text-right">
                    <span
                      className={`text-sm md:text-base font-black ${
                        isCurrentUser ? "text-emerald-600" : "text-slate-700"
                      }`}
                    >
                      {player.xp} XP
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-4 text-center text-xs text-slate-400 font-semibold">
        Leagues reset weekly every Sunday at 23:59 UTC. Complete lessons to climb higher!
      </div>
    </div>
  );
}
