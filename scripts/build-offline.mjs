#!/usr/bin/env node
/**
 * Build the offline (Android APK) bundle:
 *
 *   1. `next build` with NEXT_OFFLINE_EXPORT=1 → client-only static site in ./out
 *      (there are no API routes in the export: `/api/*` is served by the shim)
 *   2. esbuild bundles src/offline/entry.ts (the offline `/api` fetch shim that
 *      runs the real game rules + seed content) into ./out/offline-bundle.js
 *   3. injects <script src="/offline-bundle.js"> at the top of <head> in
 *      ./out/index.html so the shim is installed before the app scripts run
 *
 * Output: ./out (a static site, copied into the Android assets directory by
 * .github/workflows/android.yml).
 *
 * Usage: node scripts/build-offline.mjs
 */
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "out");

console.log("[offline] building static export …");
rmSync(outDir, { recursive: true, force: true });
rmSync(path.join(root, ".next-export"), { recursive: true, force: true });

// `output: "export"` cannot contain API route handlers, so move src/app/api out
// of the way while exporting (the offline bundle serves `/api/*` instead) and
// always restore it afterwards, even if the build fails.
const apiDir = path.join(root, "src/app/api");
const apiStash = path.join(root, ".offline-api-stash");
rmSync(apiStash, { recursive: true, force: true });
let movedApi = false;
if (existsSync(apiDir)) {
  renameSync(apiDir, apiStash);
  movedApi = true;
}
try {
  execFileSync("npx", ["next", "build"], {
    stdio: "inherit",
    env: { ...process.env, NEXT_OFFLINE_EXPORT: "1" },
  });
} finally {
  if (movedApi) {
    rmSync(apiDir, { recursive: true, force: true });
    renameSync(apiStash, apiDir);
  }
}

if (!existsSync(path.join(outDir, "index.html"))) {
  console.error("[offline] `next build` did not create ./out/index.html");
  process.exit(1);
}

console.log("[offline] bundling the offline API shim …");
await build({
  entryPoints: [path.join(root, "src/offline/entry.ts")],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  outfile: path.join(outDir, "offline-bundle.js"),
  define: {
    "process.env.NODE_ENV": '"production"',
    // ai-assistant.ts falls back to process.env.OPENAI_MODEL; in the WebView
    // bundle there is no `process`, so give it an empty env object.
    "process.env": "{}",
  },
  alias: {
    // The seed imports the drizzle schema; the offline bundle only needs the
    // SQL table names/columns, so swap in a dependency-free stub.
    "@/db/schema": path.join(root, "src/offline/schema-stub.ts"),
  },
  plugins: [
    {
      // src/db/seed.ts imports the schema as a relative path (`./schema`);
      // esbuild aliases only match bare specifiers, so rewrite it here.
      name: "schema-stub",
      setup(build) {
        build.onResolve({ filter: /^\.\/schema$/ }, (args) => {
          if (args.importer.endsWith("src/db/seed.ts")) {
            return { path: path.join(root, "src/offline/schema-stub.ts") };
          }
          return null;
        });
      },
    },
  ],
  logLevel: "info",
});

// Load the shim BEFORE the Next.js app scripts so every `/api` call is handled offline.
const indexPath = path.join(outDir, "index.html");
let html = readFileSync(indexPath, "utf8");
if (!html.includes("offline-bundle.js")) {
  html = html.replace(
    /<head([^>]*)>/i,
    '<head$1>\n    <script src="offline-bundle.js"></script>\n    <meta name="lingomaster-offline" content="1">'
  );
  writeFileSync(indexPath, html);
}

console.log("[offline] bundled assets:");
for (const entry of readdirSync(outDir)) {
  const full = path.join(outDir, entry);
  console.log(`  ${entry}${statSync(full).isDirectory() ? "/" : ""}`);
}
console.log("[offline] done → ./out");
