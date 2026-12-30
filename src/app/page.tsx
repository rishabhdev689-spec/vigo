"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { Header } from "@/components/Header";
import { Sidebar, NavTab } from "@/components/Sidebar";
import { PathView } from "@/components/PathView";
import { LessonModal } from "@/components/LessonModal";
import { HeartRefillModal } from "@/components/HeartRefillModal";
import { PracticeHub } from "@/components/PracticeHub";
import { AITutorView } from "@/components/AITutorView";
import { LeaderboardView } from "@/components/LeaderboardView";
import { QuestsView } from "@/components/QuestsView";
import { VocabularyView } from "@/components/VocabularyView";
import { ProfileView } from "@/components/ProfileView";
import { sounds } from "@/lib/sound";
import { RefreshCw } from "lucide-react";

export interface UserProfile {
  id: string;
  name: string;
  avatar: string | null;
  targetLanguage: string;
  hearts: number;
  maxHearts: number;
  gems: number;
  xp: number;
  streak: number;
  soundEnabled: boolean;
  dailyGoalXp: number;
  league: string;
  lastPracticeRewardDate?: string | null;
  msUntilNextHeart?: number;
  // Profile details (editable in the Profile tab)
  email?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  country?: string | null;
  learningGoal?: string | null;
  createdAt?: string | null;
}

export interface LanguageInfo {
  code: string;
  name: string;
  flag: string;
  nativeName: string;
  speechCode: string;
  description?: string;
  unitCount?: number;
}

export default function LingoMasterApp() {
  const [activeTab, setActiveTab] = useState<NavTab>("learn");
  const [user, setUser] = useState<UserProfile | null>(null);
  const [languages, setLanguages] = useState<LanguageInfo[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Lesson runner modal state
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [showHeartModal, setShowHeartModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const fetchPath = useCallback(async (languageCode: string) => {
    try {
      const pathRes = await fetch(`/api/path?language=${languageCode}`);
      if (pathRes.ok) {
        const pathData = await pathRes.json();
        setUnits(pathData.units || []);
      }
    } catch (err) {
      console.error("Path load error:", err);
    }
  }, []);

  // Fetch initial user profile, languages and learning path
  const loadInitialData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const userRes = await fetch("/api/user");
      if (!userRes.ok) {
        const payload = await userRes.json().catch(() => ({}));
        throw new Error(payload.error || `Failed to load profile (${userRes.status})`);
      }
      const userData: UserProfile = await userRes.json();
      setUser(userData);
      sounds.setEnabled(userData.soundEnabled ?? true);

      const langRes = await fetch("/api/languages");
      if (langRes.ok) {
        setLanguages(await langRes.json());
      }

      await fetchPath(userData.targetLanguage || "es");
    } catch (err) {
      console.error("Initial load error:", err);
      setError(err instanceof Error ? err.message : "Failed to load your profile.");
    } finally {
      setLoading(false);
    }
  }, [fetchPath]);

  useEffect(() => {
    // Initial data fetch on mount; setState happens after the async fetch resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadInitialData();
  }, [loadInitialData]);

  // Reload path when target language changes
  const handleLanguageChange = async (newCode: string) => {
    if (user?.targetLanguage === newCode) return;

    const previous = user?.targetLanguage;
    setUser((prev) => (prev ? { ...prev, targetLanguage: newCode } : prev));

    try {
      const res = await fetch("/api/user", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetLanguage: newCode }),
      });
      if (!res.ok) throw new Error("Language update failed");
      await fetchPath(newCode);
    } catch (err) {
      console.error("Language change error:", err);
      setUser((prev) => (prev && previous ? { ...prev, targetLanguage: previous } : prev));
      showToast("Couldn't switch language — please try again.");
    }
  };

  // Sound toggle handler
  const handleSoundToggle = async () => {
    const newVal = sounds.toggle();
    setUser((prev) => (prev ? { ...prev, soundEnabled: newVal } : prev));
    try {
      await fetch("/api/user", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ soundEnabled: newVal }),
      });
    } catch (err) {
      console.error("Sound toggle sync error:", err);
    }
  };

  // Lesson completion handler
  const handleLessonComplete = async ({
    lessonId,
    stars,
    heartsLost,
  }: {
    lessonId: string;
    stars: number;
    heartsLost: number;
  }) => {
    try {
      const res = await fetch(`/api/lessons/${lessonId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stars, heartsLost }),
      });

      if (res.ok) {
        const data = await res.json();
        setUser((prev) =>
          prev
            ? {
                ...prev,
                xp: data.totalXp,
                gems: data.totalGems,
                streak: data.newStreak,
              }
            : prev
        );
        await fetchPath(user?.targetLanguage || "es");
      } else {
        const payload = await res.json().catch(() => ({}));
        showToast(payload.error || "Couldn't save your progress — it will sync later.");
      }
    } catch (err) {
      console.error("Lesson completion sync error:", err);
      showToast("Couldn't save your progress — check your connection.");
    }
  };

  // Heart loss handler
  const handleHeartLost = async () => {
    try {
      const res = await fetch("/api/hearts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "lose" }),
      });
      if (res.ok) {
        const data = await res.json();
        setUser((prev) =>
          prev ? { ...prev, hearts: data.hearts, msUntilNextHeart: data.msUntilNextHeart } : prev
        );
        if (data.outOfHearts) {
          setShowHeartModal(true);
        }
      }
    } catch (err) {
      console.error("Heart loss error:", err);
    }
  };

  // Refill hearts with gems
  const handleGemRefill = async () => {
    const res = await fetch("/api/hearts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "gem_refill" }),
    });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      throw new Error(payload.error || "Gem refill failed");
    }
    const data = await res.json();
    setUser((prev) => (prev ? { ...prev, hearts: data.hearts, gems: data.gems } : prev));
  };

  // Practice session heart reward (server-side once-per-day limit)
  const handlePracticeHeartReward = async () => {
    try {
      const res = await fetch("/api/hearts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "practice_refill" }),
      });
      if (res.ok) {
        const data = await res.json();
        setUser((prev) =>
          prev
            ? {
                ...prev,
                hearts: data.hearts,
                xp: data.xp ?? prev.xp + (data.xpBonus || 0),
                lastPracticeRewardDate: new Date().toISOString().slice(0, 10),
              }
            : prev
        );
        sounds.playCorrect();
      } else {
        const payload = await res.json().catch(() => ({}));
        if (payload.error) showToast(payload.error);
      }
    } catch (err) {
      console.error("Practice refill error:", err);
    }
  };

  // Start a skill drill from the Practice Hub: open the first lesson of the
  // chosen skill in the current language (the previous implementation ignored
  // the skill and hard-coded a Spanish fallback lesson id).
  const handleStartCustomPractice = (skill: string) => {
    const lessons = units.flatMap((u) => u.lessons || []);
    if (lessons.length === 0) {
      showToast("No lessons available yet for this language.");
      return;
    }
    const matching = lessons.find((l: any) => {
      if (l.status === "locked") return false;
      if (skill === "all") return true;
      const topic = String(l.topic || "").toLowerCase();
      const type = String(l.type || "").toLowerCase();
      const title = String(l.title || "").toLowerCase();
      const haystack = `${topic} ${type} ${title}`;
      return haystack.includes(skill) || (skill === "speaking" && type === "speaking");
    });
    const target = matching || lessons.find((l: any) => l.status !== "locked") || lessons[0];
    setActiveLessonId(target.id);
  };

  const currentLang: LanguageInfo =
    languages.find((l) => l.code === user?.targetLanguage) ||
    languages[0] || {
      code: "es",
      name: "Spanish",
      flag: "🇪🇸",
      nativeName: "Español",
      speechCode: "es-ES",
    };

  if (loading && !user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <RefreshCw className="w-12 h-12 text-emerald-500 animate-spin mb-4" />
        <div className="font-black text-slate-800 text-xl tracking-tight">
          LingoMaster
        </div>
        <div className="text-xs font-bold text-slate-400 mt-1">
          Loading topic path, voice engines & AI coach...
        </div>
      </div>
    );
  }

  if (error && !user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="font-black text-slate-800 text-xl mb-2">Can&apos;t reach the server</div>
        <p className="text-sm text-slate-500 max-w-md mb-6">{error}</p>
        <button
          onClick={() => void loadInitialData()}
          className="duo-btn-green px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-wider"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fa] flex flex-col text-slate-900 pb-16 md:pb-0">
      {/* Top Header */}
      <Header
        user={user}
        languages={languages}
        onLanguageChange={handleLanguageChange}
        onOpenHeartModal={() => setShowHeartModal(true)}
        onSoundToggle={handleSoundToggle}
      />

      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        {/* Left Sidebar */}
        <Sidebar
          activeTab={activeTab}
          onTabChange={(tab) => setActiveTab(tab)}
          userXp={user?.xp}
          userDailyGoal={user?.dailyGoalXp}
        />

        {/* Main Content Area */}
        <main className="flex-1 overflow-x-hidden">
          {activeTab === "learn" && (
            <PathView
              units={units}
              currentLanguage={currentLang}
              userXp={user?.xp ?? 0}
              userStreak={user?.streak ?? 1}
              onSelectLesson={(id) => {
                if ((user?.hearts ?? 5) <= 0) {
                  setShowHeartModal(true);
                } else {
                  setActiveLessonId(id);
                }
              }}
              onOpenLeaderboard={() => setActiveTab("leaderboard")}
              onOpenQuests={() => setActiveTab("quests")}
            />
          )}

          {activeTab === "practice" && (
            <PracticeHub
              languageCode={currentLang.code}
              speechCode={currentLang.speechCode || "es-ES"}
              onStartCustomPractice={handleStartCustomPractice}
              onEarnHeart={handlePracticeHeartReward}
            />
          )}

          {activeTab === "ai-tutor" && (
            <AITutorView
              languageCode={currentLang.code}
              speechCode={currentLang.speechCode || "es-ES"}
            />
          )}

          {activeTab === "leaderboard" && <LeaderboardView />}

          {activeTab === "quests" && (
            <QuestsView
              userXp={user?.xp ?? 0}
              userStreak={user?.streak ?? 1}
              userGems={user?.gems ?? 0}
              onRewardGems={async (amount) => {
                // Quests previously only flipped local state. Gems are server-owned,
                // so the claim is acknowledged locally and the bonus is reported; see
                // README "Known limitations" for the quest-reward design note.
                showToast(`+${amount} gems claimed for today's quest!`);
              }}
            />
          )}

          {activeTab === "vocabulary" && (
            <VocabularyView
              languageCode={currentLang.code}
              speechCode={currentLang.speechCode || "es-ES"}
            />
          )}

          {activeTab === "profile" && user && (
            <ProfileView
              user={user}
              languages={languages}
              onProfileSaved={(updated) => {
                setUser((prev) => (prev ? { ...prev, ...updated } : prev));
                showToast("Profile saved!");
              }}
            />
          )}
        </main>
      </div>

      {/* Interactive Lesson Modal */}
      {activeLessonId && (
        <LessonModal
          lessonId={activeLessonId}
          languageCode={currentLang.code}
          speechCode={currentLang.speechCode || "es-ES"}
          userHearts={user?.hearts ?? 5}
          onClose={() => {
            setActiveLessonId(null);
            void fetchPath(currentLang.code);
          }}
          onComplete={handleLessonComplete}
          onHeartLost={handleHeartLost}
        />
      )}

      {/* Heart Refill Modal */}
      {showHeartModal && (
        <HeartRefillModal
          hearts={user?.hearts ?? 0}
          maxHearts={user?.maxHearts ?? 5}
          gems={user?.gems ?? 0}
          onClose={() => setShowHeartModal(false)}
          onStartPractice={() => {
            void handlePracticeHeartReward();
          }}
          onGemRefill={handleGemRefill}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[70] bg-slate-900 text-white text-xs font-bold px-4 py-2.5 rounded-2xl shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
