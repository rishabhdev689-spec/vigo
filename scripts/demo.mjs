#!/usr/bin/env node
/**
 * One-command local demo:
 *   1. starts PGlite (Postgres compiled to WebAssembly) and exposes it over the
 *      Postgres wire protocol on a Unix domain socket inside the data dir, so the
 *      app can talk to it with the normal `pg` driver without opening a TCP port
 *      (a raw Postgres port is not an HTTP server and cannot be previewed).
 *   2. creates the schema from the generated SQL migration in ./drizzle
 *   3. seeds all languages, lessons, exercises, vocabulary and chat history
 *   4. starts `next dev` on DEMO_PORT (default 5433) with DATABASE_URL pointing at
 *      the demo database
 *
 * Usage: npm run demo            (extra args are forwarded to `next dev`, e.g. `npm run demo -- -p 3001`)
 * Env:   DEMO_PORT (5433), PGLITE_DATA_DIR (./.pglite)
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const dataDir = path.resolve(process.env.PGLITE_DATA_DIR || "./.pglite");
const port = process.env.DEMO_PORT || "5433";
const socketPath = path.join(dataDir, ".s.PGSQL.5432");
// `pg` (and drizzle-kit) accept a Unix socket directory via the `host` query parameter.
const databaseUrl = `postgresql://postgres:postgres@localhost/postgres?host=${dataDir}`;

mkdirSync(dataDir, { recursive: true });
// A previous run may have crashed and left the socket file behind; listen() would
// then fail with EADDRINUSE even though nothing is listening.
if (existsSync(socketPath)) {
  rmSync(socketPath, { force: true });
}

console.log(`[demo] starting PGlite (data: ${dataDir}, socket: ${socketPath})`);
const db = await PGlite.create({ dataDir });
// The app uses a `pg` Pool (max 10); default maxConnections is 1 and would reject
// concurrent requests with "Too many connections".
const server = new PGLiteSocketServer({ db, path: socketPath, maxConnections: 20 });
await server.start();
console.log(`[demo] Postgres wire server ready on ${socketPath}`);

// 1. Apply pending SQL migrations from ./drizzle, tracked in _demo_migrations so
//    the existing demo database picks up new migrations on the next start.
const migrationsDir = path.join(process.cwd(), "drizzle");
let migrationFiles = [];
try {
  migrationFiles = readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
} catch {
  /* no migrations dir */
}
if (migrationFiles.length === 0) {
  console.error(
    "[demo] no SQL migrations found in ./drizzle — run `npm run db:generate` first (needs DATABASE_URL)."
  );
  await server.stop();
  await db.close();
  process.exit(1);
}

await db.exec(
  "create table if not exists _demo_migrations (tag text primary key, applied_at timestamptz default now())"
);
const appliedRows = await db.query("select tag from _demo_migrations");
const applied = new Set(appliedRows.rows.map((r) => r.tag));

// Databases created before migration tracking existed already have the first
// migration's schema — baseline it instead of re-running CREATE TABLE.
if (applied.size === 0) {
  const usersTable = await db.query(
    "select table_name from information_schema.tables where table_schema = 'public' and table_name = 'users'"
  );
  if (usersTable.rows.length > 0 && migrationFiles.length > 0) {
    const firstTag = migrationFiles[0].replace(/\.sql$/, "");
    await db.query("insert into _demo_migrations (tag) values ($1)", [firstTag]);
    applied.add(firstTag);
    console.log(`[demo] existing schema detected — baselined ${firstTag}`);
  }
}

const pending = migrationFiles.filter((f) => !applied.has(f.replace(/\.sql$/, "")));
if (pending.length > 0) {
  console.log(`[demo] applying ${pending.length} migration(s): ${pending.join(", ")} …`);
  for (const file of pending) {
    const tag = file.replace(/\.sql$/, "");
    const sqlText = readFileSync(path.join(migrationsDir, file), "utf8").replace(
      /-->\s*statement-breakpoint/g,
      ""
    );
    await db.exec(sqlText);
    await db.query("insert into _demo_migrations (tag) values ($1)", [tag]);
  }
  console.log("[demo] migrations applied ✔");
} else {
  console.log("[demo] schema up to date — reusing existing demo database");
}

// 2. Seed through the app's own seed runner over the real Postgres wire protocol,
//    which proves the same code path production uses.
// NOTE: must be async — the PGlite socket server lives in this process, so a
// blocking execFileSync would deadlock the child's queries.
const env = { ...process.env, DATABASE_URL: databaseUrl };
console.log("\n[demo] seeding database …");
const seedExit = await new Promise((resolve) => {
  const seed = spawn("npx", ["tsx", "src/db/seed-runner.ts"], { stdio: "inherit", env });
  seed.on("exit", (code) => resolve(code ?? 1));
  seed.on("error", () => resolve(1));
});
if (seedExit !== 0) {
  console.error(`[demo] seeding failed (exit ${seedExit})`);
  await server.stop();
  await db.close();
  process.exit(seedExit);
}

// 3. Start the app.
const nextArgs = ["next", "dev", "-p", port, ...process.argv.slice(2)];
console.log(`\n[demo] starting ${nextArgs.join(" ")} (http://localhost:${port})\n`);
const child = spawn("npx", nextArgs, { stdio: "inherit", env });

async function shutdown(code = 0) {
  try {
    child.kill("SIGTERM");
    await server.stop();
    await db.close();
    rmSync(socketPath, { force: true });
  } catch {
    /* best effort */
  }
  process.exit(code);
}
child.on("exit", (code) => shutdown(code ?? 0));
process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
