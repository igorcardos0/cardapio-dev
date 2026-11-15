import path from "node:path";
import type { NextConfig } from "next";

// raiz do monorepo (pnpm): o @cardapio/shared vem de packages/shared via symlink
const monorepoRoot = path.join(__dirname, "../..");

const nextConfig: NextConfig = {
  // imagem Docker enxuta: .next/standalone/apps/web/server.js
  output: "standalone",
  outputFileTracingRoot: monorepoRoot,
  // permite abrir o dev server por 127.0.0.1 (ferramentas de teste/automação)
  allowedDevOrigins: ["127.0.0.1"],
  images: {
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
  turbopack: {
    root: monorepoRoot,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
