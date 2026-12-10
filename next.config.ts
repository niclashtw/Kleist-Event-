import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Verhindert, dass `next dev`/`next build` die AGENTS.md des Projekts veraendern.
  agentRules: false,
  // better-sqlite3 ist ein natives Modul und darf nicht ins Server-Bundle gepackt werden.
  serverExternalPackages: ["better-sqlite3", "@prisma/adapter-better-sqlite3"],
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
