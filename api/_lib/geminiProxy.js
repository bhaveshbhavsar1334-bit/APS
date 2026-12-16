"use strict";

const { APS_KNOWLEDGE_BASE } = require("./apsKnowledge");

const MAX_BODY_BYTES = 12 * 1024 * 1024; // 12 MB
const MAX_TURNS = 30;
const MAX_PARTS_PER_TURN = 10;
const MAX_TEXT_CHARS = 150000;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_GENERATE_MAX = 20;
const RATE_LIMIT_MODELS_MAX = 30;
const UPSTREAM_TIMEOUT_MS = 35000;
const PER_ATTEMPT_TIMEOUT_MS = 12000;

const ALLOWED_INLINE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf"
]);

const DEFAULT_FALLBACK_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
  "gemini-flash-lite-latest",
  "gemini-3.5-flash-lite"
];

const RETRYABLE_UPSTREAM_STATUSES = new Set([404, 429, 500, 502, 503, 504]);

const NON_CHAT_MODEL_RE = /(-tts\b|-image\b|transcribe|computer-use|robotics|lyria|nano-banana|antigravity|gemma)/i;

const rateBuckets = new Map();

function getClientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) {
    return xff.split(",")[0].trim();
  }
  const realIp = req.headers["x-real-ip"];
  if (typeof realIp === "string" && realIp.trim()) {
    return realIp.trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

function checkRateLimit(req, bucketName, maxRequests) {
  const now = Date.now();
  const key = `${bucketName}:${getClientIp(req)}`;

  // Prune stale buckets occasionally to bound memory
  if (rateBuckets.size > 2000) {
    for (const [k, entry] of rateBuckets.entries()) {
      if (now - entry.windowStart >= RATE_LIMIT_WINDOW_MS) {
        rateBuckets.delete(k);
      }
    }
  }

  let entry = rateBuckets.get(key);
  if (!entry || now - entry.windowStart >= RATE_LIMIT_WINDOW_MS) {
    entry = { windowStart: now, count: 0 };
    rateBuckets.set(key, entry);
  }

  entry.count += 1;
  const remaining = Math.max(0, maxRequests - entry.count);
  const resetSeconds = Math.ceil((entry.windowStart + RATE_LIMIT_WINDOW_MS - now) / 1000);

  return {
    allowed: entry.count <= maxRequests,
    limit: maxRequests,
    remaining,
    resetSeconds: Math.max(1, resetSeconds)
  };
}

function setRateLimitHeaders(res, rl) {
  res.setHeader("X-RateLimit-Limit", String(rl.limit));
  res.setHeader("X-RateLimit-Remaining", String(rl.remaining));
  res.setHeader("X-RateLimit-Reset", String(rl.resetSeconds));
  if (!rl.allowed) {
    res.setHeader("Retry-After", String(rl.resetSeconds));
  }
}

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") {
    return req.body;
  }
  if (typeof req.body === "string") {
    if (Buffer.byteLength(req.body, "utf8") > MAX_BODY_BYTES) {
      const err = new Error("Request body exceeds 12 MB limit.");
      err.statusCode = 413;
      throw err;
    }
    return JSON.parse(req.body);
  }

  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let settled = false;

    req.on("data", (chunk) => {
      if (settled) return;
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        settled = true;
        const err = new Error("Request body exceeds 12 MB limit.");
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) {
        const err = new Error("Request body is required.");
        err.statusCode = 400;
        reject(err);
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        const err = new Error("Invalid JSON request body.");
        err.statusCode = 400;
        reject(err);
      }
    });

    req.on("error", () => {
      if (settled) return;
      settled = true;
      const err = new Error("Failed to read request body.");
      err.statusCode = 400;
      reject(err);
    });
  });
}

function sanitizeModelId(rawModel) {
  const model = typeof rawModel === "string" && rawModel.trim()
    ? rawModel.trim()
    : "gemini-3.1-flash-lite";
  if (!/^[a-zA-Z0-9._-]{2,80}$/.test(model)) {
    return null;
  }
  return model;
}

function validateParts(rawParts) {
  if (!Array.isArray(rawParts) || rawParts.length === 0 || rawParts.length > MAX_PARTS_PER_TURN) {
    return null;
  }
  const cleanParts = [];
  for (const part of rawParts) {
    if (!part || typeof part !== "object") return null;

    if (typeof part.text === "string") {
      if (part.text.length > MAX_TEXT_CHARS) {
        return null;
      }
      cleanParts.push({ text: part.text });
    } else if (part.inlineData && typeof part.inlineData === "object") {
      const mimeType = String(part.inlineData.mimeType || "").toLowerCase();
      const data = part.inlineData.data;
      if (!ALLOWED_INLINE_MIMES.has(mimeType) || typeof data !== "string" || !data.length) {
        return null;
      }
      if (!/^[A-Za-z0-9+/=]+$/.test(data)) {
        return null;
      }
      cleanParts.push({
        inlineData: { mimeType, data }
      });
    } else {
      return null;
    }
  }
  return cleanParts;
}

function validateGenerateBody(body) {
  if (!body || typeof body !== "object") {
    return { error: "Invalid request payload.", status: 400 };
  }

  const model = sanitizeModelId(body.model);
  if (!model) {
    return { error: "Invalid Gemini model identifier.", status: 400 };
  }

  if (!Array.isArray(body.contents) || body.contents.length === 0 || body.contents.length > MAX_TURNS) {
    return { error: "Conversation contents must contain between 1 and 30 turns.", status: 400 };
  }

  const cleanContents = [];
  for (const turn of body.contents) {
    if (!turn || (turn.role !== "user" && turn.role !== "model")) {
      return { error: "Each conversation turn must have role 'user' or 'model'.", status: 400 };
    }
    const cleanParts = validateParts(turn.parts);
    if (!cleanParts) {
      return { error: "Invalid or oversized message content or unsupported attachment type.", status: 400 };
    }
    cleanContents.push({ role: turn.role, parts: cleanParts });
  }

  let clientSystemText = "";
  if (body.systemInstruction !== undefined) {
    const sysParts = body.systemInstruction?.parts;
    if (!Array.isArray(sysParts) || sysParts.length !== 1 || typeof sysParts[0]?.text !== "string") {
      return { error: "Invalid systemInstruction format.", status: 400 };
    }
    if (sysParts[0].text.length > 8000) {
      return { error: "systemInstruction exceeds maximum allowed length.", status: 400 };
    }
    clientSystemText = sysParts[0].text.trim();
  }

  const rawGenCfg = body.generationConfig && typeof body.generationConfig === "object"
    ? body.generationConfig
    : {};
  const cleanGenCfg = {};

  if (rawGenCfg.temperature !== undefined) {
    const t = Number(rawGenCfg.temperature);
    if (Number.isFinite(t) && t >= 0 && t <= 2) {
      cleanGenCfg.temperature = t;
    }
  }
  if (rawGenCfg.maxOutputTokens !== undefined) {
    const m = Math.floor(Number(rawGenCfg.maxOutputTokens));
    if (Number.isFinite(m) && m >= 1 && m <= 8192) {
      cleanGenCfg.maxOutputTokens = m;
    }
  }
  if (rawGenCfg.thinkingConfig && typeof rawGenCfg.thinkingConfig === "object") {
    const budget = Math.floor(Number(rawGenCfg.thinkingConfig.thinkingBudget));
    if (Number.isFinite(budget) && budget >= 0 && budget <= 8192) {
      cleanGenCfg.thinkingConfig = { thinkingBudget: budget };
    }
  }

  const mergedSystemText = [clientSystemText, APS_KNOWLEDGE_BASE].filter(Boolean).join("\n\n");

  const upstreamPayload = {
    contents: cleanContents,
    generationConfig: cleanGenCfg,
    systemInstruction: { parts: [{ text: mergedSystemText }] }
  };

  return {
    model,
    stream: body.stream !== false,
    upstreamPayload
  };
}

function buildUpstreamUrl(mode, model, method) {
  const query = method === "streamGenerateContent" ? "?alt=sse" : "";
  if (mode === "vertexExpress") {
    return `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(model)}:${method}${query}`;
  }
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:${method}${query}`;
}

function safeClientErrorMessage(status) {
  if (status === 400) return "The AI request could not be processed. Check the model selection or attachment format.";
  if (status === 401 || status === 403) return "Server AI authentication failed. Verify the server GEMINI_API_KEY configuration.";
  if (status === 404) return "Selected Gemini model is unavailable on this API key.";
  if (status === 429) return "AI service rate limit or quota exceeded. Please wait briefly and try again.";
  if (status >= 500) return "Upstream AI service is temporarily unavailable. Please try again.";
  return "AI request failed. Please try again.";
}

async function resolveFallbackModelServer(apiKey, fetchImpl) {
  try {
    const res = await fetchImpl("https://generativelanguage.googleapis.com/v1beta/models", {
      headers: { "x-goog-api-key": apiKey }
    });
    if (!res.ok) return null;
    const data = await res.json();
    const models = (data.models || [])
      .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
      .map((m) => String(m.name || "").replace(/^models\//, ""))
      .filter((name) => name.includes("gemini") && !NON_CHAT_MODEL_RE.test(name));
    if (!models.length) return null;
    for (const preferred of DEFAULT_FALLBACK_MODELS) {
      if (models.includes(preferred)) return preferred;
    }
    return models.find((m) => m.includes("flash") && !m.includes("8b")) ||
      models.find((m) => m.includes("flash")) ||
      models[0];
  } catch {
    return null;
  }
}

async function fetchWithAttemptTimeout(fetchImpl, url, options, outerSignal, timeoutMs = PER_ATTEMPT_TIMEOUT_MS) {
  const attemptCtrl = new AbortController();
  const onOuterAbort = () => attemptCtrl.abort();
  if (outerSignal) {
    if (outerSignal.aborted) {
      attemptCtrl.abort();
    } else {
      outerSignal.addEventListener("abort", onOuterAbort, { once: true });
    }
  }
  const timer = setTimeout(() => attemptCtrl.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...options, signal: attemptCtrl.signal });
  } finally {
    clearTimeout(timer);
    if (outerSignal) {
      outerSignal.removeEventListener("abort", onOuterAbort);
    }
  }
}

async function fetchUpstreamWithFallbacks({ apiKey, model, method, payload, signal, fetchImpl }) {
  const sendOnce = (mode, targetModel, targetPayload) => {
    const url = buildUpstreamUrl(mode, targetModel, method);
    return fetchWithAttemptTimeout(
      fetchImpl,
      url,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify(targetPayload)
      },
      signal
    );
  };

  let activeMode = "aiStudio";
  let activeModel = model;
  let activePayload = payload;
  let res = null;
  let lastErr = null;

  try {
    res = await sendOnce(activeMode, activeModel, activePayload);
  } catch (err) {
    if (signal && signal.aborted) throw err;
    lastErr = err;
  }

  // Automatic Vertex AI Express fallback for AQ.-prefixed GCP Express keys
  if (res && !res.ok && (res.status === 400 || res.status === 401 || res.status === 403)) {
    try {
      const vertexRes = await sendOnce("vertexExpress", activeModel, activePayload);
      if (vertexRes.ok || (vertexRes.status !== 401 && vertexRes.status !== 403)) {
        res = vertexRes;
        activeMode = "vertexExpress";
      }
    } catch {
      // keep existing res
    }
  }

  // Retry without thinkingConfig if a model rejects thinkingBudget
  if (res && !res.ok && res.status === 400 && activePayload.generationConfig?.thinkingConfig) {
    const stripped = {
      ...activePayload,
      generationConfig: { ...activePayload.generationConfig }
    };
    delete stripped.generationConfig.thinkingConfig;
    activePayload = stripped;
    try {
      res = await sendOnce(activeMode, activeModel, activePayload);
    } catch (err) {
      if (signal && signal.aborted) throw err;
      lastErr = err;
      res = null;
    }
  }

  // Retry across resilient fallback models on attempt timeout, 404, or transient capacity errors (429/5xx)
  const shouldFailover = !res || (!res.ok && RETRYABLE_UPSTREAM_STATUSES.has(res.status));
  if (shouldFailover) {
    const candidates = [...DEFAULT_FALLBACK_MODELS];
    if (res && res.status === 404 && activeMode === "aiStudio") {
      const discovered = await resolveFallbackModelServer(apiKey, fetchImpl);
      if (discovered && !candidates.includes(discovered)) {
        candidates.unshift(discovered);
      }
    }
    for (const candidateModel of candidates) {
      if (candidateModel === activeModel) continue;
      if (signal && signal.aborted) break;
      try {
        const retryRes = await sendOnce(activeMode, candidateModel, activePayload);
        res = retryRes;
        activeModel = candidateModel;
        if (retryRes.ok || !RETRYABLE_UPSTREAM_STATUSES.has(retryRes.status)) {
          break;
        }
      } catch (err) {
        if (signal && signal.aborted) throw err;
        lastErr = err;
      }
    }
  }

  if (!res) {
    throw lastErr || new Error("Upstream AI request timed out.");
  }

  return { res, model: activeModel, mode: activeMode };
}

async function fetchNonStreamRecovery({ apiKey, failedModel, payload, signal, fetchImpl }) {
  const candidates = DEFAULT_FALLBACK_MODELS.filter((m) => m !== failedModel);
  for (const candidateModel of candidates) {
    if (signal && signal.aborted) break;
    try {
      const url = buildUpstreamUrl("aiStudio", candidateModel, "generateContent");
      const res = await fetchWithAttemptTimeout(
        fetchImpl,
        url,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey
          },
          body: JSON.stringify(payload)
        },
        signal
      );
      if (!res.ok) continue;
      const json = await res.json();
      const parts = json?.candidates?.[0]?.content?.parts || [];
      const text = parts.filter((p) => !p.thought).map((p) => p.text || "").join("");
      if (text.trim()) {
        return { ok: true, model: candidateModel, text };
      }
    } catch {
      // try next candidate
    }
  }
  return { ok: false };
}

async function handleGenerateRequest(req, res, deps = {}) {
  const fetchImpl = deps.fetchImpl || global.fetch;
  const apiKey = deps.apiKey !== undefined ? deps.apiKey : (process.env.GEMINI_API_KEY || "").trim();

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Method not allowed. Use POST /api/generate." });
  }

  const rl = checkRateLimit(req, "generate", RATE_LIMIT_GENERATE_MAX);
  setRateLimitHeaders(res, rl);
  if (!rl.allowed) {
    return sendJson(res, 429, { error: "Too many requests. Please wait a moment before sending another message." });
  }

  if (!apiKey) {
    return sendJson(res, 503, {
      error: "Server Gemini API key is not configured. Set GEMINI_API_KEY in the server environment."
    });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, err.statusCode || 400, { error: err.message || "Invalid request." });
  }

  const validated = validateGenerateBody(body);
  if (validated.error) {
    return sendJson(res, validated.status, { error: validated.error });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  req.on("close", () => {
    if (!res.writableEnded) controller.abort();
  });

  try {
    const method = validated.stream ? "streamGenerateContent" : "generateContent";
    const { res: upstream, model: resolvedModel } = await fetchUpstreamWithFallbacks({
      apiKey,
      model: validated.model,
      method,
      payload: validated.upstreamPayload,
      signal: controller.signal,
      fetchImpl
    });
    clearTimeout(timeout);

    if (!upstream.ok) {
      return sendJson(res, upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502, {
        error: safeClientErrorMessage(upstream.status)
      });
    }

    if (!validated.stream || !upstream.body) {
      const json = await upstream.json();
      const parts = json?.candidates?.[0]?.content?.parts || [];
      const text = parts.filter((p) => !p.thought).map((p) => p.text || "").join("");
      return sendJson(res, 200, { ok: true, model: resolvedModel, text });
    }

    res.statusCode = 200;
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Resolved-Model", resolvedModel);

    const reader = upstream.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    let emittedAnyText = false;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const jsonStr = trimmed.slice(5).trim();
        if (!jsonStr || jsonStr === "[DONE]") continue;
        try {
          const parsed = JSON.parse(jsonStr);
          if (parsed.error) {
            const recovery = await fetchNonStreamRecovery({
              apiKey,
              failedModel: resolvedModel,
              payload: validated.upstreamPayload,
              signal: controller.signal,
              fetchImpl
            });
            if (recovery.ok) {
              if (emittedAnyText) {
                res.write(`data: ${JSON.stringify({ reset: true })}\n\n`);
              }
              res.write(`data: ${JSON.stringify({ text: recovery.text })}\n\n`);
              res.write("data: [DONE]\n\n");
              res.end();
              return;
            }
            res.write(`data: ${JSON.stringify({ error: safeClientErrorMessage(parsed.error.code || 500) })}\n\n`);
            res.end();
            return;
          }
          const parts = parsed?.candidates?.[0]?.content?.parts;
          if (Array.isArray(parts)) {
            const text = parts.filter((p) => !p.thought).map((p) => p.text || "").join("");
            if (text) {
              emittedAnyText = true;
              res.write(`data: ${JSON.stringify({ text })}\n\n`);
            }
          }
        } catch {
          // ignore partial chunks
        }
      }
    }

    if (buffer.trim().startsWith("data:")) {
      try {
        const parsed = JSON.parse(buffer.trim().slice(5).trim());
        const parts = parsed?.candidates?.[0]?.content?.parts;
        if (Array.isArray(parts)) {
          const text = parts.filter((p) => !p.thought).map((p) => p.text || "").join("");
          if (text) {
            emittedAnyText = true;
            res.write(`data: ${JSON.stringify({ text })}\n\n`);
          }
        }
      } catch {
        // ignore
      }
    }

    res.write("data: [DONE]\n\n");
    res.end();
  } catch (err) {
    clearTimeout(timeout);
    if (res.headersSent) {
      try {
        res.write(`data: ${JSON.stringify({ error: "Stream interrupted." })}\n\n`);
        res.end();
      } catch {
        // ignore
      }
      return;
    }
    const isTimeout = err && err.name === "AbortError";
    return sendJson(res, isTimeout ? 504 : 502, {
      error: isTimeout
        ? "AI request timed out waiting for upstream response."
        : "Unable to reach the AI service right now. Please try again."
    });
  }
}

async function handleModelsRequest(req, res, deps = {}) {
  const fetchImpl = deps.fetchImpl || global.fetch;
  const apiKey = deps.apiKey !== undefined ? deps.apiKey : (process.env.GEMINI_API_KEY || "").trim();

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { error: "Method not allowed. Use GET /api/models." });
  }

  const rl = checkRateLimit(req, "models", RATE_LIMIT_MODELS_MAX);
  setRateLimitHeaders(res, rl);
  if (!rl.allowed) {
    return sendJson(res, 429, { error: "Too many model sync requests. Please wait briefly." });
  }

  if (!apiKey) {
    return sendJson(res, 503, {
      error: "Server Gemini API key is not configured. Set GEMINI_API_KEY in the server environment."
    });
  }

  try {
    const upstream = await fetchImpl("https://generativelanguage.googleapis.com/v1beta/models", {
      headers: { "x-goog-api-key": apiKey }
    });

    if (!upstream.ok) {
      // Vertex Express keys may not list AI Studio models endpoint; provide curated Flash list if key is valid
      if (upstream.status === 400 || upstream.status === 401 || upstream.status === 403) {
        return sendJson(res, 200, { models: DEFAULT_FALLBACK_MODELS, source: "curated" });
      }
      return sendJson(res, upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502, {
        error: safeClientErrorMessage(upstream.status)
      });
    }

    const data = await upstream.json();
    const models = (data.models || [])
      .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
      .map((m) => String(m.name || "").replace(/^models\//, ""))
      .filter((name) => name.includes("gemini") && !NON_CHAT_MODEL_RE.test(name));

    const sorted = [...new Set(models)].sort((a, b) => {
      const aFlash = a.includes("flash") ? 0 : 1;
      const bFlash = b.includes("flash") ? 0 : 1;
      return aFlash - bFlash || a.localeCompare(b);
    });

    return sendJson(res, 200, {
      models: sorted.length ? sorted : DEFAULT_FALLBACK_MODELS,
      source: "live"
    });
  } catch {
    return sendJson(res, 502, { error: "Failed to query available models." });
  }
}

module.exports = {
  handleGenerateRequest,
  handleModelsRequest,
  validateGenerateBody,
  safeClientErrorMessage,
  checkRateLimit,
  sendJson
};
