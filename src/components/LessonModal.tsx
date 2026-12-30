"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import confetti from "canvas-confetti";
import {
  X,
  Heart,
  Volume2,
  Turtle,
  Mic,
  MicOff,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ArrowRight,
  RefreshCw,
  Trophy,
  Flame,
  Gem,
  HelpCircle,
} from "lucide-react";
import { sounds } from "@/lib/sound";
import { speakText, SpeechRecognitionSession } from "@/lib/native-speech";
import { calculateTextSimilarity } from "@/lib/speech";
import type { Exercise } from "@/lib/exercises";
import {
  buildWordBank,
  checkSpeakingThreshold,
  checkTypedAnswerLenient,
  checkWordBankAnswer,
  shuffle,
} from "@/lib/answer";
import { asPairs } from "@/lib/exercises";
import { accentKeysFor } from "@/lib/languages";



interface LessonModalProps {
  lessonId: string;
  languageCode: string;
  speechCode?: string;
  userHearts: number;
  onClose: () => void;
  onComplete: (data: { lessonId: string; stars: number; heartsLost: number }) => Promise<void>;
  onHeartLost: () => Promise<void>;
}

export function LessonModal({
  lessonId,
  languageCode,
  speechCode = "es-ES",
  userHearts,
  onClose,
  onComplete,
  onHeartLost,
}: LessonModalProps) {
  const [loading, setLoading] = useState(true);
  const [lessonData, setLessonData] = useState<any>(null);
  const [exercisesList, setExercisesList] = useState<Exercise[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  // User input states
  const [selectedWords, setSelectedWords] = useState<string[]>([]);
  const [availableWords, setAvailableWords] = useState<string[]>([]);
  const [textInput, setTextInput] = useState("");
  const [selectedOption, setSelectedOption] = useState<string | null>(null);

  // Speaking state
  const [isListening, setIsListening] = useState(false);
  const [spokenTranscript, setSpokenTranscript] = useState("");
  const [speechSimilarity, setSpeechSimilarity] = useState<number | null>(null);
  const speechSessionRef = useRef<SpeechRecognitionSession | null>(null);

  // Match pairs state
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [selectedRight, setSelectedRight] = useState<string | null>(null);

  // Checking & validation states
  const [hasChecked, setHasChecked] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [lastUserAnswer, setLastUserAnswer] = useState("");
  const [retriedThisExercise, setRetriedThisExercise] = useState(false);
  const [heartsRemaining, setHeartsRemaining] = useState(userHearts);
  const [heartsLostCount, setHeartsLostCount] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);

  // AI Tutor Explain drawer state
  const [aiExplaining, setAiExplaining] = useState(false);
  const [aiExplanation, setAiExplanation] = useState<any>(null);
  const [aiLoading, setAiLoading] = useState(false);

  // Completion screen
  const [isCompleted, setIsCompleted] = useState(false);
  const [completionStats, setCompletionStats] = useState<any>(null);

  // Confirmation before closing
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  // Reset all per-exercise input state. Called from event handlers (load /
  // continue) rather than an effect so no setState runs synchronously in render.
  const prepareExercise = React.useCallback(
    (list: Exercise[], index: number) => {
      const exercise = list[index];
      setCurrentIndex(index);
      setHasChecked(false);
      setIsCorrect(false);
      setLastUserAnswer("");
      setRetriedThisExercise(false);
      setSelectedWords([]);
      setTextInput("");
      setSelectedOption(null);
      setSpokenTranscript("");
      setSpeechSimilarity(null);
      setMatchedPairIds([]);
      setSelectedLeft(null);
      setSelectedRight(null);
      setAiExplanation(null);
      setAiExplaining(false);

      if (!exercise) {
        setAvailableWords([]);
        return;
      }

      // Word-bank tiles come from the exercise's own options, or from its target
      // text — never from invented distractor words, and split by character for
      // scripts written without spaces (Japanese).
      if (exercise.type === "word_bank") {
        setAvailableWords(shuffle(buildWordBank(exercise.options, exercise.targetText)));
      } else if (exercise.type === "listening" && Array.isArray(exercise.options)) {
        setAvailableWords(exercise.options.map(String));
      } else {
        setAvailableWords([]);
      }

      // Automatically speak audio for listening exercises.
      if (exercise.type === "listening" && exercise.audioText) {
        setTimeout(() => {
          speakText(exercise.audioText!, speechCode);
        }, 400);
      }
    },
    [speechCode]
  );

  // Load lesson details
  useEffect(() => {
    let cancelled = false;
    async function loadLesson() {
      try {
        setLoading(true);
        setLoadError(null);
        const res = await fetch(`/api/lessons/${lessonId}`);
        if (!res.ok) throw new Error("Failed to load lesson");
        const data = await res.json();
        if (cancelled) return;
        setLessonData(data.lesson);
        const list: Exercise[] = data.exercises || [];
        setExercisesList(list);
        prepareExercise(list, 0);
      } catch (err) {
        console.error("Failed to load lesson:", err);
        if (!cancelled) setLoadError("We couldn't load this lesson. Please try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadLesson();
    return () => {
      cancelled = true;
    };
  }, [lessonId, prepareExercise]);

  const currentExercise = exercisesList[currentIndex];

  // Clean up speech recognition
  useEffect(() => {
    return () => {
      if (speechSessionRef.current) {
        speechSessionRef.current.stop();
      }
    };
  }, []);

  // Handle word bank tile tap
  const handleTileClick = (word: string, indexInAvailable: number) => {
    sounds.playClick();
    setSelectedWords((prev) => [...prev, word]);
    setAvailableWords((prev) => prev.filter((_, i) => i !== indexInAvailable));
  };

  // Remove word from selected row
  const handleSelectedWordClick = (word: string, indexInSelected: number) => {
    sounds.playClick();
    setSelectedWords((prev) => prev.filter((_, i) => i !== indexInSelected));
    setAvailableWords((prev) => [...prev, word]);
  };

  // Speaking microphone toggle
  const toggleListening = () => {
    sounds.playClick();
    if (isListening) {
      if (speechSessionRef.current) speechSessionRef.current.stop();
      setIsListening(false);
      return;
    }

    setSpokenTranscript("");
    setIsListening(true);

    const session = new SpeechRecognitionSession(
      speechCode,
      (result) => {
        setSpokenTranscript(result.transcript);
        if (currentExercise?.targetText) {
          const sim = calculateTextSimilarity(result.transcript, currentExercise.targetText);
          setSpeechSimilarity(Math.round(sim * 100));
        }
        if (result.isFinal) {
          setIsListening(false);
        }
      },
      (err) => {
        console.warn("Speech recognition warning:", err);
        setIsListening(false);
      }
    );

    speechSessionRef.current = session;
    session.start();
  };

  // Match pairs logic
  const handleLeftPairClick = (id: string) => {
    sounds.playClick();
    setSelectedLeft(id);
    if (selectedRight) {
      checkPair(id, selectedRight);
    }
  };

  const handleRightPairClick = (id: string) => {
    sounds.playClick();
    setSelectedRight(id);
    if (selectedLeft) {
      checkPair(selectedLeft, id);
    }
  };

  const checkPair = (leftId: string, rightId: string) => {
    if (leftId === rightId) {
      sounds.playCorrect();
      setMatchedPairIds((prev) => [...prev, leftId]);
      setSelectedLeft(null);
      setSelectedRight(null);
    } else {
      sounds.playIncorrect();
      setTimeout(() => {
        setSelectedLeft(null);
        setSelectedRight(null);
      }, 500);
    }
  };

  // Check answer button logic — all grading rules live in @/lib/answer.
  const handleCheckAnswer = async () => {
    if (!currentExercise || hasChecked) return;

    let correct = false;
    let submitted = "";

    if (currentExercise.type === "word_bank") {
      submitted = selectedWords.join(" ");
      correct = checkWordBankAnswer(selectedWords, currentExercise.targetText);
    } else if (currentExercise.type === "translate_text" || currentExercise.type === "fill_blank") {
      submitted = textInput || selectedOption || "";
      correct = checkTypedAnswerLenient(submitted, currentExercise.targetText);
    } else if (currentExercise.type === "listening") {
      if (selectedOption) {
        submitted = selectedOption;
        correct = checkTypedAnswerLenient(selectedOption, currentExercise.targetText);
      } else {
        submitted = selectedWords.join(" ");
        correct = checkWordBankAnswer(selectedWords, currentExercise.targetText);
      }
    } else if (currentExercise.type === "speaking") {
      submitted = spokenTranscript;
      correct =
        checkSpeakingThreshold(speechSimilarity) ||
        checkTypedAnswerLenient(spokenTranscript, currentExercise.targetText);
    } else if (currentExercise.type === "match_pairs") {
      const totalPairs = asPairs(currentExercise.pairs).length;
      submitted = `${matchedPairIds.length}/${totalPairs} pairs matched`;
      correct = totalPairs > 0 && matchedPairIds.length === totalPairs;
    }

    setLastUserAnswer(submitted);
    setIsCorrect(correct);
    setHasChecked(true);

    if (correct) {
      sounds.playCorrect();
    } else {
      sounds.playIncorrect();
      sounds.playHeartLoss();
      setHeartsRemaining((prev) => Math.max(0, prev - 1));
      setHeartsLostCount((prev) => prev + 1);
      await onHeartLost();
    }
  };

  // Allow a retry on a wrong answer, but only once per exercise (hearts are lost
  // on every wrong attempt anyway, so this is a convenience not an exploit).
  const canRetry = hasChecked && !isCorrect && !retriedThisExercise && heartsRemaining > 0;

  const handleTryAgain = () => {
    sounds.playClick();
    setRetriedThisExercise(true);
    setHasChecked(false);
    setIsCorrect(false);
    setSelectedWords([]);
    setTextInput("");
    setSelectedOption(null);
    setSpokenTranscript("");
    setSpeechSimilarity(null);
    setMatchedPairIds([]);
    setSelectedLeft(null);
    setSelectedRight(null);
    if (currentExercise?.type === "word_bank") {
      setAvailableWords(shuffle(buildWordBank(currentExercise.options, currentExercise.targetText)));
    }
  };

  // Continue to next question or complete lesson
  const handleContinue = async () => {
    sounds.playClick();
    if (currentIndex < exercisesList.length - 1) {
      prepareExercise(exercisesList, currentIndex + 1);
    } else {
      // Finish lesson!
      sounds.playFanfare();
      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.6 },
      });

      const stars = heartsLostCount === 0 ? 3 : heartsLostCount === 1 ? 2 : 1;
      setCompletionStats({
        stars,
        heartsLost: heartsLostCount,
        xpGained: lessonData?.xpReward || 15,
        gemsGained: 15,
      });
      setIsCompleted(true);

      await onComplete({
        lessonId,
        stars,
        heartsLost: heartsLostCount,
      });
    }
  };

  // Fetch AI Tutor detailed explanation
  const handleExplainWithAI = async () => {
    sounds.playClick();
    setAiExplaining(true);
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: currentExercise.prompt,
          sourceText: currentExercise.sourceText,
          targetText: currentExercise.targetText,
          userAnswer: lastUserAnswer,
          languageCode,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setAiExplanation(data);
      }
    } catch (err) {
      console.error("AI explanation error:", err);
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 bg-white flex flex-col items-center justify-center">
        <RefreshCw className="w-10 h-10 text-emerald-500 animate-spin mb-4" />
        <div className="font-extrabold text-slate-700 text-lg">Preparing your lesson...</div>
      </div>
    );
  }

  if (loadError || exercisesList.length === 0) {
    return (
      <div className="fixed inset-0 z-50 bg-white flex flex-col items-center justify-center p-6 text-center">
        <AlertCircle className="w-12 h-12 text-rose-500 mb-3" />
        <div className="font-black text-slate-800 text-xl mb-1">
          {loadError ?? "This lesson has no exercises yet."}
        </div>
        <button
          onClick={() => {
            sounds.playClick();
            onClose();
          }}
          className="mt-6 duo-btn-blue px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-wider"
        >
          Back to Path
        </button>
      </div>
    );
  }

  // Completion screen
  if (isCompleted) {
    return (
      <div className="fixed inset-0 z-50 bg-white flex flex-col items-center justify-center p-6 animate-in fade-in duration-300">
        <div className="max-w-md w-full text-center">
          <div className="relative w-44 h-44 mx-auto mb-6">
            <Image
              src="/images/mascot-celebrate.svg"
              alt="Celebration Mascot"
              fill
              className="object-contain"
              priority
            />
          </div>

          <h2 className="text-3xl font-black text-amber-500 mb-2">Lesson Complete!</h2>
          <p className="text-slate-600 font-bold mb-6">
            You just expanded your language fluency!
          </p>

          {/* Stars */}
          <div className="flex items-center justify-center gap-3 mb-6">
            {[1, 2, 3].map((star) => (
              <span
                key={star}
                className={`text-4xl transition-transform ${
                  star <= (completionStats?.stars || 3)
                    ? "scale-110 drop-shadow-md"
                    : "opacity-30 grayscale"
                }`}
              >
                ⭐
              </span>
            ))}
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-3 gap-3 mb-8">
            <div className="p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-200">
              <Flame className="w-6 h-6 text-amber-500 mx-auto mb-1 fill-amber-500" />
              <div className="text-xs font-bold text-slate-500 uppercase">XP Gained</div>
              <div className="text-lg font-black text-amber-600">
                +{completionStats?.xpGained ?? 15}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-sky-50 border-2 border-sky-200">
              <Gem className="w-6 h-6 text-sky-500 mx-auto mb-1 fill-sky-500" />
              <div className="text-xs font-bold text-slate-500 uppercase">Gems</div>
              <div className="text-lg font-black text-sky-600">
                +{completionStats?.gemsGained ?? 15}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-50 border-2 border-emerald-200">
              <Trophy className="w-6 h-6 text-emerald-500 mx-auto mb-1" />
              <div className="text-xs font-bold text-slate-500 uppercase">Accuracy</div>
              <div className="text-lg font-black text-emerald-600">
                {heartsLostCount === 0 ? "100%" : heartsLostCount === 1 ? "85%" : "70%"}
              </div>
            </div>
          </div>

          <button
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            className="w-full duo-btn-green py-4 rounded-2xl font-black text-base uppercase tracking-wider shadow-lg"
          >
            Continue Journey
          </button>
        </div>
      </div>
    );
  }

  const progressPercent = exercisesList.length > 0 ? (currentIndex / exercisesList.length) * 100 : 0;
  const isInputFilled =
    selectedWords.length > 0 ||
    textInput.trim().length > 0 ||
    selectedOption !== null ||
    spokenTranscript.length > 0 ||
    (currentExercise?.type === "match_pairs" &&
      matchedPairIds.length === (currentExercise?.pairs || []).length);

  return (
    <div className="fixed inset-0 z-50 bg-white flex flex-col justify-between">
      {/* Top Header Bar */}
      <div className="max-w-4xl w-full mx-auto px-4 py-4 flex items-center gap-4">
        <button
          onClick={() => {
            sounds.playClick();
            setShowExitConfirm(true);
          }}
          className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition"
        >
          <X className="w-6 h-6" />
        </button>

        {/* Progress Bar */}
        <div className="flex-1 h-3.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
          <div
            className="h-full bg-emerald-500 rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Hearts */}
        <div className="flex items-center gap-1.5 font-extrabold text-rose-500 text-base">
          <Heart className="w-6 h-6 fill-rose-500 text-rose-500 animate-pulse" />
          <span>{heartsRemaining}</span>
        </div>
      </div>

      {/* Main Exercise Area */}
      <div className="flex-1 max-w-2xl w-full mx-auto px-4 py-4 flex flex-col justify-center overflow-y-auto">
        {currentExercise && (
          <div className="w-full">
            {/* Prompt */}
            <div className="mb-5">
              <span className="text-xs font-black uppercase tracking-wider text-slate-400 px-2.5 py-1 rounded-lg bg-slate-100 inline-block mb-2">
                {currentExercise.skill.toUpperCase()} SKILL
              </span>
              <h2 className="text-2xl md:text-3xl font-black text-slate-800 tracking-tight">
                {currentExercise.prompt}
              </h2>
            </div>

            {/* Source Phrase + Audio buttons (if not purely listening) */}
            {currentExercise.type !== "listening" && currentExercise.sourceText && (
              <div className="flex items-center gap-3 p-4 rounded-2xl bg-slate-50 border-2 border-slate-200 mb-6">
                {currentExercise.audioText && (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        sounds.playClick();
                        speakText(currentExercise.audioText!, speechCode, false);
                      }}
                      className="p-3 rounded-xl bg-sky-500 text-white hover:bg-sky-400 shadow-sm transition active:scale-95"
                      title="Listen"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => {
                        sounds.playClick();
                        speakText(currentExercise.audioText!, speechCode, true);
                      }}
                      className="p-3 rounded-xl bg-amber-100 text-amber-700 hover:bg-amber-200 shadow-sm transition active:scale-95"
                      title="Turtle slow speed"
                    >
                      <Turtle className="w-5 h-5" />
                    </button>
                  </div>
                )}
                <div>
                  <div className="text-lg md:text-xl font-black text-slate-800">
                    {currentExercise.sourceText}
                  </div>
                  {currentExercise.phonetic && (
                    <div className="text-xs text-slate-400 italic mt-0.5">
                      {currentExercise.phonetic}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* EXERCISE TYPE: WORD BANK */}
            {currentExercise.type === "word_bank" && (
              <div>
                {/* Assembled sentence slots */}
                <div className="min-h-[72px] p-3 rounded-2xl border-b-4 border-slate-200 bg-slate-50 flex flex-wrap gap-2 items-center mb-8">
                  {selectedWords.length === 0 ? (
                    <span className="text-slate-400 text-sm font-semibold pl-2">
                      Tap words below to build your sentence...
                    </span>
                  ) : (
                    selectedWords.map((word, i) => (
                      <button
                        key={`${word}-${i}`}
                        onClick={() => handleSelectedWordClick(word, i)}
                        className="duo-word-tile bg-white border-b-3 border-slate-300 text-emerald-700 font-bold px-3 py-1.5 rounded-xl shadow-xs animate-in zoom-in-95 duration-100"
                      >
                        {word}
                      </button>
                    ))
                  )}
                </div>

                {/* Available Word Bank Tokens */}
                <div className="flex flex-wrap gap-2.5 justify-center">
                  {availableWords.map((word, i) => (
                    <button
                      key={`${word}-${i}`}
                      onClick={() => handleTileClick(word, i)}
                      className="duo-word-tile"
                    >
                      {word}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* EXERCISE TYPE: SPEAKING (MICROPHONE) */}
            {currentExercise.type === "speaking" && (
              <div className="text-center py-4">
                <div className="p-6 rounded-3xl bg-sky-50/60 border-2 border-sky-200 mb-6">
                  <div className="text-2xl md:text-3xl font-black text-slate-800 mb-2">
                    {currentExercise.targetText}
                  </div>
                  {currentExercise.phonetic && (
                    <div className="text-sm font-mono text-sky-700 mb-4">
                      {currentExercise.phonetic}
                    </div>
                  )}

                  <div className="flex justify-center gap-3">
                    <button
                      onClick={() => {
                        sounds.playClick();
                        speakText(currentExercise.targetText, speechCode, false);
                      }}
                      className="px-4 py-2 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center gap-2 font-bold text-xs text-slate-700 hover:bg-slate-50 transition"
                    >
                      <Volume2 className="w-4 h-4 text-sky-500" />
                      Listen Native
                    </button>
                    <button
                      onClick={() => {
                        sounds.playClick();
                        speakText(currentExercise.targetText, speechCode, true);
                      }}
                      className="px-4 py-2 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center gap-2 font-bold text-xs text-slate-700 hover:bg-slate-50 transition"
                    >
                      <Turtle className="w-4 h-4 text-amber-500" />
                      Slow Speed
                    </button>
                  </div>
                </div>

                {/* Big Mic Button */}
                <div className="flex flex-col items-center justify-center mb-4">
                  <button
                    onClick={toggleListening}
                    className={`w-24 h-24 rounded-full flex items-center justify-center shadow-xl transition-all duration-200 ${
                      isListening
                        ? "bg-rose-500 ring-8 ring-rose-200 scale-105"
                        : "duo-btn-blue ring-4 ring-sky-100"
                    }`}
                  >
                    {isListening ? (
                      <MicOff className="w-10 h-10 text-white animate-pulse" />
                    ) : (
                      <Mic className="w-10 h-10 text-white" />
                    )}
                  </button>

                  <div className="mt-3 text-sm font-extrabold text-slate-600">
                    {isListening ? "Listening... Speak now!" : "Tap microphone & speak"}
                  </div>
                </div>

                {/* Live Transcript & Similarity Feedback */}
                {spokenTranscript && (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 max-w-md mx-auto">
                    <div className="text-xs font-bold text-slate-400 uppercase mb-1">
                      You said:
                    </div>
                    <div className="text-base font-bold text-slate-800 mb-2">
                      &ldquo;{spokenTranscript}&rdquo;
                    </div>
                    {speechSimilarity !== null && (
                      <div className="flex items-center justify-center gap-2">
                        <div className="h-2 flex-1 max-w-[160px] bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              speechSimilarity >= 65 ? "bg-emerald-500" : "bg-amber-500"
                            }`}
                            style={{ width: `${speechSimilarity}%` }}
                          />
                        </div>
                        <span
                          className={`text-xs font-black ${
                            speechSimilarity >= 65 ? "text-emerald-600" : "text-amber-600"
                          }`}
                        >
                          {speechSimilarity}% Match
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Can't speak right now toggle */}
                <button
                  onClick={() => {
                    sounds.playClick();
                    setSpokenTranscript(currentExercise.targetText);
                    setSpeechSimilarity(100);
                  }}
                  className="mt-4 text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-slate-600 transition"
                >
                  Can&apos;t speak right now (Skip audio check)
                </button>
              </div>
            )}

            {/* EXERCISE TYPE: LISTENING */}
            {currentExercise.type === "listening" && (
              <div>
                <div className="flex justify-center items-center gap-4 py-8 mb-6">
                  <button
                    onClick={() => {
                      sounds.playClick();
                      speakText(currentExercise.audioText || currentExercise.sourceText, speechCode, false);
                    }}
                    className="p-6 rounded-3xl duo-btn-blue shadow-lg"
                    title="Play Audio"
                  >
                    <Volume2 className="w-12 h-12" />
                  </button>
                  <button
                    onClick={() => {
                      sounds.playClick();
                      speakText(currentExercise.audioText || currentExercise.sourceText, speechCode, true);
                    }}
                    className="p-4 rounded-2xl bg-amber-100 text-amber-700 hover:bg-amber-200 border-b-4 border-amber-300 shadow-sm"
                    title="Slow speed"
                  >
                    <Turtle className="w-8 h-8" />
                  </button>
                </div>

                {/* If options exist, show multiple choice; else show word bank */}
                {currentExercise.options && Array.isArray(currentExercise.options) && currentExercise.options.length > 0 ? (
                  <div className="space-y-3">
                    {currentExercise.options.map((opt: string, i: number) => (
                      <button
                        key={i}
                        onClick={() => {
                          sounds.playClick();
                          setSelectedOption(opt);
                        }}
                        className={`w-full p-4 rounded-2xl border-2 text-left font-bold text-base transition ${
                          selectedOption === opt
                            ? "bg-sky-50 border-sky-400 text-sky-700 shadow-xs"
                            : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div>
                    <div className="min-h-[64px] p-3 rounded-2xl border-b-4 border-slate-200 bg-slate-50 flex flex-wrap gap-2 items-center mb-6">
                      {selectedWords.map((word, i) => (
                        <button
                          key={`${word}-${i}`}
                          onClick={() => handleSelectedWordClick(word, i)}
                          className="duo-word-tile bg-white border-b-3 border-slate-300 text-emerald-700 font-bold px-3 py-1.5 rounded-xl shadow-xs"
                        >
                          {word}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2.5 justify-center">
                      {availableWords.map((word, i) => (
                        <button
                          key={`${word}-${i}`}
                          onClick={() => handleTileClick(word, i)}
                          className="duo-word-tile"
                        >
                          {word}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* EXERCISE TYPE: MATCH PAIRS */}
            {currentExercise.type === "match_pairs" && asPairs(currentExercise.pairs).length > 0 && (
              <div className="grid grid-cols-2 gap-4 py-2">
                {/* Left column */}
                <div className="space-y-3">
                  {asPairs(currentExercise.pairs).map((pair) => {
                    const isMatched = matchedPairIds.includes(pair.id);
                    const isSelected = selectedLeft === pair.id;
                    return (
                      <button
                        key={`left-${pair.id}`}
                        disabled={isMatched}
                        onClick={() => handleLeftPairClick(pair.id)}
                        className={`w-full p-4 rounded-2xl border-2 font-bold text-sm md:text-base text-left transition ${
                          isMatched
                            ? "bg-emerald-50 border-emerald-300 text-emerald-600 opacity-60"
                            : isSelected
                            ? "bg-sky-50 border-sky-500 text-sky-700 shadow-sm"
                            : "bg-white border-slate-200 text-slate-800 hover:bg-slate-50"
                        }`}
                      >
                        {pair.left}
                      </button>
                    );
                  })}
                </div>

                {/* Right column */}
                <div className="space-y-3">
                  {asPairs(currentExercise.pairs).map((pair) => {
                    const isMatched = matchedPairIds.includes(pair.id);
                    const isSelected = selectedRight === pair.id;
                    return (
                      <button
                        key={`right-${pair.id}`}
                        disabled={isMatched}
                        onClick={() => handleRightPairClick(pair.id)}
                        className={`w-full p-4 rounded-2xl border-2 font-bold text-sm md:text-base text-left transition ${
                          isMatched
                            ? "bg-emerald-50 border-emerald-300 text-emerald-600 opacity-60"
                            : isSelected
                            ? "bg-sky-50 border-sky-500 text-sky-700 shadow-sm"
                            : "bg-white border-slate-200 text-slate-800 hover:bg-slate-50"
                        }`}
                      >
                        {pair.right}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* EXERCISE TYPE: TRANSLATE TEXT / FILL BLANK */}
            {(currentExercise.type === "translate_text" || currentExercise.type === "fill_blank") && (
              <div>
                <textarea
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Type your translation in the target language..."
                  rows={3}
                  className="w-full p-4 rounded-2xl border-2 border-slate-200 focus:border-sky-500 focus:ring-4 focus:ring-sky-100 outline-hidden font-bold text-lg text-slate-800 resize-none transition mb-3"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      if (isInputFilled && !hasChecked) handleCheckAnswer();
                    }
                  }}
                />

                {/* Language-specific accent / input shortcut keys */}
                {accentKeysFor(languageCode).length > 0 && (
                  <div className="flex flex-wrap gap-2 justify-center mb-4">
                    {accentKeysFor(languageCode).map((char) => (
                      <button
                        key={char}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setTextInput((prev) => prev + char);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm border border-slate-300 shadow-2xs"
                      >
                        {char}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Response / Action Bar */}
      <div
        className={`border-t-2 p-4 md:px-8 transition-colors ${
          !hasChecked
            ? "bg-white border-slate-200"
            : isCorrect
            ? "bg-emerald-100/90 border-emerald-300"
            : "bg-rose-100/90 border-rose-300"
        }`}
      >
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* Feedback message */}
          {hasChecked ? (
            <div className="flex items-center gap-3">
              {isCorrect ? (
                <>
                  <CheckCircle2 className="w-9 h-9 text-emerald-600 fill-emerald-100 shrink-0" />
                  <div>
                    <div className="text-xl font-black text-emerald-800">
                      Spot On! Amazing Work!
                    </div>
                    {currentExercise?.explanation && (
                      <div className="text-xs font-semibold text-emerald-700 mt-0.5">
                        {currentExercise.explanation}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <AlertCircle className="w-9 h-9 text-rose-600 fill-rose-100 shrink-0" />
                  <div>
                    <div className="text-lg font-black text-rose-800">
                      Correct solution:
                    </div>
                    <div className="text-sm font-extrabold text-rose-950 font-mono">
                      {currentExercise?.targetText}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3">
                      {canRetry && (
                        <button
                          onClick={handleTryAgain}
                          className="flex items-center gap-1.5 text-xs font-extrabold text-rose-700 hover:text-rose-900 underline"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Try again
                        </button>
                      )}
                      <button
                        onClick={handleExplainWithAI}
                        className="flex items-center gap-1.5 text-xs font-extrabold text-purple-700 hover:text-purple-900 underline"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                        Ask AI Tutor why this is correct
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2 text-xs font-bold text-slate-400">
              <HelpCircle className="w-4 h-4" />
              <span>Answer carefully to keep your hearts safe</span>
            </div>
          )}

          {/* Action button: Check or Continue */}
          <div className="w-full sm:w-auto">
            {!hasChecked ? (
              <button
                disabled={!isInputFilled}
                onClick={handleCheckAnswer}
                className={`w-full sm:w-48 py-3.5 rounded-2xl font-black text-sm uppercase tracking-wider ${
                  isInputFilled
                    ? "duo-btn-green"
                    : "bg-slate-200 text-slate-400 border-b-4 border-slate-300 cursor-not-allowed"
                }`}
              >
                Check
              </button>
            ) : (
              <button
                onClick={handleContinue}
                className={`w-full sm:w-48 py-3.5 rounded-2xl font-black text-sm uppercase tracking-wider ${
                  isCorrect ? "duo-btn-green" : "duo-btn-rose"
                }`}
              >
                Continue
              </button>
            )}
          </div>
        </div>
      </div>

      {/* AI Tutor Explanation Modal */}
      {aiExplaining && (
        <div className="fixed inset-0 z-60 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border-2 border-purple-200 relative animate-in zoom-in-95 duration-150">
            <button
              onClick={() => {
                sounds.playClick();
                setAiExplaining(false);
              }}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-purple-100 flex items-center justify-center text-purple-600">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-lg text-slate-800">LingoAI Grammar Coach</h3>
                <div className="text-xs text-purple-600 font-bold">Personalized breakdown</div>
              </div>
            </div>

            {aiLoading ? (
              <div className="py-8 text-center">
                <RefreshCw className="w-8 h-8 text-purple-500 animate-spin mx-auto mb-2" />
                <div className="text-xs font-bold text-slate-500">
                  Analyzing sentence structure & grammar rules...
                </div>
              </div>
            ) : aiExplanation ? (
              <div className="space-y-4">
                <div className="p-3.5 rounded-2xl bg-purple-50 border border-purple-200">
                  <div className="text-xs font-black uppercase text-purple-700 mb-1">
                    Rule Breakdown
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {aiExplanation.rule}
                  </p>
                </div>

                {aiExplanation.culturalNote && (
                  <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium">
                    💡 <strong>Cultural nuance:</strong> {aiExplanation.culturalNote}
                  </div>
                )}

                <div className="text-center font-bold text-xs text-emerald-600">
                  {aiExplanation.encouragement}
                </div>
              </div>
            ) : null}

            <button
              onClick={() => {
                sounds.playClick();
                setAiExplaining(false);
              }}
              className="mt-6 w-full duo-btn-purple py-3 rounded-2xl font-black text-xs uppercase tracking-wider"
            >
              Back to Lesson
            </button>
          </div>
        </div>
      )}

      {/* Exit Confirmation Dialog */}
      {showExitConfirm && (
        <div className="fixed inset-0 z-60 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 text-center shadow-2xl border-2 border-slate-200 animate-in zoom-in-95 duration-150">
            <h3 className="text-xl font-black text-slate-800 mb-2">Quit lesson?</h3>
            <p className="text-xs text-slate-500 mb-6">
              All your progress in this active session will be discarded. Are you sure you want to exit?
            </p>
            <div className="space-y-2.5">
              <button
                onClick={() => {
                  sounds.playClick();
                  setShowExitConfirm(false);
                }}
                className="w-full duo-btn-blue py-3 rounded-2xl font-black text-xs uppercase tracking-wider"
              >
                Keep Learning
              </button>
              <button
                onClick={() => {
                  sounds.playClick();
                  onClose();
                }}
                className="w-full duo-btn-neutral py-3 rounded-2xl font-black text-xs uppercase tracking-wider"
              >
                End Session
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
