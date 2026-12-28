/**
 * Try the packaged Vercel build on this machine, without Vercel.
 *
 *   node tools/vercel/build.mjs --local
 *   DATABASE_URL=... node tools/vercel/preview.mjs      http://localhost:4100
 */
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../.vercel/output");
const { routes } = JSON.parse(readFileSync(path.join(out, "config.json"), "utf8"));
const api = createRequire(import.meta.url)(path.join(out, "functions/api.func/index.js"));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
const port = Number(process.env.PORT || 4100);

http
  .createServer((req, res) => {
    let file = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    let status = 200;
    const send = (name) => {
      const full = path.join(out, "static", name);
      if (!full.startsWith(path.join(out, "static")) || !existsSync(full) || !statSync(full).isFile()) return false;
      res.writeHead(status, { "Content-Type": TYPES[path.extname(full)] ?? "application/octet-stream" });
      createReadStream(full).pipe(res);
      return true;
    };
    for (const route of routes) {
      if (route.handle === "filesystem") {
        if (send(file)) return;
        continue;
      }
      const whole = new RegExp(`^(?:${route.src})$`);
      if (!whole.test(file)) continue;
      for (const [name, value] of Object.entries(route.headers ?? {})) res.setHeader(name, value);
      if (route.continue) continue;
      if (route.status) return void res.writeHead(route.status).end();
      if (route.dest === "/api") return void api(req, res);
      file = route.dest;
      if (send(file)) return;
    }
    res.writeHead(404).end();
  })
  .listen(port, "127.0.0.1", () => console.log(`Vercel build preview at http://localhost:${port}`));
