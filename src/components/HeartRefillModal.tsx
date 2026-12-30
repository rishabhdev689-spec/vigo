"use client";

import React, { useState } from "react";
import { X, Heart, Gem, Dumbbell, Sparkles } from "lucide-react";
import { sounds } from "@/lib/sound";

interface HeartRefillModalProps {
  hearts: number;
  maxHearts: number;
  gems: number;
  onClose: () => void;
  onStartPractice: () => void;
  onGemRefill: () => Promise<void>;
}

export function HeartRefillModal({
  hearts,
  maxHearts,
  gems,
  onClose,
  onStartPractice,
  onGemRefill,
}: HeartRefillModalProps) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGemRefillClick = async () => {
    sounds.playClick();
    if (gems < 50) {
      setMessage("You need 50 gems to refill hearts! Try a free practice session instead.");
      return;
    }
    setLoading(true);
    setErrorMessage(null);
    setMessage(null);
    try {
      await onGemRefill();
      sounds.playCorrect();
      setMessage(`All ${maxHearts} hearts restored! Keep rocking!`);
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Refill failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border-2 border-slate-200 relative text-center">
        <button
          onClick={() => {
            sounds.playClick();
            onClose();
          }}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Mascot & Hearts Visual */}
        <div className="w-20 h-20 mx-auto mb-4 bg-rose-50 rounded-full flex items-center justify-center relative">
          <Heart className="w-10 h-10 fill-rose-500 text-rose-500 animate-pulse" />
          <div className="absolute -bottom-1 -right-1 bg-white rounded-full p-1 shadow-md border border-slate-200">
            <span className="text-xs font-black text-rose-600 px-1">
              {hearts}/{maxHearts}
            </span>
          </div>
        </div>

        <h3 className="text-2xl font-black text-slate-800 mb-1">
          {hearts === 0 ? "You're Out of Hearts!" : "Hearts & Health"}
        </h3>
        <p className="text-sm text-slate-500 mb-6 px-4">
          Hearts protect you when you make a mistake in lessons. You automatically regenerate 1 heart every 30 minutes!
        </p>

        {message && (
          <div className="mb-4 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800">
            {message}
          </div>
        )}
        {errorMessage && (
          <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
            {errorMessage}
          </div>
        )}

        {/* Action Options */}
        <div className="space-y-3">
          {/* Practice option */}
          <button
            onClick={() => {
              sounds.playClick();
              onClose();
              onStartPractice();
            }}
            className="w-full duo-btn-blue p-4 rounded-2xl flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                <Dumbbell className="w-5 h-5" />
              </div>
              <div>
                <div className="font-extrabold text-sm">Practice to Refill</div>
                <div className="text-xs text-sky-100">Earn +1 Heart & +10 XP (Free)</div>
              </div>
            </div>
            <span className="text-xs font-black bg-white/20 px-2.5 py-1 rounded-full uppercase">
              Free
            </span>
          </button>

          {/* Gem Refill option */}
          <button
            onClick={handleGemRefillClick}
            disabled={loading || hearts >= maxHearts}
            className={`w-full p-4 rounded-2xl flex items-center justify-between text-left border-b-4 transition ${
              hearts >= maxHearts
                ? "bg-slate-100 text-slate-400 border-slate-300 cursor-not-allowed"
                : "duo-btn-amber"
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="font-extrabold text-sm">Full Heart Refill</div>
                <div className="text-xs text-amber-100">Restore all {maxHearts} hearts instantly</div>
              </div>
            </div>
            <div className="flex items-center gap-1 bg-white/20 px-3 py-1 rounded-full text-xs font-black">
              <Gem className="w-3.5 h-3.5 fill-white" />
              <span>50</span>
            </div>
          </button>
        </div>

        <div className="mt-5 text-xs text-slate-400 font-semibold">
          Current Gems: <span className="text-sky-600 font-extrabold">{gems} 💎</span>
        </div>
      </div>
    </div>
  );
}
