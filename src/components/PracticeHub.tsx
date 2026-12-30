"use client";

import React, { useState } from "react";
import {
  Mic,
  Headphones,
  BookOpen,
  PenTool,
  Layers,
  Sparkles,
  ArrowRight,
  Flame,
  Volume2,
  Check,
  RefreshCw,
} from "lucide-react";
import { sounds } from "@/lib/sound";
import { speakText } from "@/lib/native-speech";

interface PracticeHubProps {
  languageCode: string;
  speechCode: string;
  onStartCustomPractice: (skill: string) => void;
  onEarnHeart: () => Promise<void>;
}

export function PracticeHub({
  languageCode,
  speechCode,
  onStartCustomPractice,
  onEarnHeart,
}: PracticeHubProps) {
  // Flashcards state
  const [activeTab, setActiveTab] = useState<"skills" | "flashcards">("skills");
  const [flashcardIndex, setFlashcardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Sample cards for quick interactive review
  const flashcards = [
    {
      term: "¡Buenos días!",
      translation: "Good morning!",
      phonetic: "BWEH-nohs DEE-ahs",
      example: "Buenos días, ¿cómo amaneció?",
      category: "Greetings",
    },
    {
      term: "Por favor y muchas gracias",
      translation: "Please and thank you very much",
      phonetic: "Pohr fah-VOHR ee MOO-chas GRAH-syahs",
      example: "Un vaso de agua por favor, muchas gracias.",
      category: "Courtesy",
    },
    {
      term: "Quiero un café con leche",
      translation: "I want a coffee with milk",
      phonetic: "KYEH-roh oon kah-FEH kohn LEH-cheh",
      example: "Para desayunar, quiero un café con leche y una tostada.",
      category: "Cafe & Dining",
    },
    {
      term: "¿Dónde está la estación de tren?",
      translation: "Where is the train station?",
      phonetic: "DOHN-deh ehs-TAH lah ehs-tah-SYOHN deh trehn",
      example: "Disculpe, ¿dónde está la estación de tren más cercana?",
      category: "Travel",
    },
    {
      term: "Mucho gusto en conocerte",
      translation: "Nice to meet you",
      phonetic: "MOO-choh GOOS-toh ehn koh-noh-SEHR-teh",
      example: "¡Mucho gusto! Me llamo María y soy profesora.",
      category: "Social",
    },
  ];

  const currentCard = flashcards[flashcardIndex];

  const skillsList = [
    {
      id: "speaking",
      title: "Speaking & Pronunciation Lab",
      subtitle: "Train your mouth, vocal cords, and accent with real microphone speech drills.",
      icon: Mic,
      color: "text-rose-500",
      bg: "bg-rose-50",
      border: "border-rose-200",
      btnClass: "duo-btn-rose",
      badge: "Real Voice AI",
      stats: "Opens speaking drills",
    },
    {
      id: "listening",
      title: "Listening & Ear Immersion",
      subtitle: "Tune your ear to native cadence, natural speech rhythms, and auditory comprehension.",
      icon: Headphones,
      color: "text-sky-500",
      bg: "bg-sky-50",
      border: "border-sky-200",
      btnClass: "duo-btn-blue",
      badge: "Native Audio",
      stats: "Opens listening drills",
    },
    {
      id: "reading",
      title: "Reading & Context Stories",
      subtitle: "Expand vocabulary retention, decipher written sentence structure, and read dialogues.",
      icon: BookOpen,
      color: "text-emerald-500",
      bg: "bg-emerald-50",
      border: "border-emerald-200",
      btnClass: "duo-btn-green",
      badge: "Comprehension",
      stats: "Opens reading drills",
    },
    {
      id: "writing",
      title: "Writing & Grammar Workshop",
      subtitle: "Master sentence composition, verb conjugations, and spelling accuracy.",
      icon: PenTool,
      color: "text-amber-500",
      bg: "bg-amber-50",
      border: "border-amber-200",
      btnClass: "duo-btn-amber",
      badge: "Active Recall",
      stats: "Opens writing drills",
    },
  ];

  return (
    <div className="max-w-4xl mx-auto py-6 px-4">
      {/* Header Banner */}
      <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-black uppercase tracking-wider text-sky-600 bg-sky-50 px-3 py-1 rounded-full border border-sky-200">
            Targeted Skill Workouts
          </span>
          <h1 className="text-2xl md:text-3xl font-black text-slate-800 tracking-tight mt-1">
            Skill Practice Hub
          </h1>
          <p className="text-xs md:text-sm text-slate-500 font-medium">
            Solidify all 4 core language pillars: Speaking, Listening, Reading, and Writing.
          </p>
        </div>

        {/* Tab switch: Skills vs Flashcards */}
        <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200">
          <button
            onClick={() => {
              sounds.playClick();
              setActiveTab("skills");
            }}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition ${
              activeTab === "skills"
                ? "bg-white text-slate-800 shadow-xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Skill Gyms
          </button>
          <button
            onClick={() => {
              sounds.playClick();
              setActiveTab("flashcards");
            }}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition ${
              activeTab === "flashcards"
                ? "bg-white text-slate-800 shadow-xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Flashcard Deck
          </button>
        </div>
      </div>

      {activeTab === "skills" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {skillsList.map((sk) => {
            const Icon = sk.icon;
            return (
              <div
                key={sk.id}
                className={`p-6 rounded-3xl border-2 ${sk.border} ${sk.bg} flex flex-col justify-between transition-all hover:-translate-y-1 hover:shadow-md`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="p-3.5 rounded-2xl bg-white shadow-2xs border border-slate-200">
                      <Icon className={`w-6 h-6 ${sk.color}`} />
                    </div>
                    <span className="text-[11px] font-black uppercase px-2.5 py-1 rounded-full bg-white/80 border border-slate-200 text-slate-600 shadow-2xs">
                      {sk.badge}
                    </span>
                  </div>

                  <h3 className="text-xl font-black text-slate-800 mb-1">{sk.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed mb-4">
                    {sk.subtitle}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-black/5">
                  <span className="text-xs font-bold text-slate-500">{sk.stats}</span>
                  <button
                    onClick={() => {
                      sounds.playClick();
                      onStartCustomPractice(sk.id);
                    }}
                    className={`${sk.btnClass} px-5 py-2.5 rounded-2xl text-xs uppercase tracking-wider font-black flex items-center gap-1.5 shadow-sm`}
                  >
                    <span>Start Drill</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Spaced Repetition Flashcards Deck */
        <div className="max-w-xl mx-auto text-center py-4">
          <div className="mb-4 flex items-center justify-between text-xs font-bold text-slate-500 px-2">
            <span>Card {flashcardIndex + 1} of {flashcards.length}</span>
            <span className="text-purple-600 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200">
              {currentCard.category}
            </span>
          </div>

          {/* Interactive Flip Card */}
          <div
            onClick={() => {
              sounds.playClick();
              setFlipped(!flipped);
            }}
            className="w-full min-h-[280px] bg-white rounded-3xl p-8 border-2 border-slate-200 shadow-lg cursor-pointer flex flex-col justify-between items-center transition-all hover:border-sky-300 relative select-none"
          >
            <div className="w-full flex justify-between items-center text-xs font-bold text-slate-400">
              <span>{flipped ? "English Translation" : "Target Language"}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  sounds.playClick();
                  speakText(currentCard.term, speechCode);
                }}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-sky-600 transition"
                title="Pronounce"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>

            <div className="py-6">
              {!flipped ? (
                <>
                  <div className="text-3xl font-black text-slate-800 mb-2">
                    {currentCard.term}
                  </div>
                  <div className="text-sm font-mono text-slate-400 italic">
                    {currentCard.phonetic}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-2xl font-black text-sky-600 mb-3">
                    {currentCard.translation}
                  </div>
                  <div className="text-xs text-slate-600 italic px-4 bg-slate-50 py-2 rounded-xl border border-slate-200">
                    &ldquo;{currentCard.example}&rdquo;
                  </div>
                </>
              )}
            </div>

            <div className="text-xs font-extrabold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Tap card to flip</span>
            </div>
          </div>

          {/* Flashcard Next/Prev Controls */}
          <div className="flex items-center justify-center gap-4 mt-6">
            <button
              onClick={() => {
                sounds.playClick();
                setFlipped(false);
                setFlashcardIndex((prev) => (prev > 0 ? prev - 1 : flashcards.length - 1));
              }}
              className="px-6 py-2.5 rounded-2xl duo-btn-neutral text-xs font-black uppercase"
            >
              Previous
            </button>
            <button
              onClick={() => {
                sounds.playCorrect();
                setFlipped(false);
                setFlashcardIndex((prev) => (prev < flashcards.length - 1 ? prev + 1 : 0));
              }}
              className="px-8 py-2.5 rounded-2xl duo-btn-green text-xs font-black uppercase"
            >
              Next Card
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
