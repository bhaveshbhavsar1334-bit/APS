(() => {
  "use strict";

  /* ==============================
   * Storage Keys & Defaults
   * ============================== */
  const STORAGE_CONVOS = "gemini_assistant_conversations_v1";
  const STORAGE_ACTIVE_ID = "gemini_assistant_active_id_v1";
  const STORAGE_SAVED = "gemini_assistant_saved_v1";
  const STORAGE_PREFS = "gemini_assistant_prefs_v2";

  const DEFAULT_PREFS = {
    model: "gemini-3.1-flash-lite",
    customModel: "",
    language: "auto",
    voiceName: "auto",
    voiceEnabled: true,
    voiceOnlyAuto: true,
    speechRate: 1.0,
    speedMode: "fast",
    activeBotId: "ev"
  };

  const BOTS = [
    {
      id: "ev",
      name: "APS Buddy",
      role: "APS AI Assistant",
      voiceLabel: "Warm Male",
      avatar: "assets/assistant-avatar.png",
      gender: "male",
      pitch: 0.94,
      rate: 1.0,
      voiceOffset: 0,
      preferredLang: "en-US",
      greeting: "Hello! I am APS Buddy, your APS Techno Services AI assistant. Ask me about our substation engineering, earthing audits, Portcharge DC chargers, SMC trench covers, or contact details.",
      systemPersona: "You are APS Buddy, the official, warm, knowledgeable AI assistant for APS Techno Services."
    }
  ];

  const EMOJIS = [
    "😊", "👍", "🙏", "🎉", "🚀", "💡",
    "🔥", "✅", "⚡", "📌", "📝", "💻",
    "📊", "🧠", "🌍", "🎯", "❓", "✨"
  ];

  /* ==============================
   * State
   * ============================== */
  let conversations = [];
  let activeId = null;
  let savedMessages = [];
  let prefs = { ...DEFAULT_PREFS };

  let pendingAttachment = null;
  let editingMessageId = null;
  let isGenerating = false;
  let abortController = null;
  let lastInputWasVoice = false;

  let recognition = null;
  let isListening = false;
  let isSpeaking = false;
  let speechQueue = [];
  let availableVoices = [];
  let activeUtterance = null;
  let speechKeepAliveTimer = null;

  let renderScheduled = false;
  let toastTimer = null;

  /* ==============================
   * DOM References
   * ============================== */
  const el = {
    headerAvatarWrap: document.getElementById("headerAvatarWrap"),
    headerAvatarImg: document.getElementById("headerAvatarImg"),
    headerAssistantName: document.getElementById("headerAssistantName"),
    onlineStatusDot: document.getElementById("onlineStatusDot"),
    headerModelPill: document.getElementById("headerModelPill"),
    statusText: document.getElementById("statusText"),
    headerVoiceWave: document.getElementById("headerVoiceWave"),

    voiceToggleBtn: document.getElementById("voiceToggleBtn"),
    voiceOnIcon: document.getElementById("voiceOnIcon"),
    voiceOffIcon: document.getElementById("voiceOffIcon"),
    historyBtn: document.getElementById("historyBtn"),
    savedBtn: document.getElementById("savedBtn"),
    savedBadge: document.getElementById("savedBadge"),
    moreBtn: document.getElementById("moreBtn"),
    moreMenu: document.getElementById("moreMenu"),
    menuNewChat: document.getElementById("menuNewChat"),
    menuClearChat: document.getElementById("menuClearChat"),
    menuDownloadTxt: document.getElementById("menuDownloadTxt"),
    menuSettings: document.getElementById("menuSettings"),

    apiNoticeBanner: document.getElementById("apiNoticeBanner"),
    apiNoticeText: document.getElementById("apiNoticeText"),

    chatArea: document.getElementById("chatArea"),
    chatMessages: document.getElementById("chatMessages"),
    scrollBottomBtn: document.getElementById("scrollBottomBtn"),

    liveBar: document.getElementById("liveBar"),
    liveBarText: document.getElementById("liveBarText"),
    stopSpeakingBtn: document.getElementById("stopSpeakingBtn"),
    stopGeneratingBtn: document.getElementById("stopGeneratingBtn"),

    suggestedChips: document.getElementById("suggestedChips"),
    morePromptsBtn: document.getElementById("morePromptsBtn"),
    morePromptsPopover: document.getElementById("morePromptsPopover"),

    attachmentPreview: document.getElementById("attachmentPreview"),
    attachmentThumb: document.getElementById("attachmentThumb"),
    attachmentName: document.getElementById("attachmentName"),
    attachmentSize: document.getElementById("attachmentSize"),
    removeAttachmentBtn: document.getElementById("removeAttachmentBtn"),

    editBanner: document.getElementById("editBanner"),
    cancelEditBtn: document.getElementById("cancelEditBtn"),

    composerForm: document.getElementById("composerForm"),
    fileInput: document.getElementById("fileInput"),
    attachBtn: document.getElementById("attachBtn"),
    emojiBtn: document.getElementById("emojiBtn"),
    emojiPicker: document.getElementById("emojiPicker"),
    messageInput: document.getElementById("messageInput"),
    micBtn: document.getElementById("micBtn"),
    sendBtn: document.getElementById("sendBtn"),

    overlayBackdrop: document.getElementById("overlayBackdrop"),
    historyDrawer: document.getElementById("historyDrawer"),
    drawerNewChatBtn: document.getElementById("drawerNewChatBtn"),
    historySearchInput: document.getElementById("historySearchInput"),
    historyList: document.getElementById("historyList"),

    savedDrawer: document.getElementById("savedDrawer"),
    savedSearchInput: document.getElementById("savedSearchInput"),
    savedList: document.getElementById("savedList"),

    settingsModal: document.getElementById("settingsModal"),
    testApiBtn: document.getElementById("testApiBtn"),
    apiTestStatus: document.getElementById("apiTestStatus"),

    modelSelect: document.getElementById("modelSelect"),
    customModelInput: document.getElementById("customModelInput"),
    refreshModelsBtn: document.getElementById("refreshModelsBtn"),
    speedSelect: document.getElementById("speedSelect"),
    languageSelect: document.getElementById("languageSelect"),
    voiceSelect: document.getElementById("voiceSelect"),
    voiceEnabledToggle: document.getElementById("voiceEnabledToggle"),
    voiceOnlyAutoToggle: document.getElementById("voiceOnlyAutoToggle"),
    speechRateRange: document.getElementById("speechRateRange"),
    speechRateValue: document.getElementById("speechRateValue"),
    clearHistoryAllBtn: document.getElementById("clearHistoryAllBtn"),
    clearSavedAllBtn: document.getElementById("clearSavedAllBtn"),

    toast: document.getElementById("toast")
  };

  /* ==============================
   * Utilities
   * ============================== */
  function uid(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function formatTime(ts) {
    try {
      return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "";
    }
  }

  function formatDate(ts) {
    try {
      return new Date(ts).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
    } catch {
      return "";
    }
  }

  function formatBytes(bytes) {
    if (!bytes && bytes !== 0) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message) {
    el.toast.textContent = message;
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.hidden = true;
    }, 2600);
  }

  function clearLegacyApiKeyStorage() {
    try {
      sessionStorage.removeItem("gemini_assistant_api_key");
      sessionStorage.removeItem("gemini_assistant_endpoint_mode");
    } catch {
      // ignore
    }
    try {
      localStorage.removeItem("gemini_assistant_api_key_v1");
      localStorage.removeItem("gemini_assistant_endpoint_mode_v1");
      const rawPrefs = localStorage.getItem(STORAGE_PREFS);
      if (rawPrefs) {
        const parsed = JSON.parse(rawPrefs);
        if (parsed && typeof parsed === "object" && "rememberApiKey" in parsed) {
          delete parsed.rememberApiKey;
          localStorage.setItem(STORAGE_PREFS, JSON.stringify(parsed));
        }
      }
    } catch {
      // ignore
    }
  }

  function getActiveModel() {
    if (prefs.model === "custom") {
      return (prefs.customModel || "gemini-3.1-flash-lite").trim();
    }
    return prefs.model || "gemini-3.1-flash-lite";
  }

  /* ==============================
   * Persistence (localStorage)
   * ============================== */
  function loadState() {
    try {
      const savedPrefs = JSON.parse(localStorage.getItem(STORAGE_PREFS) || "null");
      if (savedPrefs && typeof savedPrefs === "object") {
        delete savedPrefs.rememberApiKey;
        if (
          savedPrefs.model === "gemini-2.5-flash" ||
          savedPrefs.model === "gemini-2.5-flash-lite" ||
          savedPrefs.model === "gemini-3.5-flash-lite" ||
          savedPrefs.model === "gemini-flash-latest"
        ) {
          savedPrefs.model = "gemini-3.1-flash-lite";
        }
        savedPrefs.activeBotId = "ev";
        prefs = { ...DEFAULT_PREFS, ...savedPrefs };
      }
    } catch {
      prefs = { ...DEFAULT_PREFS };
    }

    try {
      const storedConvos = JSON.parse(localStorage.getItem(STORAGE_CONVOS) || "[]");
      conversations = Array.isArray(storedConvos) ? storedConvos : [];
    } catch {
      conversations = [];
    }

    try {
      const storedSaved = JSON.parse(localStorage.getItem(STORAGE_SAVED) || "[]");
      savedMessages = Array.isArray(storedSaved) ? storedSaved : [];
    } catch {
      savedMessages = [];
    }

    try {
      activeId = localStorage.getItem(STORAGE_ACTIVE_ID);
    } catch {
      activeId = null;
    }

    if (!conversations.length) {
      createNewConversation(false);
    } else if (!conversations.some((c) => c.id === activeId)) {
      activeId = conversations[0].id;
      saveActiveId();
    }

    if (window.self !== window.top && activeId) {
      const current = getActiveConversation();
      if (current && current.messages && current.messages.length > 0) {
        createNewConversation(false);
      }
    }
  }

  function saveConversations() {
    try {
      localStorage.setItem(STORAGE_CONVOS, JSON.stringify(conversations));
    } catch {
      showToast("Could not save chat history (storage quota full).");
    }
  }

  function saveActiveId() {
    try {
      if (activeId) localStorage.setItem(STORAGE_ACTIVE_ID, activeId);
    } catch {
      // ignore
    }
  }

  function saveSavedMessages() {
    try {
      localStorage.setItem(STORAGE_SAVED, JSON.stringify(savedMessages));
    } catch {
      showToast("Could not save bookmarks.");
    }
    updateSavedBadge();
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_PREFS, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }

  function getActiveConversation() {
    return conversations.find((c) => c.id === activeId) || null;
  }

  /* ==============================
   * Language Detection
   * ============================== */
  function detectLanguage(text, fallback = "en-US") {
    const sample = String(text || "").trim();
    if (!sample) return fallback;

    if (/[\u0A80-\u0AFF]/.test(sample)) return "gu-IN";

    if (/[\u0900-\u097F]/.test(sample)) {
      const marathiHints = [
        "आहे", "आहेत", "नाही", "तुम्ही", "मला", "माझं", "माझे",
        "काय", "कसे", "कसं", "करतो", "करते", "होतं", "येथे",
        "मध्ये", "साठी", "आणि", "पण", "बरं", "नमस्कार"
      ];
      const hindiHints = [
        "है", "हैं", "नहीं", "आप", "मैं", "मुझे", "मेरा", "मेरी",
        "क्या", "कैसे", "करता", "करती", "यहाँ", "में", "के लिए",
        "और", "लेकिन", "नमस्ते", "बताइए"
      ];
      let mrScore = 0;
      let hiScore = 0;
      for (const w of marathiHints) if (sample.includes(w)) mrScore++;
      for (const w of hindiHints) if (sample.includes(w)) hiScore++;
      return mrScore > hiScore ? "mr-IN" : "hi-IN";
    }

    if (/[\u0980-\u09FF]/.test(sample)) return "bn-IN";
    if (/[\u0B80-\u0BFF]/.test(sample)) return "ta-IN";
    if (/[\u0C00-\u0C7F]/.test(sample)) return "te-IN";
    if (/[\u0C80-\u0CFF]/.test(sample)) return "kn-IN";
    if (/[\u0D00-\u0D7F]/.test(sample)) return "ml-IN";
    if (/[\u0A00-\u0A7F]/.test(sample)) return "pa-IN";
    if (/[\u3040-\u30FF]/.test(sample)) return "ja-JP";
    if (/[\uAC00-\uD7AF]/.test(sample)) return "ko-KR";
    if (/[\u4E00-\u9FFF]/.test(sample)) return "zh-CN";
    if (/[\u0600-\u06FF]/.test(sample)) return "ar-SA";

    const lower = ` ${sample.toLowerCase()} `;
    if (/[¿¡ñ]|\b(hola|gracias|por favor|cómo|qué)\b/i.test(lower)) return "es-ES";
    if (/[çœ]|\b(bonjour|merci|comment|pourquoi|avec)\b/i.test(lower)) return "fr-FR";
    if (/[äöüß]|\b(hallo|danke|bitte|warum|nicht)\b/i.test(lower)) return "de-DE";

    return fallback;
  }

  function languageLabel(code) {
    const map = {
      "en-US": "English",
      "hi-IN": "Hindi",
      "mr-IN": "Marathi",
      "gu-IN": "Gujarati",
      "es-ES": "Spanish",
      "fr-FR": "French",
      "de-DE": "German",
      "ja-JP": "Japanese",
      "bn-IN": "Bengali",
      "ta-IN": "Tamil",
      "te-IN": "Telugu",
      "kn-IN": "Kannada",
      "ml-IN": "Malayalam",
      "pa-IN": "Punjabi",
      "zh-CN": "Chinese",
      "ko-KR": "Korean",
      "ar-SA": "Arabic"
    };
    return map[code] || code;
  }

  /* ==============================
   * XSS-Safe Markdown, Code & Math Renderer
   * ============================== */
  const CODE_KEYWORDS = new Set([
    "const", "let", "var", "function", "return", "if", "else", "for", "while",
    "do", "switch", "case", "break", "continue", "class", "extends", "new",
    "try", "catch", "finally", "throw", "async", "await", "import", "from",
    "export", "default", "def", "elif", "lambda", "with", "as", "pass",
    "yield", "in", "not", "and", "or", "is", "true", "false", "null",
    "None", "True", "False", "SELECT", "FROM", "WHERE", "INSERT", "UPDATE",
    "DELETE", "JOIN", "GROUP", "ORDER", "BY", "LIMIT", "public", "private",
    "static", "void", "int", "float", "string", "boolean", "struct", "interface"
  ]);

  function highlightCode(escapedCode) {
    // Single-pass tokenizer on already HTML-escaped text to prevent nested tag corruption
    const tokenRe =
      /(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/)|(&quot;(?:\\.|[^&\n]|&(?!quot;))*?&quot;|&#39;(?:\\.|[^&\n]|&(?!#39;))*?&#39;|`[^`\n]*`)|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_][A-Za-z0-9_]*\b)(?=\s*\()|(\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

    return escapedCode.replace(tokenRe, (match, comment, str, num, fn, ident) => {
      if (comment) return `<span class="tok-com">${comment}</span>`;
      if (str) return `<span class="tok-str">${str}</span>`;
      if (num) return `<span class="tok-num">${num}</span>`;
      if (fn) return CODE_KEYWORDS.has(fn) ? `<span class="tok-kw">${fn}</span>` : `<span class="tok-fn">${fn}</span>`;
      if (ident && CODE_KEYWORDS.has(ident)) return `<span class="tok-kw">${ident}</span>`;
      return match;
    });
  }

  function formatMathExpr(rawEscaped) {
    let expr = rawEscaped;
    const symbols = {
      "\\\\times": "×",
      "\\\\cdot": "·",
      "\\\\div": "÷",
      "\\\\pm": "±",
      "\\\\le": "≤",
      "\\\\leq": "≤",
      "\\\\ge": "≥",
      "\\\\geq": "≥",
      "\\\\neq": "≠",
      "\\\\approx": "≈",
      "\\\\infty": "∞",
      "\\\\sum": "∑",
      "\\\\prod": "∏",
      "\\\\int": "∫",
      "\\\\rightarrow": "→",
      "\\\\to": "→",
      "\\\\leftarrow": "←",
      "\\\\Rightarrow": "⇒",
      "\\\\alpha": "α",
      "\\\\beta": "β",
      "\\\\gamma": "γ",
      "\\\\delta": "δ",
      "\\\\theta": "θ",
      "\\\\lambda": "λ",
      "\\\\mu": "μ",
      "\\\\pi": "π",
      "\\\\sigma": "σ",
      "\\\\omega": "ω",
      "\\\\Delta": "Δ",
      "\\\\Sigma": "Σ",
      "\\\\Omega": "Ω",
      "\\\\sqrt": "√"
    };

    for (const [pattern, glyph] of Object.entries(symbols)) {
      expr = expr.replace(new RegExp(pattern, "g"), glyph);
    }

    expr = expr.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, (_, num, den) => {
      return `<span class="math-frac"><span>${num}</span><span>${den}</span></span>`;
    });
    expr = expr.replace(/\^\{([^{}]+)\}/g, "<sup>$1</sup>");
    expr = expr.replace(/\^([A-Za-z0-9+\-]+)/g, "<sup>$1</sup>");
    expr = expr.replace(/_\{([^{}]+)\}/g, "<sub>$1</sub>");
    expr = expr.replace(/_([A-Za-z0-9+\-]+)/g, "<sub>$1</sub>");
    return expr;
  }

  function formatInlineMarkdown(escapedText) {
    let text = escapedText;

    // Protect inline code
    const inlineCodes = [];
    text = text.replace(/`([^`\n]+)`/g, (_, code) => {
      const idx = inlineCodes.push(`<code class="inline-code">${code}</code>`) - 1;
      return `\u0000ICODE${idx}\u0000`;
    });

    // Protect inline math $...$
    const inlineMaths = [];
    text = text.replace(/\$([^\$\n]+?)\$/g, (_, math) => {
      const idx = inlineMaths.push(`<span class="math-inline">${formatMathExpr(math)}</span>`) - 1;
      return `\u0000IMATH${idx}\u0000`;
    });

    // Markdown links [label](https://...)
    text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => {
      return `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    });

    // Bare URLs (only when not already inside href="...")
    text = text.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, (_, prefix, url) => {
      return `${prefix}<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`;
    });

    // Bold & italic
    text = text.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
    text = text.replace(/__([^_\n]+)__/g, "<strong>$1</strong>");
    text = text.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
    text = text.replace(/~~([^~\n]+)~~/g, "<del>$1</del>");

    text = text.replace(/\u0000IMATH(\d+)\u0000/g, (_, i) => inlineMaths[Number(i)]);
    text = text.replace(/\u0000ICODE(\d+)\u0000/g, (_, i) => inlineCodes[Number(i)]);

    return text;
  }

  function renderMarkdown(rawText) {
    if (!rawText) return "";

    const blocks = [];
    let normalized = String(rawText).replace(/\r\n?/g, "\n");

    // Handle open trailing code fence while streaming
    const fenceCount = (normalized.match(/```/g) || []).length;
    if (fenceCount % 2 === 1) {
      normalized += "\n```";
    }

    // Extract fenced code blocks
    normalized = normalized.replace(/```([A-Za-z0-9_+#.-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
      const safeLang = escapeHtml((lang || "text").trim());
      const cleanCode = code.replace(/\n$/, "");
      const highlighted = highlightCode(escapeHtml(cleanCode));
      const html = `
        <div class="code-block">
          <div class="code-header">
            <span class="code-lang">${safeLang}</span>
            <button type="button" class="copy-code-btn">Copy Code</button>
          </div>
          <pre><code>${highlighted}</code></pre>
        </div>
      `;
      const idx = blocks.push(html) - 1;
      return `\n\u0000BLOCK${idx}\u0000\n`;
    });

    // Extract display math $$...$$
    normalized = normalized.replace(/\$\$([\s\S]*?)\$\$/g, (_, math) => {
      const formatted = formatMathExpr(escapeHtml(math.trim()));
      const idx = blocks.push(`<div class="math-block">${formatted}</div>`) - 1;
      return `\n\u0000BLOCK${idx}\u0000\n`;
    });

    // Escape remaining text completely to guarantee XSS safety
    const escaped = escapeHtml(normalized);
    const lines = escaped.split("\n");
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      // Placeholder block
      const blockMatch = trimmed.match(/^\u0000BLOCK(\d+)\u0000$/);
      if (blockMatch) {
        out.push(blocks[Number(blockMatch[1])]);
        i++;
        continue;
      }

      // Headings
      const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        out.push(`<h${level}>${formatInlineMarkdown(headingMatch[2])}</h${level}>`);
        i++;
        continue;
      }

      // Horizontal rule
      if (/^([-*_]){3,}$/.test(trimmed)) {
        out.push("<hr />");
        i++;
        continue;
      }

      // GFM Table
      if (
        trimmed.includes("|") &&
        i + 1 < lines.length &&
        /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(lines[i + 1])
      ) {
        const splitRow = (row) =>
          row
            .trim()
            .replace(/^\|/, "")
            .replace(/\|$/, "")
            .split("|")
            .map((cell) => formatInlineMarkdown(cell.trim()));

        const headers = splitRow(trimmed);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim().includes("|") && !/^\u0000BLOCK/.test(lines[i].trim())) {
          rows.push(splitRow(lines[i]));
          i++;
        }

        const thead = `<thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>`;
        const tbody = rows.length
          ? `<tbody>${rows.map((r) => `<tr>${headers.map((_, idx) => `<td>${r[idx] || ""}</td>`).join("")}</tr>`).join("")}</tbody>`
          : "";
        out.push(`<div class="table-scroll"><table>${thead}${tbody}</table></div>`);
        continue;
      }

      // Blockquote
      if (trimmed.startsWith("&gt;")) {
        const quoteLines = [];
        while (i < lines.length && lines[i].trim().startsWith("&gt;")) {
          quoteLines.push(formatInlineMarkdown(lines[i].trim().replace(/^&gt;\s?/, "")));
          i++;
        }
        out.push(`<blockquote>${quoteLines.join("<br />")}</blockquote>`);
        continue;
      }

      // Unordered list
      if (/^[-*+]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
          items.push(`<li>${formatInlineMarkdown(lines[i].trim().replace(/^[-*+]\s+/, ""))}</li>`);
          i++;
        }
        out.push(`<ul>${items.join("")}</ul>`);
        continue;
      }

      // Ordered list
      if (/^\d+\.\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          items.push(`<li>${formatInlineMarkdown(lines[i].trim().replace(/^\d+\.\s+/, ""))}</li>`);
          i++;
        }
        out.push(`<ol>${items.join("")}</ol>`);
        continue;
      }

      // Paragraph
      const paraLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,4}\s+|[-*+]\s+|\d+\.\s+|&gt;|([-*_]){3,}$|\u0000BLOCK\d+\u0000)/.test(lines[i].trim())
      ) {
        if (
          lines[i].trim().includes("|") &&
          i + 1 < lines.length &&
          /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(lines[i + 1])
        ) {
          break;
        }
        paraLines.push(formatInlineMarkdown(lines[i].trim()));
        i++;
      }
      if (paraLines.length) {
        out.push(`<p>${paraLines.join("<br />")}</p>`);
      }
    }

    return out.join("");
  }

  /* ==============================
   * Speech Synthesis (TTS)
   * ============================== */
  function loadVoices() {
    if (!("speechSynthesis" in window)) return;
    availableVoices = window.speechSynthesis.getVoices() || [];
    populateVoiceSelect();
  }

  function populateVoiceSelect() {
    const current = prefs.voiceName || "auto";
    el.voiceSelect.innerHTML = `<option value="auto">Auto-match detected language</option>`;
    for (const v of availableVoices) {
      const opt = document.createElement("option");
      opt.value = v.name;
      opt.textContent = `${v.name} (${v.lang})`;
      el.voiceSelect.appendChild(opt);
    }
    el.voiceSelect.value = [...el.voiceSelect.options].some((o) => o.value === current) ? current : "auto";
  }

  function getBotById(id) {
    return BOTS.find((b) => b.id === id) || BOTS[0];
  }

  function getActiveBot() {
    return getBotById(prefs.activeBotId || "ev");
  }

  function pickBestVoice(langCode, bot = getActiveBot()) {
    if (!availableVoices.length) return null;

    if (prefs.voiceName && prefs.voiceName !== "auto") {
      const chosen = availableVoices.find((v) => v.name === prefs.voiceName);
      if (chosen) return chosen;
    }

    const norm = (langCode || bot?.preferredLang || "en-US").toLowerCase();
    const prefix = norm.split("-")[0];

    let candidates = availableVoices.filter((v) => v.lang.toLowerCase() === norm);
    if (!candidates.length) {
      candidates = availableVoices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
    }
    if (!candidates.length && (prefix === "mr" || prefix === "gu")) {
      candidates = availableVoices.filter((v) => v.lang.toLowerCase().startsWith("hi"));
    }
    if (!candidates.length) {
      candidates = availableVoices;
    }

    const femaleRe = /zira|jenny|aria|samantha|victoria|karen|moira|tessa|fiona|swara|neerja|heera|kalpana|susan|hazel|female|woman/i;
    const maleRe = /david|mark|guy|daniel|alex|fred|rishi|prabhat|madhur|ravi|hemant|george|james|ryan|male|man/i;
    const targetRe = bot?.gender === "female" ? femaleRe : maleRe;

    const genderMatched = candidates.filter((v) => targetRe.test(v.name));
    const pool = genderMatched.length ? genderMatched : candidates;
    const offset = Number(bot?.voiceOffset || 0) % pool.length;
    return pool[offset] || pool[0] || null;
  }

  function stripMarkdownForSpeech(text) {
    return String(text || "")
      .replace(/```[\s\S]*?```/g, " Code snippet provided on screen. ")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\$\$[\s\S]*?\$\$/g, " Mathematical expression shown on screen. ")
      .replace(/\$([^$]+)\$/g, "$1")
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, "$1")
      .replace(/https?:\/\/\S+/g, "")
      .replace(/[#>*_~|]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function splitIntoSpeechChunks(text, maxLen = 220) {
    const sentences = text.match(/[^.!?।\n]+[.!?।]?/g) || [text];
    const chunks = [];
    let current = "";
    for (const s of sentences) {
      const trimmed = s.trim();
      if (!trimmed) continue;
      if ((current + " " + trimmed).trim().length > maxLen && current) {
        chunks.push(current.trim());
        current = trimmed;
      } else {
        current = (current + " " + trimmed).trim();
      }
    }
    if (current) chunks.push(current.trim());
    return chunks;
  }

  function stopSpeaking() {
    speechQueue = [];
    isSpeaking = false;
    activeUtterance = null;
    clearInterval(speechKeepAliveTimer);
    speechKeepAliveTimer = null;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    updateStatusIndicators();
  }

  function primeSpeechSynthesis() {
    if (!("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.resume();
    } catch {
      // ignore
    }
  }

  function speakText(rawText, preferredLang = null, botOverride = null) {
    if (!("speechSynthesis" in window)) {
      showToast("Text-to-speech is not supported in this browser.");
      return;
    }

    if (!availableVoices.length) {
      loadVoices();
    }

    const clean = stripMarkdownForSpeech(rawText);
    if (!clean) return;

    const bot = botOverride || getActiveBot();

    stopSpeaking();
    primeSpeechSynthesis();

    const detectedLang = preferredLang || (
      prefs.language !== "auto" ? prefs.language : detectLanguage(clean, bot.preferredLang || "en-US")
    );
    const voice = pickBestVoice(detectedLang, bot);
    const chunks = splitIntoSpeechChunks(clean);
    if (!chunks.length) return;

    speechQueue = chunks;
    isSpeaking = true;
    updateStatusIndicators();

    // Keep Chrome speechSynthesis awake during long multi-sentence playback
    speechKeepAliveTimer = setInterval(() => {
      if (isSpeaking && window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    }, 3000);

    const speakNext = () => {
      if (!speechQueue.length || !isSpeaking) {
        stopSpeaking();
        return;
      }

      const chunk = speechQueue.shift();
      const utterance = new SpeechSynthesisUtterance(chunk);
      activeUtterance = utterance;
      utterance.lang = voice ? voice.lang : detectedLang;
      if (voice) utterance.voice = voice;
      const baseRate = Number(prefs.speechRate) || 1.0;
      const botRate = Number(bot?.rate) || 1.0;
      utterance.rate = Math.min(1.8, Math.max(0.6, baseRate * botRate));
      utterance.pitch = Number(bot?.pitch) || 1.0;

      utterance.onend = () => {
        activeUtterance = null;
        speakNext();
      };
      utterance.onerror = () => {
        stopSpeaking();
      };

      try {
        window.speechSynthesis.resume();
        window.speechSynthesis.speak(utterance);
      } catch {
        stopSpeaking();
      }
    };

    speakNext();
  }

  /* ==============================
   * Speech Recognition (Voice Input)
   * ============================== */
  function toggleListening() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast("Voice recognition is not supported in this browser. Try Chrome or Edge.");
      return;
    }

    if (isListening && recognition) {
      recognition.stop();
      return;
    }

    stopSpeaking();
    primeSpeechSynthesis();

    recognition = new SpeechRec();
    recognition.lang = prefs.language === "auto" ? (navigator.language || "en-US") : prefs.language;
    recognition.interimResults = true;
    recognition.continuous = false;

    const baseText = el.messageInput.value.trim();
    let finalTranscript = "";

    recognition.onstart = () => {
      isListening = true;
      el.micBtn.classList.add("listening");
      el.micBtn.setAttribute("aria-pressed", "true");
      updateStatusIndicators();
    };

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript + " ";
        } else {
          interim += transcript;
        }
      }
      const combined = [baseText, finalTranscript.trim(), interim.trim()].filter(Boolean).join(" ");
      el.messageInput.value = combined;
      autoResizeTextarea();
    };

    recognition.onerror = (event) => {
      isListening = false;
      el.micBtn.classList.remove("listening");
      el.micBtn.setAttribute("aria-pressed", "false");
      updateStatusIndicators();
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        const fileHint = window.location.protocol === "file:"
          ? " Chrome/Edge may block mic access on file:// URLs — serve via localhost or allow microphone permission."
          : " Please allow microphone permission in your browser.";
        showToast(`Microphone blocked (${event.error}).${fileHint}`);
      } else if (event.error !== "aborted" && event.error !== "no-speech") {
        showToast(`Microphone error: ${event.error}`);
      }
    };

    recognition.onend = () => {
      isListening = false;
      el.micBtn.classList.remove("listening");
      el.micBtn.setAttribute("aria-pressed", "false");
      updateStatusIndicators();

      const spoken = finalTranscript.trim();
      if (spoken && !isGenerating) {
        lastInputWasVoice = true;
        handleSendMessage();
      }
    };

    try {
      recognition.start();
    } catch {
      isListening = false;
      updateStatusIndicators();
    }
  }

  /* ==============================
   * Conversations & Bookmarks
   * ============================== */
  function createNewConversation(render = true) {
    const convo = {
      id: uid("chat"),
      title: "New Conversation",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: []
    };
    conversations.unshift(convo);
    activeId = convo.id;
    saveConversations();
    saveActiveId();
    cancelEditMode();
    if (render) {
      renderChat();
      renderHistoryList();
    }
    return convo;
  }

  function switchConversation(id) {
    if (isGenerating) {
      showToast("Stop current response before switching chats.");
      return;
    }
    if (!conversations.some((c) => c.id === id)) return;
    activeId = id;
    saveActiveId();
    cancelEditMode();
    renderChat();
    renderHistoryList();
  }

  function deleteConversation(id) {
    if (isGenerating && activeId === id) {
      stopGeneration();
    }
    conversations = conversations.filter((c) => c.id !== id);
    if (!conversations.length) {
      createNewConversation(false);
    } else if (activeId === id) {
      activeId = conversations[0].id;
      saveActiveId();
    }
    saveConversations();
    renderChat();
    renderHistoryList();
  }

  function renameConversation(id) {
    const convo = conversations.find((c) => c.id === id);
    if (!convo) return;
    const nextTitle = window.prompt("Rename conversation:", convo.title);
    if (nextTitle && nextTitle.trim()) {
      convo.title = nextTitle.trim().slice(0, 80);
      convo.updatedAt = Date.now();
      saveConversations();
      renderHistoryList();
    }
  }

  function clearActiveConversation() {
    const convo = getActiveConversation();
    if (!convo || !convo.messages.length) return;
    if (!window.confirm("Clear all messages in this conversation?")) return;
    if (isGenerating) stopGeneration();
    convo.messages = [];
    convo.title = "New Conversation";
    convo.updatedAt = Date.now();
    saveConversations();
    renderChat();
    renderHistoryList();
  }

  function isMessageSaved(msgId) {
    return savedMessages.some((s) => s.messageId === msgId);
  }

  function toggleSaveMessage(msg) {
    const convo = getActiveConversation();
    if (!convo || !msg) return;
    const existingIdx = savedMessages.findIndex((s) => s.messageId === msg.id);
    if (existingIdx >= 0) {
      savedMessages.splice(existingIdx, 1);
      showToast("Removed from Saved Messages.");
    } else {
      savedMessages.unshift({
        id: uid("saved"),
        messageId: msg.id,
        conversationId: convo.id,
        conversationTitle: convo.title,
        text: msg.text,
        timestamp: msg.timestamp,
        savedAt: Date.now()
      });
      showToast("Bookmarked to Saved Messages.");
    }
    saveSavedMessages();
    renderChat();
    renderSavedList();
  }

  function downloadConversationTxt() {
    const convo = getActiveConversation();
    if (!convo || !convo.messages.length) {
      showToast("Nothing to export in this conversation.");
      return;
    }
    const lines = [
      `Conversation: ${convo.title}`,
      `Exported: ${new Date().toLocaleString()}`,
      "=".repeat(50),
      ""
    ];
    for (const m of convo.messages) {
      const role = m.role === "user" ? "You" : "APS Buddy · APS AI Assistant";
      lines.push(`[${formatTime(m.timestamp)}] ${role}:`);
      if (m.attachmentName) lines.push(`(Attachment: ${m.attachmentName})`);
      lines.push(m.text || "");
      lines.push("");
    }
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safeName = (convo.title || "chat").replace(/[^a-z0-9-_]+/gi, "_").toLowerCase();
    a.download = `${safeName}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Downloaded conversation as TXT.");
  }

  /* ==============================
   * Gemini API Integration (SSE Streaming)
   * ============================== */
  function buildSystemInstruction(userText) {
    const langChoice = prefs.language || "auto";
    const detected = detectLanguage(userText, "en-US");
    const targetLangInstruction =
      langChoice === "auto"
        ? `Detect the user's language automatically (for example English, Hindi, Marathi, Gujarati, or any other language) and respond strictly in that same language and script (${languageLabel(detected)} if applicable) unless the user explicitly asks you to translate.`
        : `Respond in ${languageLabel(langChoice)} (${langChoice}) unless the user explicitly asks to translate into another language.`;

    const speedInstruction =
      prefs.speedMode === "fast"
        ? "Be concise, fast, and direct while staying accurate and well-formatted."
        : prefs.speedMode === "detailed"
          ? "Provide thorough, well-structured explanations with helpful examples where useful."
          : "Be clear, balanced, accurate, and well-structured using headings, lists, tables, or code blocks when helpful.";

    const activeBot = getActiveBot();
    return [
      activeBot.systemPersona,
      "You represent APS Techno Services (powered by Google Gemini) and have full access to the official APS Techno Services company profile, services, diagnostic studies, technical standards, product specifications, track record, and contact details provided in your knowledge base.",
      "Always answer questions about APS Techno Services accurately using verified facts from the APS Techno Services knowledge base, and help visitors with general engineering, product comparisons, multilingual queries, or file/image analysis.",
      targetLangInstruction,
      speedInstruction
    ].join(" ");
  }

  function buildGeminiContents(messages) {
    // Send recent valid history window (up to 20 messages) with strictly non-empty parts and alternating roles
    const slice = messages.filter((m) => !m.isError && !m.isPending).slice(-20);
    const contents = [];
    for (const m of slice) {
      const parts = [];
      if (m.attachment) {
        if (m.attachment.kind === "inline" && m.attachment.base64) {
          parts.push({
            inlineData: {
              mimeType: m.attachment.mimeType,
              data: m.attachment.base64
            }
          });
        } else if (m.attachment.kind === "text" && m.attachment.textContent) {
          parts.push({
            text: `[Attached file: ${m.attachment.name}]\n\`\`\`\n${m.attachment.textContent}\n\`\`\``
          });
        }
      }
      if (m.text && m.text.trim()) {
        parts.push({ text: m.text });
      }
      if (!parts.length) continue;

      const role = m.role === "user" ? "user" : "model";
      const prev = contents[contents.length - 1];
      if (prev && prev.role === role) {
        prev.parts.push(...parts);
      } else {
        contents.push({ role, parts });
      }
    }
    // Ensure history starts with a user turn
    while (contents.length && contents[0].role !== "user") {
      contents.shift();
    }
    return contents;
  }

  function mapGeminiError(status, bodyText) {
    let apiMsg = "";
    try {
      const parsed = JSON.parse(bodyText);
      apiMsg = parsed?.error?.message || parsed?.error || "";
    } catch {
      apiMsg = bodyText || "";
    }

    if (apiMsg && typeof apiMsg === "string") return apiMsg;
    if (status === 400) return "Bad Request (400): Check model selection or uploaded file format.";
    if (status === 401 || status === 403) return `Authentication Failed (${status}): Server AI key is invalid or unauthorized.`;
    if (status === 404) return `Model Not Found (404): "${getActiveModel()}" is unavailable. Select or sync a valid model in Settings.`;
    if (status === 429) return "Rate Limit Exceeded (429): Too many requests. Please wait briefly and retry.";
    if (status === 503) return "Server AI key is not configured. Set GEMINI_API_KEY on the server.";
    if (status >= 500) return `AI Server Error (${status}): Service temporarily unavailable. Please retry.`;
    return `Request failed with status ${status}.`;
  }

  async function fetchNonStreamingFallback(payload, signal) {
    const res = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, stream: false }),
      signal
    });
    if (!res.ok) {
      const errText = await res.text();
      return { ok: false, status: res.status, error: mapGeminiError(res.status, errText) };
    }
    const json = await res.json();
    return { ok: true, text: json.text || "", model: json.model };
  }

  function getLocalApsFallback(queryText) {
    const q = String(queryText || "").toLowerCase();

    if (/compare|portcharge|charger|15a|pro-50|pro 50|hybrid|20k|battery/i.test(q)) {
      return [
        "### APS Portcharge DC Battery Chargers",
        "",
        "| Model | Output Range | Input | Key Features |",
        "|---|---|---|---|",
        "| **Portcharge 15A** | 0–40V DC, 15A (600W) | 230VAC 1-Phase | IP54, fan-free, ≥90% eff., <1% ripple, 7 protections |",
        "| **Portcharge Pro-50** | 48–300V DC, 0.5–50A | 260–485V 3-Phase | 7-inch touchscreen, 48V/110V/220V programs, IP42, 28 kg trolley, 10 protections |",
        "| **Portcharge Hybrid 20K Pro** | 48–750V DC (48–300V battery / 300–750V EV), 50A (20kW) | 415V 3-Phase | >95% eff., CCS, OCPP 1.6, ISO15118, LAN/WiFi/GSM, IP54, 28 kg |",
        "",
        "- **Also available:** Dual Output Portable Charger (`48V/50A + 220V/40A` from single-phase input with 10 kVA petrol/LPG genset).",
        "- **Deployment:** 40+ EHV units commissioned across MSETCL zones (2019–2023).",
        "- For quotations or specifications: **+91 90 21 535 777** | **info.apstech@gmail.com**"
      ].join("\n");
    }

    if (/smc|trench|cover/i.test(q)) {
      return [
        "### SMC Chequered-Plate Cable Trench Covers",
        "- **Material:** Sheet Moulding Compound (SMC), grey chequered anti-skid surface",
        "- **Dimensions:** Length **200 mm to 1,600 mm**, width **330 mm**, thickness **5 mm / 10 mm**, base support angle **35 × 35 mm**",
        "- **Key Advantages:** Lightweight (single-person handling), self-extinguishing fire retardant, anti-corrosive, zero scrap resale value (anti-theft), **30-year life expectancy**",
        "- **Track Record:** 10+ years continuous supply across MSETCL transmission divisions.",
        "- Contact our engineering desk for BOQ & load ratings: **+91 90 21 535 777** | **info.apstech@gmail.com**"
      ].join("\n");
    }

    if (/insu\s*coat|coating|rtv|ict|99kv|insulator/i.test(q)) {
      return [
        "### INSU COAT & ICT High-Voltage Insulation Coating",
        "- **Electric Strength:** Tested up to **99kV**, compliant with **IS 2584:1963**",
        "- **Thermal Stability:** Up to **250°C** (RTV silicone system stable from −50°C to +250°C)",
        "- **Resilience:** Fire retardant, UV-resistant, transformer oil, acid/alkali, saline/coastal & puncture resistant",
        "- **Applications & Benefits:** Busbars, transformer bushings, porcelain/glass insulators — prevents pollution flashovers, NDR trippings, corona losses, electricity theft, and accidental wildlife/human contact",
        "- **Standards:** IS 2584:1963, IEC 60815, IEEE 1523, CIGRE WG B2.03",
        "- Request site inspection: **+91 90 21 535 777** | **info.apstech@gmail.com**"
      ].join("\n");
    }

    if (/earthing|audit|grounding|pic|pipe-in-cage|copper|srip/i.test(q)) {
      return [
        "### APS Earthing Audits & Maintenance-Free Earthing Systems",
        "1. **EHV Substation Earthing Health Assessment (92+ Substations for MSETCL & MPPTCL):**",
        "   - Wenner 4-pin soil resistivity profiling, grid/riser micro-ohmmeter checks, Fall-of-Potential / loop impedance, GPR & touch/step potential modeling, CAD layouts & BOM per **IS 3043:2018**, **IEEE 80:2013**, and **CEA Regulations 2010**.",
        "2. **Maintenance-Free Copper Bonded Earthing + SRIP (1,196+ Pits at MSETCL):**",
        "   - 99.9% pure molecularly bonded copper rods (`>600 N/mm²` tensile, `55 kA rms/s`), **UL 467 & IEC 62561-2** certified, eco-friendly SRIP compound, **30-year life**.",
        "3. **Pipe-in-Cage (PiC) Earthing System (GUVNL/GPRD Spec):**",
        "   - 3,000 mm IS 1161 GI pipe (`150-micron` hot-dip galvanized) inside `2,890 × 150 mm` perforated cage (`≥80-micron` IS 4736), factory-filled EEM (`<0.2 Ω-m`), **20kA 1s withstand**, `20kV/mm` enamel top coat, **±10% 5-year resistance guarantee**, **15-year life** (`IS 3043`, `IEC 62561-7`, `IEEE 80`).",
        "",
        "For audit scheduling: **+91 90 21 535 777** | **info.apstech@gmail.com**"
      ].join("\n");
    }

    if (/service|study|studies|diagnostic|lightning|eli|harmonic|daylight|skypipe/i.test(q)) {
      return [
        "### APS Core Engineering Services & Diagnostic Studies",
        "**6 Core Services:**",
        "1. **Earthing Audit & Technical Assessment** (IS 3043:2018, IEEE 80:2013)",
        "2. **ICT Coating Services** (99kV RTV silicone insulation, IEC 60815)",
        "3. **Power Utility Project Support** (132kV–765kV PTW outages, BOQ, JMS)",
        "4. **Electrical Infrastructure Services** (SMC trench covers, copper-bonded pits, Skypipe)",
        "5. **Technical Inspection & Reporting** (Panel-wise ELI, thermography, battery health)",
        "6. **Project Execution & Documentation** (FAT/SAT, QAP/ITP, as-built SLDs)",
        "",
        "**5 Specialized Diagnostic Studies (with Vision Power Analytics):**",
        "- Substation Earthing Health Assessment (92+ done) · Lightning Protection Adequacy (IS/IEC 62305 Rolling Sphere CAD) · Earth Loop Impedance (ELI) Testing · Power Quality & Harmonics (IEEE-519) · Skypipe Daylight Harvesting.",
        "",
        "Discuss your project: **+91 90 21 535 777** | **info.apstech@gmail.com**"
      ].join("\n");
    }

    if (/track|record|client|utility|msetcl|mpptcl|state|founder|paresh|partner|about|history/i.test(q)) {
      return [
        "### APS Techno Services — Heritage, Track Record & Partners",
        "- **Founded:** 1989 (Incorporated 2013) · **Founder & Proprietor:** Mr. Paresh Shah",
        "- **Key Numbers:** **35+ years** in power sector · **300+ substations** (132kV–765kV) · **92+ earthing audits** · **1,196+ maintenance-free earth pits** · **40+ EHV emergency DC chargers** · **10+ years** SMC trench cover supply",
        "- **States Served (5):** Maharashtra, Madhya Pradesh, Chhattisgarh, Rajasthan, and Goa",
        "- **Utilities Supported:** MSETCL, MSEDCL, MAHAGENCO, MPPTCL, CSPTCL",
        "- **Technical Partners:** Vision Power Analytics Pvt. Ltd., Powertrac Industries Ltd., Jyoti Electronics & Services, APS SMC Division"
      ].join("\n");
    }

    if (/workflow|execution|stage|pillar|standard|code|is 3043|ieee|iec|cea/i.test(q)) {
      return [
        "### Six-Stage Execution Workflow & Governing Standards",
        "1. **Enquiry & Requirement Assessment** (SLDs, voltage class, scope)",
        "2. **Technical Evaluation** (Wenner 4-pin resistivity, grid impedance, insulation checks)",
        "3. **Project Planning** (BOQ, methodology, PTW outage schedules)",
        "4. **Site Execution & Coordination** (EHV switchyard safety & PPE compliance)",
        "5. **Inspection & Documentation** (FAT/SAT, resistance logs, simulation plots)",
        "6. **Work Completion & Follow-Up** (As-built handover dossiers & 24/7 SLA)",
        "",
        "**Standards:** IS 3043:2018 · IS/IEC 62305 (Parts 1–4) · IEEE 80:2013 · IEEE 519:2014 · CEA Safety Regulations 2010 · CIGRE & IEC 60815 · UL 467 · IEC 62561-2/7 · IS 2584:1963"
      ].join("\n");
    }

    if (/contact|address|phone|call|email|office|location|hour|emergency|support|hotline|product/i.test(q)) {
      if (/product/i.test(q)) {
        return [
          "### APS Techno Services — Products & Solutions",
          "1. **Portcharge 15A** — 600W SMPS Portable Charger (0–40V DC, 15A, IP54)",
          "2. **Portcharge Pro-50** — EHV Emergency Charger (48–300V DC, 50A, 7\" touchscreen, 28 kg trolley)",
          "3. **Portcharge Hybrid 20K Pro** — 20kW Hybrid Substation + EV Fast Charger (48–750V DC, CCS, OCPP 1.6)",
          "4. **Dual Output Portable Charger** — 48V/50A + 220V/40A with 10 kVA petrol/LPG genset",
          "5. **SMC Trench Covers** — Fire-retardant, anti-theft chequered cable trench covers (30-yr life)",
          "6. **INSU COAT** — High-voltage silicone insulation coating (up to 99kV, 250°C, IS 2584:1963)",
          "7. **Maintenance-Free Earthing** — 99.9% copper-bonded rods + SRIP compound (UL 467, IEC 62561-2)",
          "8. **Pipe-in-Cage (PiC) Earthing** — Factory-filled GUVNL-spec system (20kA 1s, 15-yr life)",
          "",
          "Ask me for full specs on any product, or reach us at **+91 90 21 535 777** | **info.apstech@gmail.com**."
        ].join("\n");
      }
      return [
        "### Contact APS Techno Services",
        "- **Registered Office & Facility:** 22B, Khandesh Mill Colony, Ring Road, Opp. Hanuman Mandir, Jalgaon 425001, Maharashtra, India",
        "- **Engineering Desk & Inquiries:** **+91 90 21 535 777** · **+91 94 22 283 134**",
        "- **24/7 Substation Emergency Hotline:** **+91 90 21 535 777**",
        "- **Email:** info.apstech@gmail.com (1 business day SLA)",
        "- **Operating Hours:** Mon – Sat: 09:00 – 19:00 IST | 24/7 Emergency Support",
        "- **Website:** www.apstechnoservices.com"
      ].join("\n");
    }

    return [
      "I'm **APS Buddy**, your **APS Techno Services** assistant.",
      "",
      "I can help you with:",
      "- **Engineering Services & Studies:** Earthing Audits (92+ substations), ICT/RTV Coating, ELI Testing, IEEE-519 Power Quality, Lightning Protection (IS/IEC 62305), Daylight Harvesting",
      "- **Products & Hardware:** Portcharge 15A / Pro-50 / Hybrid 20K Pro, SMC Trench Covers, INSU COAT (99kV), Copper-Bonded & Pipe-in-Cage Earthing",
      "- **Track Record & Contact:** 35+ years heritage (since 1989), 300+ substations across 5 states, Jalgaon HQ · **+91 90 21 535 777** · **info.apstech@gmail.com**"
    ].join("\n");
  }

  async function streamGeminiResponse(convo, assistantMsg, userPromptText) {
    if (!navigator.onLine) {
      assistantMsg.isError = false;
      assistantMsg.text = getLocalApsFallback(userPromptText);
      return;
    }

    const model = getActiveModel();
    const historyBeforeAssistant = convo.messages.slice(
      0,
      convo.messages.findIndex((m) => m.id === assistantMsg.id)
    );

    const generationConfig =
      prefs.speedMode === "fast"
        ? { temperature: 0.65, maxOutputTokens: 2048 }
        : prefs.speedMode === "detailed"
          ? { temperature: 0.75, maxOutputTokens: 8192 }
          : { temperature: 0.7, maxOutputTokens: 4096 };

    if (model.includes("2.5")) {
      if (prefs.speedMode === "fast") {
        generationConfig.thinkingConfig = { thinkingBudget: 0 };
      } else if (prefs.speedMode === "balanced") {
        generationConfig.thinkingConfig = { thinkingBudget: 512 };
      }
    }

    const payload = {
      model,
      systemInstruction: {
        parts: [{ text: buildSystemInstruction(userPromptText) }]
      },
      contents: buildGeminiContents(historyBeforeAssistant),
      generationConfig,
      stream: true
    };

    abortController = new AbortController();
    let timedOut = false;
    let userAborted = false;
    const connectTimer = setTimeout(() => {
      timedOut = true;
      if (abortController) abortController.abort();
    }, 45000);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload),
        signal: abortController.signal
      });
      clearTimeout(connectTimer);

      const resolvedModel = response.headers.get("X-Resolved-Model");
      if (resolvedModel && resolvedModel !== model) {
        prefs.model = resolvedModel;
        savePrefs();
        updateStatusIndicators();
      }

      if (!response.ok) {
        const retryPayload = { ...payload, model: "gemini-3.1-flash-lite" };
        const fallback = await fetchNonStreamingFallback(retryPayload, abortController.signal);
        if (fallback.ok && fallback.text.trim()) {
          assistantMsg.text = fallback.text;
          return;
        }
        assistantMsg.isError = false;
        assistantMsg.text = getLocalApsFallback(userPromptText);
        return;
      }

      const contentType = response.headers.get("Content-Type") || "";
      if (contentType.includes("application/json")) {
        const json = await response.json();
        assistantMsg.text = json.text || "";
      } else if (!response.body) {
        const fallback = await fetchNonStreamingFallback(payload, abortController.signal);
        if (fallback.ok && fallback.text.trim()) {
          assistantMsg.text = fallback.text;
        } else {
          assistantMsg.isError = false;
          assistantMsg.text = getLocalApsFallback(userPromptText);
          return;
        }
      } else {
        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buffer = "";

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
              if (parsed.reset) {
                assistantMsg.text = "";
                continue;
              }
              if (parsed.error) {
                const retryPayload = { ...payload, model: "gemini-3.1-flash-lite" };
                const fallback = await fetchNonStreamingFallback(retryPayload, abortController.signal);
                if (fallback.ok && fallback.text.trim()) {
                  assistantMsg.text = fallback.text;
                  return;
                }
                assistantMsg.isError = false;
                assistantMsg.text = getLocalApsFallback(userPromptText);
                return;
              }
              if (typeof parsed.text === "string" && parsed.text) {
                assistantMsg.text += parsed.text;
                scheduleStreamRender(assistantMsg);
              }
            } catch {
              // Skip partial JSON line
            }
          }
        }

        if (buffer.trim().startsWith("data:")) {
          try {
            const parsed = JSON.parse(buffer.trim().slice(5).trim());
            if (parsed.reset) {
              assistantMsg.text = "";
            }
            if (typeof parsed.text === "string" && parsed.text) {
              assistantMsg.text += parsed.text;
            }
          } catch {
            // ignore
          }
        }
      }

      if (!assistantMsg.text.trim()) {
        const retryPayload = { ...payload, model: "gemini-3.1-flash-lite" };
        const fallback = await fetchNonStreamingFallback(retryPayload, abortController.signal);
        if (fallback.ok && fallback.text.trim()) {
          assistantMsg.text = fallback.text;
        } else {
          assistantMsg.isError = false;
          assistantMsg.text = getLocalApsFallback(userPromptText);
        }
      }
    } catch (err) {
      clearTimeout(connectTimer);
      if (err && err.name === "AbortError" && !timedOut) {
        userAborted = true;
        if (!assistantMsg.text.trim()) {
          assistantMsg.text = "_Generation stopped._";
        }
      } else if (!userAborted) {
        assistantMsg.isError = false;
        assistantMsg.text = getLocalApsFallback(userPromptText);
      }
    } finally {
      clearTimeout(connectTimer);
      abortController = null;
    }
  }

  function scheduleStreamRender(assistantMsg) {
    if (renderScheduled) return;
    renderScheduled = true;
    requestAnimationFrame(() => {
      renderScheduled = false;
      const bubble = document.querySelector(`[data-msg-id="${assistantMsg.id}"] .message-bubble`);
      if (bubble) {
        bubble.classList.remove("is-error");
        bubble.innerHTML = `<div class="md-content">${renderMarkdown(assistantMsg.text)}</div>`;
        scrollToBottomIfNear();
      }
    });
  }

  /* ==============================
   * Send / Regenerate / Edit Flow
   * ============================== */
  async function handleSendMessage(overridePrompt = null) {
    if (isGenerating) {
      if (overridePrompt === null) return;
      stopGeneration();
      let waits = 0;
      while (isGenerating && waits < 30) {
        await new Promise((r) => setTimeout(r, 20));
        waits++;
      }
      if (isGenerating) return;
    }

    const rawText = overridePrompt !== null ? overridePrompt : el.messageInput.value;
    const text = rawText.trim();
    if (!text && !pendingAttachment) return;

    const convo = getActiveConversation();
    if (!convo) return;

    stopSpeaking();
    primeSpeechSynthesis();

    if (editingMessageId) {
      const editIdx = convo.messages.findIndex((m) => m.id === editingMessageId);
      if (editIdx >= 0) {
        convo.messages = convo.messages.slice(0, editIdx);
      }
      cancelEditMode();
    }

    const userMsg = {
      id: uid("msg"),
      role: "user",
      text,
      timestamp: Date.now(),
      attachment: pendingAttachment ? { ...pendingAttachment } : null,
      attachmentName: pendingAttachment ? pendingAttachment.name : null
    };

    convo.messages.push(userMsg);
    if (convo.title === "New Conversation" && text) {
      convo.title = text.slice(0, 44) + (text.length > 44 ? "..." : "");
    }
    convo.updatedAt = Date.now();

    if (overridePrompt === null) {
      el.messageInput.value = "";
      autoResizeTextarea();
    }
    clearPendingAttachment();

    const activeBot = getActiveBot();
    const assistantMsg = {
      id: uid("msg"),
      role: "assistant",
      text: "",
      timestamp: Date.now(),
      isError: false,
      isPending: true,
      botId: activeBot.id,
      botName: activeBot.name,
      botAvatar: activeBot.avatar
    };
    convo.messages.push(assistantMsg);

    isGenerating = true;
    saveConversations();
    renderChat();
    renderHistoryList();
    updateStatusIndicators();
    scrollToBottom(true);

    try {
      await streamGeminiResponse(convo, assistantMsg, text || "Analyze the attached file.");
    } finally {
      assistantMsg.isPending = false;
      assistantMsg.timestamp = Date.now();
      convo.updatedAt = Date.now();
      isGenerating = false;

      saveConversations();
      renderChat();
      renderHistoryList();
      updateStatusIndicators();
      scrollToBottomIfNear();
    }

    const shouldSpeak =
      !assistantMsg.isError &&
      assistantMsg.text &&
      (prefs.voiceEnabled || (prefs.voiceOnlyAuto && lastInputWasVoice));
    lastInputWasVoice = false;

    if (shouldSpeak) {
      const respLang = prefs.language !== "auto"
        ? prefs.language
        : detectLanguage(assistantMsg.text, detectLanguage(text, activeBot.preferredLang || "en-US"));
      speakText(assistantMsg.text, respLang, activeBot);
    }
  }

  async function regenerateResponse(assistantMsgId) {
    if (isGenerating) return;
    const convo = getActiveConversation();
    if (!convo) return;

    const idx = convo.messages.findIndex((m) => m.id === assistantMsgId);
    if (idx < 0) return;

    // Find preceding user message
    let userPrompt = "";
    for (let i = idx - 1; i >= 0; i--) {
      if (convo.messages[i].role === "user") {
        userPrompt = convo.messages[i].text;
        break;
      }
    }

    stopSpeaking();
    primeSpeechSynthesis();

    // Replace from assistantMsgId onwards with a fresh pending assistant turn
    convo.messages = convo.messages.slice(0, idx);
    const activeBot = getActiveBot();
    const freshAssistant = {
      id: uid("msg"),
      role: "assistant",
      text: "",
      timestamp: Date.now(),
      isError: false,
      isPending: true,
      botId: activeBot.id,
      botName: activeBot.name,
      botAvatar: activeBot.avatar
    };
    convo.messages.push(freshAssistant);

    isGenerating = true;
    saveConversations();
    renderChat();
    updateStatusIndicators();
    scrollToBottom(true);

    try {
      await streamGeminiResponse(convo, freshAssistant, userPrompt || "Please continue.");
    } finally {
      freshAssistant.isPending = false;
      freshAssistant.timestamp = Date.now();
      convo.updatedAt = Date.now();
      isGenerating = false;

      saveConversations();
      renderChat();
      updateStatusIndicators();
    }

    if (!freshAssistant.isError && freshAssistant.text && prefs.voiceEnabled) {
      speakText(freshAssistant.text, null, activeBot);
    }
  }

  function startEditMessage(msgId) {
    if (isGenerating) {
      showToast("Wait for the current response or stop generating first.");
      return;
    }
    const convo = getActiveConversation();
    const msg = convo?.messages.find((m) => m.id === msgId);
    if (!msg || msg.role !== "user") return;

    editingMessageId = msgId;
    el.messageInput.value = msg.text || "";
    el.editBanner.hidden = false;
    autoResizeTextarea();
    el.messageInput.focus();
  }

  function cancelEditMode() {
    editingMessageId = null;
    el.editBanner.hidden = true;
  }

  function stopGeneration() {
    if (abortController) {
      abortController.abort();
    }
  }

  /* ==============================
   * Attachments
   * ============================== */
  function handleFileSelected(file) {
    if (!file) return;
    const maxBytes = 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      showToast("File is larger than 10 MB. Please choose a smaller file.");
      return;
    }

    const isImage = file.type.startsWith("image/");
    const isPdf = file.type === "application/pdf";

    const reader = new FileReader();
    if (isImage || isPdf) {
      reader.onload = () => {
        const result = String(reader.result || "");
        const base64 = result.split(",")[1] || "";
        pendingAttachment = {
          kind: "inline",
          name: file.name,
          size: file.size,
          mimeType: file.type || "application/octet-stream",
          base64,
          previewUrl: isImage ? result : null
        };
        renderAttachmentPreview();
      };
      reader.readAsDataURL(file);
    } else {
      reader.onload = () => {
        const content = String(reader.result || "").slice(0, 120000);
        pendingAttachment = {
          kind: "text",
          name: file.name,
          size: file.size,
          mimeType: file.type || "text/plain",
          textContent: content
        };
        renderAttachmentPreview();
      };
      reader.readAsText(file);
    }
  }

  function renderAttachmentPreview() {
    if (!pendingAttachment) {
      el.attachmentPreview.hidden = true;
      el.attachmentThumb.innerHTML = "";
      return;
    }
    el.attachmentPreview.hidden = false;
    el.attachmentName.textContent = pendingAttachment.name;
    el.attachmentSize.textContent = formatBytes(pendingAttachment.size);

    if (pendingAttachment.previewUrl) {
      el.attachmentThumb.innerHTML = `<img src="${pendingAttachment.previewUrl}" alt="Attachment preview" />`;
    } else {
      const ext = pendingAttachment.name.split(".").pop()?.toUpperCase().slice(0, 4) || "FILE";
      el.attachmentThumb.textContent = ext;
    }
  }

  function clearPendingAttachment() {
    pendingAttachment = null;
    el.fileInput.value = "";
    renderAttachmentPreview();
  }

  /* ==============================
   * Rendering UI
   * ============================== */
  function renderWelcomeCard() {
    const activeBot = getActiveBot();
    return `
      <div class="welcome-card">
        <img src="${escapeHtml(activeBot.avatar)}" alt="${escapeHtml(activeBot.name)}" class="welcome-avatar" width="64" height="64" />
        <h2>Hello! I'm ${escapeHtml(activeBot.name)} — APS AI Assistant</h2>
        <p>
          ${escapeHtml(activeBot.role)} · ${escapeHtml(activeBot.voiceLabel)} Voice.
          Ask about APS Techno Services, substation engineering, Portcharge DC chargers, earthing audits, or anything else in English, हिन्दी, मराठी, or ગુજરાતી.
        </p>
      </div>
    `;
  }

  function renderChat() {
    const convo = getActiveConversation();
    if (!convo || !convo.messages.length) {
      el.chatMessages.innerHTML = renderWelcomeCard();
      return;
    }

    const fragment = document.createDocumentFragment();

    for (const msg of convo.messages) {
      const row = document.createElement("div");
      row.className = `message-row ${msg.role}`;
      row.dataset.msgId = msg.id;

      if (msg.role === "assistant") {
        const msgBot = getActiveBot();
        const avatar = document.createElement("img");
        avatar.src = msgBot.avatar;
        avatar.alt = msgBot.name;
        avatar.className = "msg-avatar";
        avatar.width = 30;
        avatar.height = 30;
        row.appendChild(avatar);
      }

      const stack = document.createElement("div");
      stack.className = "message-stack";

      const bubble = document.createElement("div");
      bubble.className = `message-bubble${msg.isError ? " is-error" : ""}`;

      if (msg.role === "user") {
        if (msg.attachment) {
          if (msg.attachment.previewUrl) {
            const img = document.createElement("img");
            img.src = msg.attachment.previewUrl;
            img.alt = msg.attachment.name;
            img.className = "msg-attachment-img";
            bubble.appendChild(img);
          } else {
            const tag = document.createElement("div");
            tag.className = "msg-attachment-tag";
            tag.textContent = `📎 ${msg.attachment.name}`;
            bubble.appendChild(tag);
          }
        }
        const textNode = document.createElement("div");
        textNode.style.whiteSpace = "pre-wrap";
        textNode.textContent = msg.text;
        bubble.appendChild(textNode);
      } else {
        if (msg.isPending && !msg.text) {
          bubble.innerHTML = `<div class="typing-dots" aria-label="Thinking"><span></span><span></span><span></span></div>`;
        } else if (msg.isError) {
          bubble.innerHTML = `<strong>Unable to respond</strong><p style="margin:6px 0 0">${escapeHtml(msg.text)}</p>`;
        } else {
          bubble.innerHTML = `<div class="md-content">${renderMarkdown(msg.text)}</div>`;
        }
      }

      stack.appendChild(bubble);

      const metaRow = document.createElement("div");
      metaRow.className = "message-meta-row";

      const timeEl = document.createElement("span");
      timeEl.className = "msg-time";
      timeEl.textContent = formatTime(msg.timestamp);
      metaRow.appendChild(timeEl);

      if (msg.role === "assistant") {
        const msgBot = getActiveBot();
        const botTag = document.createElement("span");
        botTag.className = "bot-badge";
        botTag.textContent = msgBot.name;
        metaRow.appendChild(botTag);
      }

      if (!msg.isPending) {
        const actions = document.createElement("div");
        actions.className = "msg-actions";

        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "msg-action-btn";
        copyBtn.textContent = "Copy";
        copyBtn.addEventListener("click", () => copyText(msg.text, "Message copied."));
        actions.appendChild(copyBtn);

        if (msg.role === "assistant") {
          if (!msg.isError) {
            const speakBtn = document.createElement("button");
            speakBtn.type = "button";
            speakBtn.className = "msg-action-btn";
            speakBtn.textContent = "Listen";
            speakBtn.addEventListener("click", () => {
              const msgBot = msg.botId ? getBotById(msg.botId) : getActiveBot();
              speakText(msg.text, null, msgBot);
            });
            actions.appendChild(speakBtn);

            const saveBtn = document.createElement("button");
            saveBtn.type = "button";
            const saved = isMessageSaved(msg.id);
            saveBtn.className = `msg-action-btn${saved ? " saved" : ""}`;
            saveBtn.textContent = saved ? "Saved ★" : "Save";
            saveBtn.addEventListener("click", () => toggleSaveMessage(msg));
            actions.appendChild(saveBtn);
          }

          const regenBtn = document.createElement("button");
          regenBtn.type = "button";
          regenBtn.className = "msg-action-btn";
          regenBtn.textContent = "Regenerate";
          regenBtn.addEventListener("click", () => regenerateResponse(msg.id));
          actions.appendChild(regenBtn);

          if (msg.isError) {
            const settingsBtn = document.createElement("button");
            settingsBtn.type = "button";
            settingsBtn.className = "msg-action-btn";
            settingsBtn.textContent = "Open Settings";
            settingsBtn.addEventListener("click", () => {
              syncSettingsUI();
              openOverlay(el.settingsModal);
            });
            actions.appendChild(settingsBtn);
          }
        } else {
          const editBtn = document.createElement("button");
          editBtn.type = "button";
          editBtn.className = "msg-action-btn";
          editBtn.textContent = "Edit";
          editBtn.addEventListener("click", () => startEditMessage(msg.id));
          actions.appendChild(editBtn);
        }

        metaRow.appendChild(actions);
      }

      stack.appendChild(metaRow);
      row.appendChild(stack);
      fragment.appendChild(row);
    }

    el.chatMessages.innerHTML = "";
    el.chatMessages.appendChild(fragment);
  }

  function renderHistoryList() {
    const query = (el.historySearchInput.value || "").trim().toLowerCase();
    const filtered = conversations.filter((c) => {
      if (!query) return true;
      return (
        c.title.toLowerCase().includes(query) ||
        c.messages.some((m) => (m.text || "").toLowerCase().includes(query))
      );
    });

    if (!filtered.length) {
      el.historyList.innerHTML = `<div class="drawer-empty">No matching conversations found.</div>`;
      return;
    }

    el.historyList.innerHTML = "";
    for (const c of filtered) {
      const item = document.createElement("div");
      item.className = `history-item${c.id === activeId ? " active" : ""}`;

      const top = document.createElement("div");
      top.className = "history-item-top";

      const titleBtn = document.createElement("button");
      titleBtn.type = "button";
      titleBtn.className = "history-title-btn";
      titleBtn.textContent = c.title || "New Conversation";
      titleBtn.addEventListener("click", () => {
        switchConversation(c.id);
        closeAllOverlays();
      });

      top.appendChild(titleBtn);
      item.appendChild(top);

      const meta = document.createElement("div");
      meta.className = "history-meta";
      meta.textContent = `${c.messages.length} messages · ${formatDate(c.updatedAt)}`;
      item.appendChild(meta);

      const actions = document.createElement("div");
      actions.className = "item-actions";

      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "mini-btn";
      openBtn.textContent = "Open";
      openBtn.addEventListener("click", () => {
        switchConversation(c.id);
        closeAllOverlays();
      });

      const renameBtn = document.createElement("button");
      renameBtn.type = "button";
      renameBtn.className = "mini-btn";
      renameBtn.textContent = "Rename";
      renameBtn.addEventListener("click", () => renameConversation(c.id));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "mini-btn danger";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", () => deleteConversation(c.id));

      actions.append(openBtn, renameBtn, delBtn);
      item.appendChild(actions);
      el.historyList.appendChild(item);
    }
  }

  function renderSavedList() {
    const query = (el.savedSearchInput.value || "").trim().toLowerCase();
    const filtered = savedMessages.filter((s) => {
      if (!query) return true;
      return (
        (s.text || "").toLowerCase().includes(query) ||
        (s.conversationTitle || "").toLowerCase().includes(query)
      );
    });

    if (!filtered.length) {
      el.savedList.innerHTML = `<div class="drawer-empty">No saved messages yet. Click "Save" on any AI response to bookmark it.</div>`;
      return;
    }

    el.savedList.innerHTML = "";
    for (const itemData of filtered) {
      const card = document.createElement("div");
      card.className = "saved-item";

      const meta = document.createElement("div");
      meta.className = "history-meta";
      meta.textContent = `${itemData.conversationTitle || "Chat"} · ${formatDate(itemData.savedAt)}`;
      card.appendChild(meta);

      const preview = document.createElement("p");
      preview.className = "saved-preview";
      preview.textContent = itemData.text;
      card.appendChild(preview);

      const actions = document.createElement("div");
      actions.className = "item-actions";

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "mini-btn";
      copyBtn.textContent = "Copy";
      copyBtn.addEventListener("click", () => copyText(itemData.text, "Saved message copied."));

      const viewBtn = document.createElement("button");
      viewBtn.type = "button";
      viewBtn.className = "mini-btn";
      viewBtn.textContent = "Open Chat";
      viewBtn.addEventListener("click", () => {
        if (conversations.some((c) => c.id === itemData.conversationId)) {
          switchConversation(itemData.conversationId);
          closeAllOverlays();
        } else {
          showToast("Original conversation was deleted.");
        }
      });

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "mini-btn danger";
      removeBtn.textContent = "Remove";
      removeBtn.addEventListener("click", () => {
        savedMessages = savedMessages.filter((s) => s.id !== itemData.id);
        saveSavedMessages();
        renderSavedList();
        renderChat();
      });

      actions.append(copyBtn, viewBtn, removeBtn);
      card.appendChild(actions);
      el.savedList.appendChild(card);
    }
  }

  function updateSavedBadge() {
    if (savedMessages.length > 0) {
      el.savedBadge.hidden = false;
      el.savedBadge.textContent = savedMessages.length > 99 ? "99+" : String(savedMessages.length);
    } else {
      el.savedBadge.hidden = true;
    }
  }

  let serverKeyConfigured = true;

  function updateBannerState() {
    const online = navigator.onLine;
    if (!online) {
      el.apiNoticeBanner.hidden = false;
      el.apiNoticeBanner.classList.add("error");
      el.apiNoticeText.textContent = "You are offline — APS Buddy is running in local APS knowledge mode.";
    } else {
      el.apiNoticeBanner.hidden = true;
    }
  }

  async function checkServerHealth() {
    try {
      const res = await fetch("/api/health");
      if (!res.ok) return;
      const data = await res.json();
      serverKeyConfigured = Boolean(data.configured);
      updateBannerState();
    } catch {
      // ignore if health probe fails offline
    }
  }

  function updateStatusIndicators() {
    const online = navigator.onLine;
    const activeBot = getActiveBot();
    if (el.headerAvatarImg) {
      el.headerAvatarImg.src = activeBot.avatar;
      el.headerAvatarImg.alt = `${activeBot.name} Avatar`;
    }
    if (el.headerAssistantName) {
      el.headerAssistantName.textContent = `${activeBot.name} · ${activeBot.role}`;
    }
    el.headerModelPill.textContent = getActiveModel();
    el.onlineStatusDot.classList.remove("offline", "busy");

    if (!online) {
      el.onlineStatusDot.classList.add("offline");
      el.statusText.textContent = "Offline · Check internet";
    } else if (isGenerating) {
      el.onlineStatusDot.classList.add("busy");
      el.statusText.textContent = `${activeBot.name} is thinking...`;
    } else if (isListening) {
      el.onlineStatusDot.classList.add("busy");
      el.statusText.textContent = "Listening to your voice...";
    } else if (isSpeaking) {
      el.statusText.textContent = `${activeBot.name} is speaking...`;
    } else {
      el.statusText.textContent = `Online · ${activeBot.voiceLabel} Voice`;
    }

    el.headerAvatarWrap.classList.toggle("speaking", isSpeaking);
    el.headerVoiceWave.hidden = !isSpeaking;

    const showLive = isGenerating || isListening || isSpeaking;
    el.liveBar.hidden = !showLive;
    el.stopGeneratingBtn.hidden = !isGenerating;
    el.stopSpeakingBtn.hidden = !isSpeaking;

    if (isGenerating) {
      el.liveBarText.textContent = "Streaming Gemini response...";
    } else if (isListening) {
      const langDisplay = prefs.language === "auto" ? "Auto-detect" : languageLabel(prefs.language);
      el.liveBarText.textContent = `Listening (${langDisplay})... speak now`;
    } else if (isSpeaking) {
      el.liveBarText.textContent = "Reading response aloud...";
    }

    el.sendBtn.disabled = isGenerating;
    el.voiceToggleBtn.classList.toggle("active", prefs.voiceEnabled);
    el.voiceToggleBtn.setAttribute("aria-pressed", String(prefs.voiceEnabled));
    el.voiceOnIcon.hidden = !prefs.voiceEnabled;
    el.voiceOffIcon.hidden = prefs.voiceEnabled;
  }

  /* ==============================
   * Scroll Helpers
   * ============================== */
  function isNearBottom() {
    const c = el.chatMessages;
    return c.scrollHeight - c.scrollTop - c.clientHeight < 110;
  }

  function scrollToBottom(force = false) {
    if (force || isNearBottom()) {
      el.chatMessages.scrollTop = el.chatMessages.scrollHeight;
    }
    updateScrollBtn();
  }

  function scrollToBottomIfNear() {
    if (isNearBottom()) {
      el.chatMessages.scrollTop = el.chatMessages.scrollHeight;
    }
    updateScrollBtn();
  }

  function updateScrollBtn() {
    const c = el.chatMessages;
    const shouldShow = c.scrollHeight - c.scrollTop - c.clientHeight > 180;
    el.scrollBottomBtn.hidden = !shouldShow;
  }

  function autoResizeTextarea() {
    const ta = el.messageInput;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 132) + "px";
  }

  /* ==============================
   * Clipboard & Settings Helpers
   * ============================== */
  async function copyText(text, successMsg = "Copied to clipboard.") {
    try {
      await navigator.clipboard.writeText(text || "");
      showToast(successMsg);
    } catch {
      showToast("Could not copy to clipboard.");
    }
  }

  function syncSettingsUI() {
    el.apiTestStatus.textContent = "";
    el.apiTestStatus.className = "field-status";

    const hasPresetOption = [...el.modelSelect.options].some((o) => o.value === prefs.model);
    if (hasPresetOption) {
      el.modelSelect.value = prefs.model;
      el.customModelInput.hidden = prefs.model !== "custom";
    } else {
      el.modelSelect.value = "custom";
      el.customModelInput.hidden = false;
      el.customModelInput.value = prefs.model || prefs.customModel || "";
    }
    if (prefs.model === "custom") {
      el.customModelInput.value = prefs.customModel || "";
    }

    el.speedSelect.value = prefs.speedMode || "balanced";
    el.languageSelect.value = prefs.language || "auto";
    el.voiceEnabledToggle.checked = Boolean(prefs.voiceEnabled);
    el.voiceOnlyAutoToggle.checked = Boolean(prefs.voiceOnlyAuto);
    el.speechRateRange.value = String(prefs.speechRate || 1.0);
    el.speechRateValue.textContent = `${Number(prefs.speechRate || 1.0).toFixed(2).replace(/\.00$/, ".0")}x`;
    populateVoiceSelect();
  }

  async function testGeminiConnection() {
    const model = getActiveModel();
    el.apiTestStatus.textContent = `Testing ${model}...`;
    el.apiTestStatus.className = "field-status";

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          contents: [{ role: "user", parts: [{ text: "Reply with OK." }] }],
          generationConfig: { maxOutputTokens: 16 },
          stream: false
        })
      });

      if (!res.ok) {
        const body = await res.text();
        el.apiTestStatus.textContent = mapGeminiError(res.status, body);
        el.apiTestStatus.className = "field-status err";
        return;
      }

      const data = await res.json();
      const activeModel = data.model || model;
      el.apiTestStatus.textContent = `Connected! "${activeModel}" is working properly via /api/generate.`;
      el.apiTestStatus.className = "field-status ok";
    } catch (err) {
      el.apiTestStatus.textContent = `Network error: ${err?.message || "Connection failed"}`;
      el.apiTestStatus.className = "field-status err";
    }
  }

  async function syncAvailableModels() {
    el.refreshModelsBtn.disabled = true;
    el.refreshModelsBtn.textContent = "...";

    try {
      const res = await fetch("/api/models");
      if (!res.ok) {
        const body = await res.text();
        el.apiTestStatus.textContent = mapGeminiError(res.status, body);
        el.apiTestStatus.className = "field-status err";
        return;
      }
      const data = await res.json();
      const models = Array.isArray(data.models) ? data.models : [];

      if (models.length) {
        const current = getActiveModel();
        el.modelSelect.innerHTML = "";
        for (const id of models) {
          const opt = document.createElement("option");
          opt.value = id;
          opt.textContent = id;
          el.modelSelect.appendChild(opt);
        }
        const customOpt = document.createElement("option");
        customOpt.value = "custom";
        customOpt.textContent = "Custom Model ID...";
        el.modelSelect.appendChild(customOpt);

        if (models.includes(current)) {
          el.modelSelect.value = current;
          prefs.model = current;
        } else {
          el.modelSelect.value = models[0];
          prefs.model = models[0];
        }
        el.customModelInput.hidden = true;
        savePrefs();
        updateStatusIndicators();
        showToast(`Synced ${models.length} Gemini models.`);
      }
    } catch (err) {
      showToast(`Model sync failed: ${err?.message || "Network error"}`);
    } finally {
      el.refreshModelsBtn.disabled = false;
      el.refreshModelsBtn.textContent = "Sync";
    }
  }

  /* ==============================
   * Overlays & Popovers
   * ============================== */
  function openOverlay(targetEl) {
    closeAllPopovers();
    el.historyDrawer.hidden = true;
    el.savedDrawer.hidden = true;
    el.settingsModal.hidden = true;
    el.overlayBackdrop.hidden = false;
    targetEl.hidden = false;
  }

  function closeAllOverlays() {
    el.overlayBackdrop.hidden = true;
    el.historyDrawer.hidden = true;
    el.savedDrawer.hidden = true;
    el.settingsModal.hidden = true;
  }

  function closeAllPopovers() {
    el.moreMenu.hidden = true;
    el.moreBtn.setAttribute("aria-expanded", "false");
    el.morePromptsPopover.hidden = true;
    el.morePromptsBtn.setAttribute("aria-expanded", "false");
    el.emojiPicker.hidden = true;
    el.emojiBtn.setAttribute("aria-expanded", "false");
  }

  /* ==============================
   * Event Listeners
   * ============================== */
  function bindEvents() {
    // Header actions
    el.voiceToggleBtn.addEventListener("click", () => {
      prefs.voiceEnabled = !prefs.voiceEnabled;
      if (!prefs.voiceEnabled) stopSpeaking();
      savePrefs();
      updateStatusIndicators();
      showToast(prefs.voiceEnabled ? "Voice responses enabled." : "Voice responses muted.");
    });

    el.historyBtn.addEventListener("click", () => {
      renderHistoryList();
      openOverlay(el.historyDrawer);
    });

    el.savedBtn.addEventListener("click", () => {
      renderSavedList();
      openOverlay(el.savedDrawer);
    });

    el.moreBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = el.moreMenu.hidden;
      closeAllPopovers();
      el.moreMenu.hidden = !willOpen;
      el.moreBtn.setAttribute("aria-expanded", String(willOpen));
    });

    el.menuNewChat.addEventListener("click", () => {
      closeAllPopovers();
      if (isGenerating) stopGeneration();
      createNewConversation(true);
    });

    el.menuClearChat.addEventListener("click", () => {
      closeAllPopovers();
      clearActiveConversation();
    });

    el.menuDownloadTxt.addEventListener("click", () => {
      closeAllPopovers();
      downloadConversationTxt();
    });

    el.menuSettings.addEventListener("click", () => {
      closeAllPopovers();
      syncSettingsUI();
      openOverlay(el.settingsModal);
    });

    // Overlay close
    el.overlayBackdrop.addEventListener("click", closeAllOverlays);
    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", closeAllOverlays);
    });

    // Drawers
    el.drawerNewChatBtn.addEventListener("click", () => {
      if (isGenerating) stopGeneration();
      createNewConversation(true);
      closeAllOverlays();
    });
    el.historySearchInput.addEventListener("input", renderHistoryList);
    el.savedSearchInput.addEventListener("input", renderSavedList);

    // Suggested & Welcome prompt clicks
    el.suggestedChips.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-prompt]");
      if (!chip) return;
      handleSendMessage(chip.dataset.prompt);
    });

    el.morePromptsBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = el.morePromptsPopover.hidden;
      closeAllPopovers();
      el.morePromptsPopover.hidden = !willOpen;
      el.morePromptsBtn.setAttribute("aria-expanded", String(willOpen));
    });

    el.morePromptsPopover.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-prompt]");
      if (!btn) return;
      closeAllPopovers();
      handleSendMessage(btn.dataset.prompt);
    });

    el.chatMessages.addEventListener("click", (e) => {
      const copyCodeBtn = e.target.closest(".copy-code-btn");
      if (copyCodeBtn) {
        const codeEl = copyCodeBtn.closest(".code-block")?.querySelector("pre code");
        if (codeEl) {
          copyText(codeEl.textContent || "", "Code copied.");
          copyCodeBtn.textContent = "Copied!";
          setTimeout(() => {
            copyCodeBtn.textContent = "Copy Code";
          }, 1500);
        }
      }
    });

    // Scroll button
    el.chatMessages.addEventListener("scroll", updateScrollBtn);
    el.scrollBottomBtn.addEventListener("click", () => scrollToBottom(true));

    // Composer & Attachments
    el.composerForm.addEventListener("submit", (e) => {
      e.preventDefault();
      lastInputWasVoice = false;
      handleSendMessage();
    });

    el.messageInput.addEventListener("input", autoResizeTextarea);
    el.messageInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        lastInputWasVoice = false;
        handleSendMessage();
      }
    });

    el.attachBtn.addEventListener("click", () => el.fileInput.click());
    el.fileInput.addEventListener("change", () => {
      if (el.fileInput.files && el.fileInput.files[0]) {
        handleFileSelected(el.fileInput.files[0]);
      }
    });
    el.removeAttachmentBtn.addEventListener("click", clearPendingAttachment);
    el.cancelEditBtn.addEventListener("click", () => {
      cancelEditMode();
      el.messageInput.value = "";
      autoResizeTextarea();
    });

    // Emoji picker
    el.emojiPicker.innerHTML = EMOJIS.map(
      (em) => `<button type="button" class="emoji-item" data-emoji="${em}">${em}</button>`
    ).join("");

    el.emojiBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = el.emojiPicker.hidden;
      closeAllPopovers();
      el.emojiPicker.hidden = !willOpen;
      el.emojiBtn.setAttribute("aria-expanded", String(willOpen));
    });

    el.emojiPicker.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-emoji]");
      if (!btn) return;
      const start = el.messageInput.selectionStart ?? el.messageInput.value.length;
      const end = el.messageInput.selectionEnd ?? el.messageInput.value.length;
      const val = el.messageInput.value;
      el.messageInput.value = val.slice(0, start) + btn.dataset.emoji + val.slice(end);
      el.messageInput.focus();
      autoResizeTextarea();
      closeAllPopovers();
    });

    // Voice & Live Controls
    el.micBtn.addEventListener("click", toggleListening);
    el.stopGeneratingBtn.addEventListener("click", stopGeneration);
    el.stopSpeakingBtn.addEventListener("click", stopSpeaking);

    // Settings Modal Controls
    el.testApiBtn.addEventListener("click", testGeminiConnection);
    el.refreshModelsBtn.addEventListener("click", syncAvailableModels);

    el.modelSelect.addEventListener("change", () => {
      prefs.model = el.modelSelect.value;
      el.customModelInput.hidden = prefs.model !== "custom";
      savePrefs();
      updateStatusIndicators();
    });

    el.customModelInput.addEventListener("input", () => {
      prefs.customModel = el.customModelInput.value.trim();
      savePrefs();
      updateStatusIndicators();
    });

    el.speedSelect.addEventListener("change", () => {
      prefs.speedMode = el.speedSelect.value;
      savePrefs();
    });

    el.languageSelect.addEventListener("change", () => {
      prefs.language = el.languageSelect.value;
      savePrefs();
    });

    el.voiceSelect.addEventListener("change", () => {
      prefs.voiceName = el.voiceSelect.value;
      savePrefs();
    });

    el.voiceEnabledToggle.addEventListener("change", () => {
      prefs.voiceEnabled = el.voiceEnabledToggle.checked;
      if (!prefs.voiceEnabled) stopSpeaking();
      savePrefs();
      updateStatusIndicators();
    });

    el.voiceOnlyAutoToggle.addEventListener("change", () => {
      prefs.voiceOnlyAuto = el.voiceOnlyAutoToggle.checked;
      savePrefs();
    });

    el.speechRateRange.addEventListener("input", () => {
      prefs.speechRate = Number(el.speechRateRange.value);
      el.speechRateValue.textContent = `${prefs.speechRate.toFixed(2).replace(/\.00$/, ".0")}x`;
      savePrefs();
    });

    el.clearHistoryAllBtn.addEventListener("click", () => {
      if (!window.confirm("Delete ALL saved conversations permanently?")) return;
      if (isGenerating) stopGeneration();
      conversations = [];
      createNewConversation(true);
      showToast("All chat history cleared.");
    });

    el.clearSavedAllBtn.addEventListener("click", () => {
      if (!window.confirm("Remove ALL bookmarked messages?")) return;
      savedMessages = [];
      saveSavedMessages();
      renderSavedList();
      renderChat();
      showToast("All saved messages cleared.");
    });

    // Global click & network listeners
    document.addEventListener("click", (e) => {
      if (
        !e.target.closest(".dropdown-wrap") &&
        !e.target.closest(".suggested-row") &&
        !e.target.closest(".emoji-wrap")
      ) {
        closeAllPopovers();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeAllPopovers();
        closeAllOverlays();
      }
    });

    window.addEventListener("online", () => {
      updateBannerState();
      updateStatusIndicators();
    });

    window.addEventListener("offline", () => {
      updateBannerState();
      updateStatusIndicators();
    });

    if ("speechSynthesis" in window) {
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }

  function resetToFreshChat() {
    if (isGenerating) stopGeneration();
    stopSpeaking();
    closeAllPopovers();
    closeAllOverlays();
    cancelEditMode();
    clearPendingAttachment();
    if (el.messageInput) {
      el.messageInput.value = "";
      autoResizeTextarea();
    }
    const convo = getActiveConversation();
    if (convo && convo.messages.length > 0) {
      createNewConversation(true);
    } else {
      renderChat();
      renderHistoryList();
    }
    updateStatusIndicators();
    checkServerHealth();
  }

  /* ==============================
   * Init
   * ============================== */
  function init() {
    clearLegacyApiKeyStorage();
    loadState();
    bindEvents();
    updateSavedBadge();
    updateBannerState();
    updateStatusIndicators();
    renderChat();
    renderHistoryList();
    renderSavedList();
    checkServerHealth();
    window.addEventListener("message", (e) => {
      if (e.origin !== window.location.origin && window.location.origin !== "null") return;
      if (e.data && e.data.type === "aps-buddy-reset-session") {
        resetToFreshChat();
      }
    });
  }

  init();
})();
