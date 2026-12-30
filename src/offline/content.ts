/**
 * Bundled offline content for the Android build.
 *
 * Reuses the real seed modules so the APK ships the exact same 9 languages,
 * units, lessons, exercises, vocabulary and welcome chat message as the web
 * demo (src/db/seed.ts). The seed itself talks to Postgres via drizzle, so this
 * module runs the same logic against an in-memory "recording" database instead.
 */
import { seedDatabase } from "@/db/seed";

type Row = Record<string, any>;

export interface OfflineCatalogue {
  languages: Row[];
  units: Row[];
  lessons: Row[];
  exercises: Row[];
  progress: Row[];
  vocabulary: Row[];
  chat: Row[];
  user: Row | null;
}

/**
 * Map drizzle pg table objects to the offline table names.
 * Drizzle stores the SQL table name under a symbol.
 */
function tableNameOf(table: unknown): string {
  if (typeof table === "string") return table;
  const symbols = Object.getOwnPropertySymbols(table as object);
  for (const sym of symbols) {
    if (sym.toString().includes("Name")) {
      const value = (table as Record<symbol, unknown>)[sym];
      if (typeof value === "string") return value;
    }
  }
  return "";
}

/**
 * Run the real seed against an in-memory database that understands the small
 * drizzle surface the seed uses: insert().values().onConflictDoUpdate()/DoNothing()
 * and delete().where().
 */
export async function buildOfflineCatalogue(): Promise<OfflineCatalogue> {
  const tables = new Map<string, Row[]>();
  const bucket = (name: string) => {
    let list = tables.get(name);
    if (!list) {
      list = [];
      tables.set(name, list);
    }
    return list;
  };

  const insertRows = (name: string, rows: Row[], mode: "upsert" | "nothing" | "plain", set?: Row, target?: string) => {
    const list = bucket(name);
    const key = target === "code" ? "code" : "id";
    for (const row of rows) {
      const existing = list.find((r) => r[key] === row[key]);
      if (existing) {
        if (mode === "upsert") Object.assign(existing, set ?? row);
      } else {
        list.push({ ...row });
      }
    }
  };

  const db = {
    insert(table: unknown) {
      const name = tableNameOf(table);
      return {
        values(value: Row | Row[]) {
          const rows = Array.isArray(value) ? value : [value];
          const run = (mode: "upsert" | "nothing" | "plain", set?: Row, target?: string) => {
            insertRows(name, rows, mode, set, target);
            return Promise.resolve();
          };
          const promise = Promise.resolve().then(() => {
            insertRows(name, rows, "plain");
          });
          return Object.assign(promise, {
            onConflictDoUpdate({ target, set }: { target?: { name?: string }; set?: Row }) {
              const tname =
                typeof target === "string"
                  ? target
                  : target && typeof target === "object" && "name" in target
                    ? String(target.name)
                    : undefined;
              return run("upsert", set, tname);
            },
            onConflictDoNothing() {
              return run("nothing");
            },
          });
        },
      };
    },
    delete() {
      return { where: () => Promise.resolve() };
    },
  };

  await seedDatabase(db as never);

  return {
    languages: bucket("languages"),
    units: bucket("units"),
    lessons: bucket("lessons"),
    exercises: bucket("exercises"),
    progress: bucket("user_lesson_progress"),
    vocabulary: bucket("vocabulary"),
    chat: bucket("ai_chat_messages"),
    user: bucket("users")[0] ?? null,
  };
}
