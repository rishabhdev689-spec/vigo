import { NextResponse } from "next/server";
import { DEMO_USER_ID, getOrCreateDemoUser, withDb } from "@/lib/user";
import { jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * Demo leaderboard: static rivals around the current user's real XP.
 * Documented as mock data — no league promotion logic exists; the client shows
 * a static "Top 3 advance" hint.
 */
const BASE_COMPETITORS = [
  { id: "comp_1", name: "Mateo Silva", avatar: "fox", xp: 540, streak: 18, country: "🇪🇸" },
  { id: "comp_2", name: "Elena Rostova", avatar: "cat", xp: 480, streak: 14, country: "🇷🇺" },
  { id: "comp_3", name: "Liam O'Connor", avatar: "bear", xp: 395, streak: 9, country: "🇮🇪" },
  { id: "comp_4", name: "Yuki Tanaka", avatar: "panda", xp: 350, streak: 12, country: "🇯🇵" },
  { id: "comp_5", name: "Chloe Martin", avatar: "koala", xp: 245, streak: 6, country: "🇫🇷" },
  { id: "comp_6", name: "Marco Bianchi", avatar: "lion", xp: 210, streak: 4, country: "🇮🇹" },
  { id: "comp_7", name: "Sarah Jenkins", avatar: "rabbit", xp: 180, streak: 5, country: "🇬🇧" },
  { id: "comp_8", name: "Felix Weber", avatar: "dog", xp: 140, streak: 3, country: "🇩🇪" },
  { id: "comp_9", name: "Sofia Garcia", avatar: "duck", xp: 95, streak: 2, country: "🇲🇽" },
];

export async function GET() {
  return withDb(async (db) => {
    try {
      const currentUser = await getOrCreateDemoUser(db);

      const players = [
        ...BASE_COMPETITORS,
        {
          id: DEMO_USER_ID,
          name: currentUser.name,
          avatar: currentUser.avatar || "owl",
          avatarUrl: currentUser.avatarUrl ?? null,
          xp: currentUser.xp,
          streak: currentUser.streak,
          country: "🌟",
          isCurrentUser: true,
        },
      ].sort((a, b) => b.xp - a.xp);

      const ranked = players.map((player, idx) => ({ ...player, rank: idx + 1 }));

      return NextResponse.json({
        league: currentUser.league || "Sapphire League",
        timeRemaining: "2 days 14 hrs",
        isDemoData: true,
        leaderboard: ranked,
      });
    } catch (error) {
      return jsonError(error);
    }
  });
}
