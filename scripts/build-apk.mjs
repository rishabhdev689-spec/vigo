#!/usr/bin/env node
/**
 * Build the LingoMaster Android APK from the exported offline web app.
 *
 * Pipeline (mirrors what Gradle would do, using only SDK build-tools):
 *   aapt2 compile  res/**.xml → compiled resources
 *   aapt2 link     resources + AndroidManifest.xml + assets/www → base APK (resources + assets + manifest)
 *   javac          android/java/**\\/*.java → classes
 *   d8             classes → classes.dex
 *   (zip)          classes.dex added to the APK
 *   zipalign       align the APK
 *   apksigner      sign with a debug keystore (release-ready APK for sideloading)
 *
 * Requirements (all present on GitHub's ubuntu-latest runner):
 *   - ANDROID_HOME / ANDROID_SDK_ROOT with build-tools + a platform (android.jar)
 *   - a JDK (javac, keytool) and `zip`
 *
 * Usage: node scripts/build-apk.mjs [--out dist/LingoMaster.apk]
 */
import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

const root = process.cwd();
const outArgIndex = process.argv.indexOf("--out");
const outApk = path.resolve(
  root,
  outArgIndex !== -1 && process.argv[outArgIndex + 1]
    ? process.argv[outArgIndex + 1]
    : "dist/LingoMaster.apk"
);

const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || "/usr/local/lib/android/sdk";
const buildToolsRoot = path.join(sdk, "build-tools");
if (!existsSync(buildToolsRoot)) {
  console.error(`[apk] Android build-tools not found under ${buildToolsRoot}`);
  process.exit(1);
}
const buildTools = path.join(
  buildToolsRoot,
  readdirSync(buildToolsRoot)
    .filter((v) => /^\d+\.\d+\.\d+$/.test(v))
    .sort((a, b) => {
      const [a1, a2, a3] = a.split(".").map(Number);
      const [b1, b2, b3] = b.split(".").map(Number);
      return a1 - b1 || a2 - b2 || a3 - b3;
    })
    .pop() ?? ""
);

const platformsRoot = path.join(sdk, "platforms");
const platform = path.join(
  platformsRoot,
  readdirSync(platformsRoot)
    .filter((v) => /^android-\d+$/.test(v))
    .sort((a, b) => Number(a.split("-")[1]) - Number(b.split("-")[1]))
    .pop() ?? ""
);
const androidJar = path.join(platform, "android.jar");
if (!existsSync(androidJar)) {
  console.error(`[apk] android.jar not found under ${platformsRoot}`);
  process.exit(1);
}

const aapt2 = path.join(buildTools, "aapt2");
const d8 = path.join(buildTools, "d8");
const zipalign = path.join(buildTools, "zipalign");
const apksigner = path.join(buildTools, "apksigner");
for (const tool of [aapt2, d8, zipalign, apksigner]) {
  if (!existsSync(tool)) {
    console.error(`[apk] missing build-tool: ${tool}`);
    process.exit(1);
  }
}

const androidDir = path.join(root, "android");
const webOut = path.join(root, "out");
if (!existsSync(path.join(webOut, "index.html"))) {
  console.error("[apk] ./out/index.html is missing — run `node scripts/build-offline.mjs` first");
  process.exit(1);
}

const buildDir = path.join(root, ".apk-build");
rmSync(buildDir, { recursive: true, force: true });
mkdirSync(buildDir, { recursive: true });

const run = (label, command, args) => {
  console.log(`[apk] ${label}`);
  execFileSync(command, args, { stdio: "inherit" });
};

// 1. Assemble assets/www: the static export + the WebView bridge script.
const assetsWww = path.join(buildDir, "assets", "www");
mkdirSync(assetsWww, { recursive: true });
cpSync(webOut, assetsWww, { recursive: true });
cpSync(path.join(androidDir, "assets", "native-bridge.js"), path.join(assetsWww, "native-bridge.js"));

// Inject the bridge into index.html right after <body ...> so it is installed before app scripts.
const indexPath = path.join(assetsWww, "index.html");
{
  let html = readFileSync(indexPath, "utf8");
  if (!html.includes("native-bridge.js")) {
    html = html.replace(
      /<head([^>]*)>/i,
      '<head$1>\n    <script src="native-bridge.js"></script>'
    );
    writeFileSync(indexPath, html);
  }
}

// 2. Compile resources
const resDir = path.join(androidDir, "res");
const compiledRes = path.join(buildDir, "compiled-res.zip");
run("compile resources", aapt2, ["compile", "--dir", resDir, "-o", compiledRes]);

// 3. Link resources + manifest + assets → unsigned base APK
const baseApk = path.join(buildDir, "base.apk");
run("link resources", aapt2, [
  "link",
  "-o",
  baseApk,
  "-I",
  androidJar,
  "--manifest",
  path.join(androidDir, "AndroidManifest.xml"),
  "-A",
  path.join(buildDir, "assets"),
  "--java",
  path.join(buildDir, "gen"),
  "--min-sdk-version",
  "24",
  "--target-sdk-version",
  "34",
  "--version-code",
  "1",
  "--version-name",
  "1.0.0",
  compiledRes,
]);

// 4. Compile Java sources (including the generated R.java)
const javaSources = [];
const collectJava = (dir) => {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) collectJava(full);
    else if (entry.endsWith(".java")) javaSources.push(full);
  }
};
collectJava(path.join(androidDir, "java"));
if (existsSync(path.join(buildDir, "gen"))) collectJava(path.join(buildDir, "gen"));
const classesDir = path.join(buildDir, "classes");
mkdirSync(classesDir, { recursive: true });
run("compile java", "javac", [
  "--release",
  "11",
  "-classpath",
  androidJar,
  "-d",
  classesDir,
  ...javaSources,
]);

// 5. dex
const dexDir = path.join(buildDir, "dex");
mkdirSync(dexDir, { recursive: true });
const classFiles = [];
const collectClasses = (dir) => {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) collectClasses(full);
    else if (entry.endsWith(".class")) classFiles.push(full);
  }
};
collectClasses(classesDir);
run("d8 → classes.dex", d8, [
  "--min-api",
  "24",
  "--output",
  dexDir,
  "--lib",
  androidJar,
  ...classFiles,
]);

// 6. Add classes.dex to the APK (aapt2 link output is a normal zip)
run("add classes.dex", "zip", ["-q", "-j", baseApk, path.join(dexDir, "classes.dex")]);

// 7. Align + sign
const alignedApk = path.join(buildDir, "aligned.apk");
run("zipalign", zipalign, ["-f", "-p", "4", baseApk, alignedApk]);

const keystore = path.join(buildDir, "debug.keystore");
run("create keystore", "keytool", [
  "-genkeypair",
  "-keystore",
  keystore,
  "-storepass",
  "android",
  "-keypass",
  "android",
  "-alias",
  "lingomaster",
  "-keyalg",
  "RSA",
  "-keysize",
  "2048",
  "-validity",
  "10000",
  "-dname",
  "CN=LingoMaster Demo, OU=Demo, O=LingoMaster, L=Demo, S=Demo, C=IN",
]);

mkdirSync(path.dirname(outApk), { recursive: true });
run("apksigner sign", apksigner, [
  "sign",
  "--ks",
  keystore,
  "--ks-pass",
  "pass:android",
  "--key-pass",
  "pass:android",
  "--ks-key-alias",
  "lingomaster",
  "--out",
  outApk,
  alignedApk,
]);
run("verify signature", apksigner, ["verify", "--verbose", outApk]);

const sizeMb = (statSync(outApk).size / (1024 * 1024)).toFixed(2);
console.log(`\n[apk] ✔ built ${path.relative(root, outApk)} (${sizeMb} MB)`);
