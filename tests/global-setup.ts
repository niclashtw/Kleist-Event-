import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export default function setup() {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const dbPath = path.join(root, "tests", "test.db");

  for (const suffix of ["", "-journal"]) {
    rmSync(`${dbPath}${suffix}`, { force: true });
  }

  execSync("npx prisma migrate deploy", {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: "file:./tests/test.db" },
  });
}
