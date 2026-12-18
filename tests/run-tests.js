"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const http = require("http");
const vm = require("vm");
const { createAppServer } = require("../server");
const { validateGenerateBody } = require("../api/_lib/geminiProxy");

const ROOT_DIR = path.resolve(__dirname, "..");
const FRONTEND_DIR = path.join(ROOT_DIR, "frontend");
const CHATBOT_DIR = path.join(FRONTEND_DIR, "chatbot");

function makeRequest(port, method, reqPath, bodyObj = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const bodyStr = bodyObj !== null ? JSON.stringify(bodyObj) : null;
    const reqHeaders = { ...headers };
    if (bodyStr !== null) {
      reqHeaders["Content-Type"] = "application/json";
      reqHeaders["Content-Length"] = Buffer.byteLength(bodyStr);
    }

    const req = http.request(
      { hostname: "127.0.0.1", port, path: reqPath, method, headers: reqHeaders },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks).toString("utf8")
          });
        });
      }
    );
    req.on("error", reject);
    if (bodyStr !== null) req.write(bodyStr);
    req.end();
  });
}

async function runStaticAndFrontendChecks() {
  const siteHtml = fs.readFileSync(path.join(FRONTEND_DIR, "index.html"), "utf8");
  const html = fs.readFileSync(path.join(CHATBOT_DIR, "index.html"), "utf8");
  const js = fs.readFileSync(path.join(CHATBOT_DIR, "script.js"), "utf8");
  const css = fs.readFileSync(path.join(CHATBOT_DIR, "style.css"), "utf8");
  const widgetJs = fs.readFileSync(path.join(CHATBOT_DIR, "widget.js"), "utf8");

  // 0. APS Website includes corner chatbot widget
  assert(siteHtml.includes('chatbot/widget.css'), "APS index.html must include chatbot/widget.css");
  assert(siteHtml.includes('chatbot/widget.js'), "APS index.html must include chatbot/widget.js");
  assert(widgetJs.includes('chatbot/index.html'), "widget.js must load chatbot/index.html");

  // 0b. Single-agent APS Buddy rename check (no Leo or other characters)
  assert(html.includes("APS Buddy"), "Chatbot HTML must use APS Buddy branding");
  assert(widgetJs.includes("APS Buddy"), "Widget JS must use APS Buddy branding");
  assert(!html.includes("voiceChatWidget"), "Multi-character Bots & Voices dock must be removed");
  for (const oldChar of ["Leo", "LEO", "leo", "Maya", "Aarav", "Nova", "Zara", "Max", "Elena"]) {
    const re = new RegExp(`\\b${oldChar}\\b`);
    assert(!re.test(html), `Chatbot HTML must not contain ${oldChar}`);
    assert(!re.test(js), `Chatbot JS must not contain ${oldChar}`);
  }

  // 1. Ensure no direct browser-side Gemini endpoints or API keys exist
  assert(!js.includes("generativelanguage.googleapis.com"), "script.js must not call generativelanguage.googleapis.com directly");
  assert(!js.includes("aiplatform.googleapis.com"), "script.js must not call aiplatform.googleapis.com directly");
  assert(!html.includes("apiKeyInput"), "chatbot/index.html must not contain apiKeyInput");
  assert(!/AIza[0-9A-Za-z_-]{20,}|AQ\.[A-Za-z0-9_-]{20,}/.test(html + js + css + widgetJs), "No hardcoded API keys allowed in frontend files");

  // 2. Ensure every DOM ID referenced in script.js exists in chatbot/index.html
  const idMatches = [...js.matchAll(/document\.getElementById\("([^"]+)"\)/g)].map((m) => m[1]);
  const uniqueIds = [...new Set(idMatches)];
  for (const id of uniqueIds) {
    assert(html.includes(`id="${id}"`), `Missing DOM ID in chatbot/index.html: ${id}`);
  }

  // 3. Test script.js in a mocked browser DOM to verify legacy storage cleanup, Leo->EV migration, and pure helpers
  const elements = new Map();
  function makeMockEl(id) {
    return {
      id,
      value: "",
      textContent: "",
      innerHTML: "",
      hidden: false,
      disabled: false,
      checked: false,
      style: {},
      dataset: {},
      options: [],
      scrollHeight: 100,
      scrollTop: 0,
      clientHeight: 100,
      classList: {
        _set: new Set(),
        add(c) { this._set.add(c); },
        remove(c) { this._set.delete(c); },
        toggle(c, f) {
          if (f === undefined) {
            this._set.has(c) ? this._set.delete(c) : this._set.add(c);
          } else if (f) {
            this._set.add(c);
          } else {
            this._set.delete(c);
          }
        },
        contains(c) { return this._set.has(c); }
      },
      setAttribute() {},
      addEventListener() {},
      querySelector() { return null; },
      appendChild() {},
      append() {},
      closest() { return null; }
    };
  }

  const createStorage = (initial = {}) => {
    const map = new Map(Object.entries(initial));
    return {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k)
    };
  };

  const mockSession = createStorage({
    gemini_assistant_api_key: "legacy-session-key",
    gemini_assistant_endpoint_mode: "aiStudio",
    unrelated_session_item: "keep-me"
  });
  const mockLocal = createStorage({
    gemini_assistant_api_key_v1: "legacy-local-key",
    gemini_assistant_endpoint_mode_v1: "vertexExpress",
    gemini_assistant_conversations_v1: JSON.stringify([{ id: "c1", title: "Saved Chat", createdAt: 1, updatedAt: 1, messages: [] }]),
    gemini_assistant_active_id_v1: "c1",
    gemini_assistant_prefs_v2: JSON.stringify({ model: "gemini-2.5-flash", rememberApiKey: true, activeBotId: "leo" })
  });

  const sandbox = {
    window: {
      addEventListener() {},
      speechSynthesis: { getVoices: () => [], cancel() {}, speak() {}, resume() {} },
      confirm: () => true,
      prompt: () => "Renamed"
    },
    navigator: { onLine: true, language: "en-US", clipboard: { writeText: async () => {} } },
    sessionStorage: mockSession,
    localStorage: mockLocal,
    requestAnimationFrame: (cb) => cb(),
    fetch: async () => ({ ok: true, json: async () => ({ ok: true, configured: true }) }),
    document: {
      getElementById: (id) => {
        if (!elements.has(id)) elements.set(id, makeMockEl(id));
        return elements.get(id);
      },
      querySelectorAll: () => [],
      querySelector: () => null,
      createElement: (tag) => makeMockEl(tag),
      createDocumentFragment: () => ({ appendChild() {} }),
      addEventListener() {}
    },
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    URL
  };
  sandbox.globalThis = sandbox;

  const instrumented = js.replace(
    /init\(\);\r?\n\}\)\(\);/,
    "init(); globalThis.__TEST_API = { detectLanguage, renderMarkdown, stripMarkdownForSpeech, mapGeminiError, getActiveBot, BOTS, resetToFreshChat, getConversations: () => conversations, getActiveId: () => activeId };\n})();"
  );
  vm.runInNewContext(instrumented, sandbox);

  assert.strictEqual(mockSession.getItem("gemini_assistant_api_key"), null, "Legacy session key must be cleared on load");
  assert.strictEqual(mockSession.getItem("gemini_assistant_endpoint_mode"), null, "Legacy session endpoint must be cleared on load");
  assert.strictEqual(mockSession.getItem("unrelated_session_item"), "keep-me", "Unrelated sessionStorage must stay intact");
  assert.strictEqual(mockLocal.getItem("gemini_assistant_api_key_v1"), null, "Legacy localStorage key must be cleared on load");
  assert.strictEqual(mockLocal.getItem("gemini_assistant_endpoint_mode_v1"), null, "Legacy localStorage endpoint must be cleared on load");
  assert(mockLocal.getItem("gemini_assistant_conversations_v1").includes("Saved Chat"), "Conversations must remain intact");
  assert(!mockLocal.getItem("gemini_assistant_prefs_v2").includes("rememberApiKey"), "rememberApiKey flag stripped from prefs");

  const api = sandbox.__TEST_API;
  assert.strictEqual(api.BOTS.length, 1, "Only a single agent (APS Buddy) must exist");
  assert.strictEqual(api.getActiveBot().id, "ev", "Active bot must resolve to APS Buddy");
  assert.strictEqual(api.getActiveBot().name, "APS Buddy");

  // Verify auto-refresh starts a clean chat when messages exist without deleting saved history
  const convosBefore = api.getConversations();
  convosBefore[0].messages.push({ id: "m1", role: "user", text: "Hello", timestamp: 1 });
  const oldId = api.getActiveId();
  api.resetToFreshChat();
  assert.notStrictEqual(api.getActiveId(), oldId, "resetToFreshChat must open a fresh conversation");
  assert.strictEqual(api.getConversations().length, 2, "Previous conversation must remain in history");
  api.resetToFreshChat();
  assert.strictEqual(api.getConversations().length, 2, "Calling resetToFreshChat on empty chat must not duplicate empty convos");
  assert.strictEqual(api.detectLanguage("Hello world"), "en-US");
  assert.strictEqual(api.detectLanguage("नमस्ते आप कैसे हैं"), "hi-IN");
  assert.strictEqual(api.detectLanguage("नमस्कार तुम्ही कसे आहात"), "mr-IN");
  assert.strictEqual(api.detectLanguage("નમસ્તે તમે કેમ છો"), "gu-IN");

  const xss = api.renderMarkdown(`<script>alert(1)</script> [bad](javascript:alert(1))`);
  assert(!xss.includes("<script>") && !xss.includes('href="javascript:'));

  // 4. Verify APS Knowledge Base is merged into upstream systemInstruction
  const validated = validateGenerateBody({
    model: "gemini-3.5-flash-lite",
    contents: [{ role: "user", parts: [{ text: "What is APS address?" }] }],
    systemInstruction: { parts: [{ text: "You are EV." }] }
  });
  const sysText = validated.upstreamPayload.systemInstruction.parts[0].text;
  assert(sysText.includes("You are EV."), "Client systemInstruction must be preserved");
  assert(sysText.includes("Jalgaon 425001"), "APS address must be in knowledge base");
  assert(sysText.includes("Portcharge Hybrid 20K Pro"), "APS products must be in knowledge base");
  assert(sysText.includes("INSU COAT"), "INSU COAT must be in knowledge base");
  assert(sysText.includes("SMC Trench Covers"), "SMC Trench Covers must be in knowledge base");
  assert(sysText.includes("Pipe-in-Cage (PiC) Earthing"), "PiC Earthing must be in knowledge base");
}

async function runServerIntegrationChecks() {
  const SECRET = "TEST_SERVER_ONLY_GEMINI_SECRET_VALUE";
  let capturedHeaders = null;
  let capturedUrl = null;
  let capturedPayload = null;

  const mockFetch = async (url, opts = {}) => {
    capturedUrl = url;
    capturedHeaders = opts.headers || {};
    capturedPayload = opts.body ? JSON.parse(opts.body) : null;

    if (url.includes("/v1beta/models?") || url.endsWith("/v1beta/models")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          models: [
            { name: "models/gemini-2.5-flash", supportedGenerationMethods: ["generateContent"] },
            { name: "models/gemini-2.5-flash-lite", supportedGenerationMethods: ["generateContent"] }
          ]
        })
      };
    }

    if (url.includes(":streamGenerateContent")) {
      const ssePayload = [
        'data: {"candidates":[{"content":{"parts":[{"text":"Hello from EV!"}]}}]}\n\n',
        "data: [DONE]\n\n"
      ].join("");

      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode(ssePayload));
          controller.close();
        }
      });

      return { ok: true, status: 200, body: stream };
    }

    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: "OK" }] } }]
      })
    };
  };

  // 1. Server with NO key configured -> returns 503 on /api/generate
  const unconfiguredServer = createAppServer({ apiKey: "", fetchImpl: mockFetch });
  await new Promise((r) => unconfiguredServer.listen(0, "127.0.0.1", r));
  const portUnconf = unconfiguredServer.address().port;

  try {
    const health = await makeRequest(portUnconf, "GET", "/api/health");
    assert.strictEqual(health.status, 200);
    assert.deepStrictEqual(JSON.parse(health.body), { ok: true, configured: false });

    const blockedEnv = await makeRequest(portUnconf, "GET", "/.env");
    assert.strictEqual(blockedEnv.status, 404, ".env must not be served statically");

    const blockedServer = await makeRequest(portUnconf, "GET", "/server.js");
    assert.strictEqual(blockedServer.status, 404, "server.js must not be served statically");

    const missingKeyResp = await makeRequest(
      portUnconf,
      "POST",
      "/api/generate",
      { model: "gemini-2.5-flash", contents: [{ role: "user", parts: [{ text: "Hi" }] }] },
      { "X-Forwarded-For": "10.0.0.1" }
    );
    assert.strictEqual(missingKeyResp.status, 503);
  } finally {
    await new Promise((r) => unconfiguredServer.close(r));
  }

  // 2. Server WITH server-side key & mocked upstream
  const server = createAppServer({ apiKey: SECRET, fetchImpl: mockFetch });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;

  try {
    const health = await makeRequest(port, "GET", "/api/health");
    assert.deepStrictEqual(JSON.parse(health.body), { ok: true, configured: true });
    assert(!health.body.includes(SECRET));

    const indexResp = await makeRequest(port, "GET", "/");
    assert.strictEqual(indexResp.status, 200);
    assert(indexResp.body.includes("APS Techno Services"));
    assert(indexResp.body.includes("chatbot/widget.js"));
    assert(!indexResp.body.includes(SECRET));

    const chatbotResp = await makeRequest(port, "GET", "/chatbot/");
    assert.strictEqual(chatbotResp.status, 200);
    assert(chatbotResp.body.includes("APS Buddy · APS AI Assistant"));
    assert(!chatbotResp.body.includes(SECRET));

    const methodCheck = await makeRequest(port, "GET", "/api/generate");
    assert.strictEqual(methodCheck.status, 405);

    // Streaming call
    const streamResp = await makeRequest(
      port,
      "POST",
      "/api/generate",
      {
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts: [{ text: "Say hello" }] }],
        stream: true
      },
      { "X-Forwarded-For": "10.0.0.3" }
    );
    assert.strictEqual(streamResp.status, 200);
    assert(streamResp.headers["content-type"].includes("text/event-stream"));
    assert(streamResp.body.includes("Hello from EV!"));
    assert(streamResp.body.includes("data: [DONE]"));
    assert.strictEqual(capturedHeaders["x-goog-api-key"], SECRET, "Upstream call must attach server key in header");
    assert(!capturedUrl.includes(SECRET), "Server key must not be placed in upstream query string");
    assert(!streamResp.body.includes(SECRET), "Client response must never contain server secret");
    assert(capturedPayload.systemInstruction.parts[0].text.includes("APS TECHNO SERVICES"), "APS knowledge injected upstream");

    // Non-streaming call
    const syncResp = await makeRequest(
      port,
      "POST",
      "/api/generate",
      {
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts: [{ text: "Reply OK" }] }],
        stream: false
      },
      { "X-Forwarded-For": "10.0.0.4" }
    );
    assert.strictEqual(syncResp.status, 200);
    assert.deepStrictEqual(JSON.parse(syncResp.body), {
      ok: true,
      model: "gemini-2.5-flash",
      text: "OK"
    });

    // Models listing
    const modelsResp = await makeRequest(port, "GET", "/api/models", null, { "X-Forwarded-For": "10.0.0.4" });
    assert.strictEqual(modelsResp.status, 200);
    const parsedModels = JSON.parse(modelsResp.body);
    assert(parsedModels.models.includes("gemini-2.5-flash"));

    // Rate limiting check (> 20 requests/min from same IP)
    let hit429 = false;
    for (let i = 0; i < 22; i++) {
      const r = await makeRequest(
        port,
        "POST",
        "/api/generate",
        { model: "gemini-2.5-flash", contents: [{ role: "user", parts: [{ text: "ping" }] }], stream: false },
        { "X-Forwarded-For": "10.0.0.99" }
      );
      if (r.status === 429) {
        hit429 = true;
        assert(r.headers["retry-after"], "429 response must include Retry-After header");
        break;
      }
    }
    assert(hit429, "Rate limiter must enforce per-IP limit with HTTP 429");
  } finally {
    await new Promise((r) => server.close(r));
  }
  // 3. Server failover tests: HTTP 503 & mid-stream SSE 503 recovery
  const failoverFetch = async (url) => {
    if (url.includes("gemini-3.5-flash-lite:streamGenerateContent")) {
      const badSse = [
        'data: {"candidates":[{"content":{"parts":[{"text":"Partial "}]}}]}\n\n',
        'data: {"error":{"code":503,"message":"high demand"}}\n\n'
      ].join("");
      const encoder = new TextEncoder();
      return {
        ok: true,
        status: 200,
        body: new ReadableStream({
          start(c) {
            c.enqueue(encoder.encode(badSse));
            c.close();
          }
        })
      };
    }
    if (url.includes("gemini-3.5-flash-lite:generateContent")) {
      return { ok: false, status: 503, json: async () => ({ error: { code: 503 } }) };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: "Recovered EV response" }] } }]
      })
    };
  };

  const failoverServer = createAppServer({ apiKey: SECRET, fetchImpl: failoverFetch });
  await new Promise((r) => failoverServer.listen(0, "127.0.0.1", r));
  const failPort = failoverServer.address().port;
  try {
    const recStream = await makeRequest(
      failPort,
      "POST",
      "/api/generate",
      { model: "gemini-3.5-flash-lite", contents: [{ role: "user", parts: [{ text: "Services?" }] }], stream: true },
      { "X-Forwarded-For": "10.0.0.55" }
    );
    assert.strictEqual(recStream.status, 200);
    assert(recStream.body.includes('"reset":true'), "Mid-stream failover must emit reset control frame");
    assert(recStream.body.includes("Recovered EV response"), "Mid-stream failover must deliver backup model text");
    assert(!recStream.body.includes('"error":'), "Recovered stream must not emit client error");

    const recSync = await makeRequest(
      failPort,
      "POST",
      "/api/generate",
      { model: "gemini-3.5-flash-lite", contents: [{ role: "user", parts: [{ text: "Products?" }] }], stream: false },
      { "X-Forwarded-For": "10.0.0.56" }
    );
    assert.strictEqual(recSync.status, 200);
    assert.strictEqual(JSON.parse(recSync.body).text, "Recovered EV response");
  } finally {
    await new Promise((r) => failoverServer.close(r));
  }
}

async function main() {
  await runStaticAndFrontendChecks();
  await runServerIntegrationChecks();
  console.log("ALL_APS_EV_CHATBOT_TESTS_PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
