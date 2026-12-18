"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const {
  handleGenerateRequest,
  handleModelsRequest,
  sendJson
} = require("./api/_lib/geminiProxy");

const ROOT_DIR = path.join(__dirname, "frontend");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".ttf": "font/ttf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8"
};

const BLOCKED_SEGMENTS = new Set([
  ".env",
  ".gitignore",
  "server.js",
  "package.json",
  "package-lock.json",
  "vercel.json",
  "readme.md"
]);

function loadDotEnv(envPath) {
  if (!fs.existsSync(envPath)) return;
  try {
    const raw = fs.readFileSync(envPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (key && !(key in process.env)) {
        process.env[key] = val;
      }
    }
  } catch {
    // Ignore unreadable .env
  }
}

function isBlockedStaticPath(relPath) {
  const normalized = relPath.replace(/\\/g, "/").toLowerCase();
  const segments = normalized.split("/").filter(Boolean);
  if (!segments.length) return false;
  if (segments[0] === "api" || segments[0] === "tests" || segments[0] === "node_modules") {
    return true;
  }
  return segments.some((seg) => BLOCKED_SEGMENTS.has(seg) || seg.startsWith(".env"));
}

function createAppServer(deps = {}) {
  return http.createServer(async (req, res) => {
    const urlObj = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = decodeURIComponent(urlObj.pathname);

    if (pathname === "/api/generate") {
      return handleGenerateRequest(req, res, deps);
    }

    if (pathname === "/api/models") {
      return handleModelsRequest(req, res, deps);
    }

    if (pathname === "/api/health") {
      const configured = Boolean(
        (deps.apiKey !== undefined ? deps.apiKey : (process.env.GEMINI_API_KEY || "")).trim()
      );
      return sendJson(res, 200, { ok: true, configured });
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      return sendJson(res, 405, { error: "Method not allowed." });
    }

    let rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    if (rel === "chatbot" || rel === "chatbot/") {
      rel = "chatbot/index.html";
    }
    if (isBlockedStaticPath(rel)) {
      return sendJson(res, 404, { error: "Not found." });
    }

    const resolved = path.resolve(ROOT_DIR, rel);
    if (!resolved.startsWith(ROOT_DIR + path.sep) && resolved !== path.join(ROOT_DIR, "index.html")) {
      return sendJson(res, 403, { error: "Forbidden." });
    }

    fs.stat(resolved, (err, stat) => {
      if (err || !stat.isFile()) {
        return sendJson(res, 404, { error: "Not found." });
      }
      const ext = path.extname(resolved).toLowerCase();
      res.statusCode = 200;
      res.setHeader("Content-Type", MIME_TYPES[ext] || "application/octet-stream");
      res.setHeader("X-Content-Type-Options", "nosniff");
      if (req.method === "HEAD") {
        return res.end();
      }
      fs.createReadStream(resolved).pipe(res);
    });
  });
}

const { exec } = require("child_process");

function openBrowser(url) {
  const cmd = process.platform === "win32"
    ? `start "" "${url}"`
    : process.platform === "darwin"
      ? `open "${url}"`
      : `xdg-open "${url}"`;
  exec(cmd, () => {});
}

if (require.main === module) {
  loadDotEnv(path.join(__dirname, ".env"));
  const basePort = Number(process.env.PORT) || 8080;
  const shouldOpen = process.argv.includes("--open") || process.env.OPEN_BROWSER === "1";

  const startOnPort = (port, attemptsLeft = 10) => {
    const server = createAppServer();
    server.on("error", (err) => {
      if (err && err.code === "EADDRINUSE" && attemptsLeft > 0) {
        startOnPort(port + 1, attemptsLeft - 1);
        return;
      }
      console.error(`Failed to start server on port ${port}:`, err.message);
      process.exit(1);
    });
    server.listen(port, () => {
      const url = `http://localhost:${port}`;
      console.log(`APS Techno Services & APS Buddy AI Assistant running at ${url}`);
      console.log("Press Ctrl+C to stop the server.");
      if (shouldOpen) {
        openBrowser(url);
      }
    });
  };

  startOnPort(basePort);
}

module.exports = { createAppServer, loadDotEnv };
