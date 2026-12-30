import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
