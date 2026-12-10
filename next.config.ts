import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Verhindert, dass `next dev`/`next build` die AGENTS.md des Projekts veraendern.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
