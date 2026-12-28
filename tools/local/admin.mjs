/** Create or promote an administrator on the local instance, while it is running. */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const port = Number(process.env.LITTER_PG_PORT || 54329);
const result = spawnSync(
  process.execPath,
  [path.join(root, "apps/api/dist/cli/create-admin.js"), ...process.argv.slice(2)],
  {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: `postgresql://litter:litter@localhost:${port}/litter?schema=public` },
  },
);
process.exit(result.status ?? 1);
