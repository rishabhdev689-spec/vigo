"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  BookMarked,
  Volume2,
  Search,
  Plus,
  Star,
  X,
} from "lucide-react";
import { sounds } from "@/lib/sound";
import { speakText } from "@/lib/native-speech";

interface VocabItem {
  id: string;
  term: string;
  translation: string;
  partOfSpeech: string;
  example?: string | null;
  mastery: number;
}

interface VocabularyViewProps {
  languageCode: string;
  speechCode: string;
}

export function VocabularyView({ languageCode, speechCode }: VocabularyViewProps) {
  const [loading, setLoading] = useState(true);
  const [words, setWords] = useState<VocabItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // New word form state
  const [newTerm, setNewTerm] = useState("");
  const [newTranslation, setNewTranslation] = useState("");
  const [newPartOfSpeech, setNewPartOfSpeech] = useState("phrase");
  const [newExample, setNewExample] = useState("");

  const loadVocab = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/vocabulary?language=${languageCode}`);
      if (res.ok) {
        setWords(await res.json());
      } else {
        setError("Couldn't load your notebook.");
      }
    } catch (err) {
      console.error("Failed to load vocabulary:", err);
      setError("Couldn't load your notebook.");
    } finally {
      setLoading(false);
    }
  }, [languageCode]);

  useEffect(() => {
    // Fetch when the language changes; state updates happen after the await.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadVocab();
  }, [loadVocab]);

  const handleReviewWord = async (id: string) => {
    sounds.playCorrect();
    try {
      const res = await fetch("/api/vocabulary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        const data = await res.json();
        setWords((prev) =>
          prev.map((w) => (w.id === id ? { ...w, mastery: data.mastery } : w))
        );
      }
    } catch (err) {
      console.error("Review word error:", err);
    }
  };

  const handleAddWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTerm.trim() || !newTranslation.trim()) return;

    sounds.playCorrect();
    try {
      const res = await fetch("/api/vocabulary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          term: newTerm.trim(),
          translation: newTranslation.trim(),
          partOfSpeech: newPartOfSpeech,
          example: newExample.trim(),
          languageCode,
        }),
      });

      if (res.ok) {
        const item: VocabItem = await res.json();
        setWords((prev) => [item, ...prev.filter((w) => w.id !== item.id)]);
        setShowAddModal(false);
        setNewTerm("");
        setNewTranslation("");
        setNewExample("");
      } else {
        const payload = await res.json().catch(() => ({}));
        setError(payload.error || "Couldn't save that word.");
      }
    } catch (err) {
      console.error("Add word error:", err);
    }
  };

  const filteredWords = words.filter((w) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      w.term.toLowerCase().includes(query) || w.translation.toLowerCase().includes(query);
    const matchesFilter =
      selectedFilter === "all" || w.partOfSpeech.toLowerCase() === selectedFilter.toLowerCase();
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="max-w-4xl mx-auto py-6 px-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <span className="text-xs font-black uppercase tracking-wider text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200">
            Personal Lexicon
          </span>
          <h1 className="text-2xl md:text-3xl font-black text-slate-800 tracking-tight mt-1">
            Vocabulary Notebook
          </h1>
          <p className="text-xs md:text-sm text-slate-500 font-medium">
            Review words you&apos;ve acquired, listen to pronunciation, and track your spaced mastery.
          </p>
        </div>

        <button
          onClick={() => {
            sounds.playClick();
            setShowAddModal(true);
          }}
          className="duo-btn-purple px-4 py-2.5 rounded-2xl text-xs font-black uppercase flex items-center gap-1.5 shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Word</span>
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
          {error}
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 transform -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search words, meanings..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl border-2 border-slate-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 outline-hidden font-bold text-xs text-slate-800 transition"
          />
        </div>

        {/* Filters */}
        <div className="flex gap-1.5 bg-slate-100 p-1 rounded-2xl border border-slate-200 overflow-x-auto">
          {["all", "phrase", "noun", "verb"].map((filter) => (
            <button
              key={filter}
              onClick={() => {
                sounds.playClick();
                setSelectedFilter(filter);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold capitalize transition whitespace-nowrap ${
                selectedFilter === filter
                  ? "bg-white text-indigo-700 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {filter}
            </button>
          ))}
        </div>
      </div>

      {/* Word Grid */}
      {loading ? (
        <div className="text-center py-12 text-slate-400 font-bold">
          Loading vocabulary items...
        </div>
      ) : filteredWords.length === 0 ? (
        <div className="text-center py-12 p-8 bg-white rounded-3xl border-2 border-slate-200">
          <BookMarked className="w-12 h-12 text-slate-300 mx-auto mb-2" />
          <div className="font-extrabold text-slate-700 text-base">No words found</div>
          <p className="text-xs text-slate-400 mt-1">
            Try adjusting your search or add a new word to your notebook!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {filteredWords.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-3xl bg-white border-2 border-slate-200 shadow-2xs hover:border-indigo-300 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <div className="text-lg font-black text-slate-800">{item.term}</div>
                    <div className="text-xs font-extrabold text-indigo-600">
                      {item.translation}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      sounds.playClick();
                      speakText(item.term, speechCode);
                    }}
                    className="p-2.5 rounded-xl bg-slate-50 text-indigo-600 hover:bg-indigo-50 border border-slate-200 transition"
                    title="Pronounce"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>

                {item.example && (
                  <p className="text-xs text-slate-500 italic bg-slate-50 p-2.5 rounded-xl border border-slate-100 mb-3">
                    &ldquo;{item.example}&rdquo;
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                {/* Mastery stars */}
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`w-3.5 h-3.5 ${
                        star <= (item.mastery || 1)
                          ? "fill-amber-400 text-amber-500"
                          : "text-slate-200"
                      }`}
                    />
                  ))}
                  <span className="text-[10px] font-bold text-slate-400 ml-1">
                    Lvl {item.mastery}/5
                  </span>
                </div>

                <button
                  onClick={() => handleReviewWord(item.id)}
                  className="text-xs font-black text-indigo-600 hover:text-indigo-800 uppercase tracking-wide hover:underline"
                >
                  Review +1
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add New Word Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border-2 border-indigo-200 relative">
            <button
              onClick={() => {
                sounds.playClick();
                setShowAddModal(false);
              }}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-xl font-black text-slate-800 mb-4">Add a new word</h3>
            <form onSubmit={handleAddWord} className="space-y-3">
              <input
                type="text"
                value={newTerm}
                onChange={(e) => setNewTerm(e.target.value)}
                placeholder="Word or phrase (target language)"
                className="w-full p-3 rounded-2xl border-2 border-slate-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 outline-hidden font-bold text-sm"
                required
              />
              <input
                type="text"
                value={newTranslation}
                onChange={(e) => setNewTranslation(e.target.value)}
                placeholder="Translation"
                className="w-full p-3 rounded-2xl border-2 border-slate-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 outline-hidden font-bold text-sm"
                required
              />
              <select
                value={newPartOfSpeech}
                onChange={(e) => setNewPartOfSpeech(e.target.value)}
                className="w-full p-3 rounded-2xl border-2 border-slate-200 font-bold text-sm"
              >
                <option value="phrase">Phrase</option>
                <option value="noun">Noun</option>
                <option value="verb">Verb</option>
                <option value="adjective">Adjective</option>
              </select>
              <textarea
                value={newExample}
                onChange={(e) => setNewExample(e.target.value)}
                placeholder="Example sentence (optional)"
                rows={2}
                className="w-full p-3 rounded-2xl border-2 border-slate-200 font-bold text-sm resize-none"
              />
              <button
                type="submit"
                className="w-full duo-btn-purple py-3 rounded-2xl font-black text-xs uppercase tracking-wider"
              >
                Save Word
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
