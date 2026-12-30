import { NextResponse } from "next/server";
import { languages, units } from "@/db/schema";
import { withDb } from "@/lib/user";
import { jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  return withDb(async (db) => {
    try {
      const allLanguages = await db.select().from(languages);
      const allUnits = await db.select({ id: units.id, languageCode: units.languageCode }).from(units);

      const result = allLanguages.map((lang) => ({
        ...lang,
        unitCount: allUnits.filter((u) => u.languageCode === lang.code).length,
      }));

      return NextResponse.json(result);
    } catch (error) {
      return jsonError(error);
    }
  });
}
