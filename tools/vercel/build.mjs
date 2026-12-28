/**
 * Package Litter for Vercel: the built site as static files and the whole API as
 * one function, in Vercel's Build Output layout (.vercel/output).
 *
 * Run through `pnpm vercel:build`, after the workspace has been built.
 *   --local   use this machine's native libraries, for tools/vercel/preview.mjs
 */
import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const at = (...parts) => path.join(root, ...parts);
const local = process.argv.includes("--local");
const requireFrom = (pkg) => createRequire(at(pkg, "package.json"));

// Production deployments bring the database up to date; previews never touch it.
if (process.env.VERCEL_ENV === "production") {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Connect a Postgres database to this project first.");
  const prisma = requireFrom("packages/database").resolve("prisma/build/index.js");
  const migrated = spawnSync(process.execPath, [prisma, "migrate", "deploy"], {
    cwd: at("packages/database"),
    env: { ...process.env, DATABASE_URL: url },
    stdio: "inherit",
  });
  if (migrated.status !== 0) throw new Error("Database migrations failed.");
}

const out = at(".vercel/output");
rmSync(out, { recursive: true, force: true });

// Site
const site = path.join(out, "static");
cpSync(at("apps/web/dist"), site, { recursive: true });
cpSync(at("assets"), path.join(site, "assets"), { recursive: true });

// API
const fn = path.join(out, "functions/api.func");
mkdirSync(fn, { recursive: true });

const clientDir = path.dirname(requireFrom("packages/database").resolve("@prisma/client/package.json"));
const generated = path.join(clientDir, "../../.prisma/client");
const wanted = local ? /^(lib)?query_engine-(?!rhel|linux-musl).*\.node$/ : /^libquery_engine-rhel-openssl-3\.0\.x.*\.node$/;
const engine = readdirSync(generated).find((name) => wanted.test(name));
if (!engine) throw new Error(`No matching Prisma engine in ${generated}. Run \`pnpm db:generate\`.`);
cpSync(path.join(generated, engine), path.join(fn, engine));

const argon2 = path.dirname(requireFrom("apps/api").resolve("argon2/package.json"));
const platform = local ? `${process.platform}-${process.arch}` : "linux-x64";
cpSync(path.join(argon2, "prebuilds", platform), path.join(fn, "prebuilds", platform), { recursive: true });

await build({
  entryPoints: [at("apps/api/dist/serverless.js")],
  outfile: path.join(fn, "index.js"),
  bundle: true,
  platform: "node",
  target: "node22",
  format: "cjs",
  keepNames: true,
  logLevel: "warning",
  // Optional Nest features this app does not install; Nest copes without them.
  external: ["@nestjs/microservices", "@nestjs/microservices/*", "class-transformer/storage"],
  banner: {
    js: [
      `process.env.PRISMA_QUERY_ENGINE_LIBRARY ||= require("path").join(__dirname, ${JSON.stringify(engine)});`,
      // The function's disk does not persist, so uploads go in the database.
      `process.env.MEDIA_STORE ||= "database";`,
      `if (!process.env.INSTANCE_URL && process.env.VERCEL_PROJECT_PRODUCTION_URL) process.env.INSTANCE_URL = "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL;`,
    ].join("\n"),
  },
  footer: { js: "module.exports = module.exports.default;" },
});

writeFileSync(path.join(fn, "package.json"), '{"type":"commonjs"}\n');
writeFileSync(
  path.join(fn, ".vc-config.json"),
  JSON.stringify(
    { runtime: "nodejs22.x", handler: "index.js", launcherType: "Nodejs", shouldAddHelpers: false, maxDuration: 30 },
    null,
    2,
  ),
);
writeFileSync(
  path.join(out, "config.json"),
  JSON.stringify(
    {
      version: 3,
      routes: [
        {
          src: "/.*",
          headers: {
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
            "Referrer-Policy": "strict-origin-when-cross-origin",
            "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
          },
          continue: true,
        },
        { src: "^/api(?:/.*)?$", dest: "/api" },
        { src: "^/assets/index-.*$", headers: { "Cache-Control": "public, max-age=31536000, immutable" }, continue: true },
        { handle: "filesystem" },
        { src: "^/assets/.*$", status: 404 },
        { src: "/.*", dest: "/index.html" },
      ],
    },
    null,
    2,
  ),
);
console.log(`Packaged for Vercel in ${out}`);
