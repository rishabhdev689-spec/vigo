import type { NextConfig } from "next";

/**
 * `NEXT_OFFLINE_EXPORT=1` builds the static bundle that ships inside the Android
 * APK (scripts/build-offline.mjs): no server, no API routes — the page calls a
 * bundled offline fetch shim instead (src/offline/entry.ts).
 */
const isOfflineExport = process.env.NEXT_OFFLINE_EXPORT === "1";

const nextConfig: NextConfig = isOfflineExport
  ? {
      // Static HTML export; `next build` writes ./out directly.
      output: "export",
      images: { unoptimized: true },
    }
  : {
      images: {
        // Mascot artwork ships as local SVG files in public/images.
        dangerouslyAllowSVG: true,
        contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
      },
      // Preview hosts (Arena / E2B) proxy the dev server on *.e2b.app; without this
      // Next.js blocks HMR/dev resources requested from those origins.
      allowedDevOrigins: ["*.e2b.app", "localhost", "127.0.0.1"],
    };

export default nextConfig;
