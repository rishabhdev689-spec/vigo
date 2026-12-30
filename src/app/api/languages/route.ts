import { NextResponse } from "next/server";
import { languages, units } from "@/db/schema";
import { withDb } from "@/lib/user";
import { jsonError } from "@/lib/http";
import { LANGUAGE_CODES } from "@/lib/languages";

export const dynamic = "force-dynamic";

export async function GET() {
  return withDb(async (db) => {
    try {
      const allLanguages = await db.select().from(languages);
      const allUnits = await db.select({ id: units.id, languageCode: units.languageCode }).from(units);

      const order = (code: string) => {
        const index = (LANGUAGE_CODES as readonly string[]).indexOf(code);
        return index === -1 ? LANGUAGE_CODES.length : index;
      };

      // Present languages in the canonical order (English first) so the picker
      // and any `languages[0]` fallback are deterministic regardless of DB order.
      const result = allLanguages
        .map((lang) => ({
          ...lang,
          unitCount: allUnits.filter((u) => u.languageCode === lang.code).length,
        }))
        .sort((a, b) => order(a.code) - order(b.code) || a.name.localeCompare(b.name));

      return NextResponse.json(result);
    } catch (error) {
      return jsonError(error);
    }
  });
}
