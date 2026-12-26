// Local server (preview / Tensor hosting). On Vercel, static files are served by the
// platform and the functions in api/ handle /api/*.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { api } from "./lib/api.js";

const ROOT = import.meta.dirname;
const PUBLIC_DIR = join(ROOT, "public");
const DATA_DIR = process.env.DATA_DIR || join(ROOT, "data");
const PORT = Number(process.env.PORT) || 3000;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};

async function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === "/") rel = "/index.html";
  let filePath;
  if (!extname(rel)) {
    filePath = normalize(join(ROOT, `${rel}.html`));
  } else if (rel.endsWith(".html")) {
    filePath = normalize(join(ROOT, rel));
  } else {
    filePath = normalize(join(ROOT, rel));
    if (!existsSync(filePath)) filePath = normalize(join(PUBLIC_DIR, rel));
  }
  if (!filePath.startsWith(ROOT) || filePath.startsWith(DATA_DIR)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }
  try {
    const info = await stat(filePath);
    if (!info.isFile()) throw new Error("Not a file");
    const data = await readFile(filePath);
    const ext = extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": "no-cache, must-revalidate",
    });
    res.end(data);
  } catch {
    if (existsSync(join(ROOT, "404.html")) && rel !== "/404.html") {
      res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(await readFile(join(ROOT, "404.html")));
    }
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  try {
    if (url.pathname.startsWith("/api/")) return await api(req, res, url);
    return await serveStatic(req, res, url.pathname);
  } catch (error) {
    console.error(error);
    res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "Something went wrong on our side. Please try again." }));
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Xclusive Beauty Palace & Spa running on http://localhost:${PORT}`);
});
