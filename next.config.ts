import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Verhindert, dass `next dev`/`next build` die AGENTS.md des Projekts veraendern.
  agentRules: false,
  // better-sqlite3 ist ein natives Modul und darf nicht ins Server-Bundle gepackt werden.
  serverExternalPackages: ["better-sqlite3", "@prisma/adapter-better-sqlite3"],
  experimental: {
    agentUpgrade: false,
    // Vertragsdokumente werden als PDF (max. 10 MB) ueber eine Server Action hochgeladen.
    // Das Standardlimit fuer Server-Action-Bodies liegt bei 1 MB; es wird hier auf 12 MB
    // angehoben, damit ein gueltiges PDF bis 10 MB tatsaechlich hochgeladen werden kann.
    serverActions: {
      bodySizeLimit: "12mb",
    },
  },
};

export default nextConfig;
