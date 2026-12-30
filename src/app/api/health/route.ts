import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { ok: false, dbConfigured: false, error: "DATABASE_URL is not set" },
      { status: 503 }
    );
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({ ok: false, dbConfigured: false }, { status: 503 });
  }

  try {
    await db.execute(sql`select 1`);
    return NextResponse.json({ ok: true, dbConfigured: true });
  } catch (error) {
    console.error("GET /api/health error:", error);
    return NextResponse.json({ ok: false, dbConfigured: true }, { status: 500 });
  }
}
