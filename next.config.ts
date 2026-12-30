import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Mascot artwork ships as local SVG files in public/images.
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
};

export default nextConfig;
