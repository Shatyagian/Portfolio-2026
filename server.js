import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { POST as track } from "./api/track.js";
import { POST as contact } from "./api/contact.js";
import { GET as stats } from "./api/stats.js";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 5173);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".pdf": "application/pdf",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8"
};

const ROUTES = {
  "/api/track": track,
  "/api/contact": contact,
  "/api/stats": stats
};

function requestHeaders(headers) {
  const result = new Headers();
  for (const [key, value] of Object.entries(headers)) {
    if (!value || ["host", "content-length", "connection"].includes(key.toLowerCase())) continue;
    result.set(key, Array.isArray(value) ? value.join(", ") : String(value));
  }
  return result;
}

async function invokeHandler(handler, req, res, url) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;

  const request = new Request(`http://localhost${url.pathname}${url.search}`, {
    method: req.method,
    headers: requestHeaders(req.headers),
    body: ["GET", "HEAD"].includes(req.method) ? undefined : body
  });

  try {
    const response = await handler(request);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error("API error", error);
    res.writeHead(500, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "Kesalahan server lokal." }));
  }
}

async function serveStatic(res, pathname) {
  let requested = decodeURIComponent(pathname);
  if (requested === "/") requested = "/index.html";
  if (requested === "/admin" || requested === "/admin/") requested = "/admin/index.html";
  if (requested.endsWith("/")) requested += "index.html";

  const filePath = path.resolve(ROOT, `.${requested}`);
  const relative = path.relative(ROOT, filePath);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    res.writeHead(403, { "content-type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  try {
    const body = await readFile(filePath);
    const type = MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream";
    res.writeHead(200, {
      "content-type": type,
      "cache-control": "no-store"
    });
    res.end(body);
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const handler = ROUTES[url.pathname];

  if (handler) {
    await invokeHandler(handler, req, res, url);
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { allow: "GET, HEAD" });
    res.end();
    return;
  }

  await serveStatic(res, url.pathname);
});

server.listen(PORT, () => {
  console.log(`Preview lokal: http://localhost:${PORT}`);
  console.log(`Dashboard:    http://localhost:${PORT}/admin`);
  console.log("Analytics lokal tersimpan di sementara sistem (tanpa DATABASE_URL).");
});
