/**
 * Run Litter on this machine without Docker: a bundled PostgreSQL, the API and
 * the web dev server. For trying it out and for development, not for hosting.
 *
 * Everything it stores (database, uploads) lives in .local/ at the repo root.
 */
import EmbeddedPostgres from "embedded-postgres";
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const at = (...parts) => path.join(root, ...parts);
const PG_PORT = Number(process.env.LITTER_PG_PORT || 54329);
const url = `postgresql://litter:litter@localhost:${PG_PORT}/litter?schema=public`;
const env = {
  ...process.env,
  NODE_ENV: "development",
  DATABASE_URL: url,
  INSTANCE_URL: "http://localhost:5173",
  PORT: "3000", // the web dev server proxies /api here
  BIND_HOST: "127.0.0.1",
  MEDIA_ROOT: at(".local", "media"),
};

const dataDir = at(".local", "postgres");
const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: "litter",
  password: "litter",
  port: PG_PORT,
  persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  onLog: () => {},
});

const children = [];
let stopping = false;
async function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  await pg.stop().catch(() => {});
  process.exit(code);
}
process.on("SIGINT", () => void stop(0));
process.on("SIGTERM", () => void stop(0));

function run(file, args, cwd) {
  const child = spawn(process.execPath, [file, ...args], { cwd, env, stdio: "inherit" });
  child.on("exit", (code) => void stop(code ?? 1));
  children.push(child);
}

try {
  if (!existsSync(at("apps/api/dist/main.js"))) {
    throw new Error("The API is not built yet. Run `pnpm build` first.");
  }

  const fresh = !existsSync(path.join(dataDir, "PG_VERSION"));
  if (fresh) await pg.initialise();
  await pg.start();
  const client = pg.getPgClient();
  await client.connect();
  const found = await client.query("SELECT 1 FROM pg_database WHERE datname = 'litter'");
  await client.end();
  if (found.rowCount === 0) await pg.createDatabase("litter");

  const prisma = createRequire(at("packages/database/package.json")).resolve("prisma/build/index.js");
  const migrated = spawnSync(process.execPath, [prisma, "migrate", "deploy"], {
    cwd: at("packages/database"),
    env,
    stdio: "inherit",
  });
  if (migrated.status !== 0) throw new Error("Database migrations failed.");

  run(at("apps/api/dist/main.js"), [], at("apps/api"));
  run(at("apps/web/node_modules/vite/bin/vite.js"), ["--strictPort"], at("apps/web"));
  console.log("\nLitter is starting at http://localhost:5173 (Ctrl+C stops it)\n");
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  await stop(1);
}
