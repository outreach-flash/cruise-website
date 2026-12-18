import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  experimental: {
    // Next inflates the resume cache with maxOutputLength = 5x this (default 100mb -> 500mb); Workers' zlib caps it at 128mb
    // and throws ERR_OUT_OF_RANGE, so resumed pages hang. 20mb -> 100mb stays under the cap.
    maxPostponedStateSize: "20mb",
  },
  async headers() {
    return [
      {
        source: "/videos/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

// The `local` wrangler environment adds a local-only R2 bucket, so uploads work in `next dev` before R2 is enabled.
initOpenNextCloudflareForDev({ environment: "local" });
