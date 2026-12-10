import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Frische, isolierte e2e-Datenbank anlegen. Laeuft VOR dem Start des e2e-Servers.
const root = fileURLToPath(new URL("..", import.meta.url));
const dbFile = "e2e/e2e.db";

rmSync(path.join(root, dbFile), { force: true });
rmSync(path.join(root, `${dbFile}-journal`), { force: true });

execSync("npx prisma migrate deploy", {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, DATABASE_URL: `file:./${dbFile}` },
});
