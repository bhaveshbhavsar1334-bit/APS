(() => {
  "use strict";

  if (document.getElementById("ev-chatbot-root")) return;

  const root = document.createElement("div");
  root.id = "ev-chatbot-root";

  root.innerHTML = `
    <section class="ev-widget-panel" id="ev-widget-panel" role="dialog" aria-label="APS Buddy — APS Techno Services AI Assistant" aria-hidden="true">
      <div class="ev-widget-bar">
        <div class="ev-widget-bar-title">
          <span class="ev-widget-bar-dot" aria-hidden="true"></span>
          <span>APS Buddy · APS Techno Services AI</span>
        </div>
        <div class="ev-widget-bar-actions">
          <button type="button" class="ev-widget-bar-btn ev-widget-bar-expand" id="ev-widget-expand" title="Expand chat window" aria-label="Expand chat window" aria-pressed="false">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="15 3 21 3 21 9"></polyline>
              <polyline points="9 21 3 21 3 15"></polyline>
              <line x1="21" y1="3" x2="14" y2="10"></line>
              <line x1="3" y1="21" x2="10" y2="14"></line>
            </svg>
          </button>
          <button type="button" class="ev-widget-bar-btn" id="ev-widget-close" title="Close APS Buddy" aria-label="Close APS Buddy">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
      </div>
      <iframe
        id="ev-widget-frame"
        class="ev-widget-frame"
        title="APS Buddy — APS Techno Services AI Assistant"
        allow="microphone; clipboard-write"
        loading="lazy"
      ></iframe>
    </section>

    <button
      type="button"
      class="ev-widget-launcher"
      id="ev-widget-launcher"
      aria-controls="ev-widget-panel"
      aria-expanded="false"
      aria-label="Open APS Buddy AI Assistant"
    >
      <span class="ev-widget-avatar-box ev-widget-launcher-open-only" aria-hidden="true">
        <img class="ev-widget-avatar-img" src="chatbot/assets/assistant-avatar.png" alt="APS Buddy Avatar" width="42" height="42" />
        <span class="ev-widget-online-dot"></span>
      </span>
      <span class="ev-widget-launcher-text ev-widget-launcher-open-only">
        <span class="ev-widget-launcher-title">APS Buddy</span>
      </span>
      <span class="ev-widget-launcher-close-icon" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </span>
      <span class="ev-widget-launcher-close-label">Close APS Buddy</span>
    </button>
  `;

  document.body.appendChild(root);

  const launcher = document.getElementById("ev-widget-launcher");
  const panel = document.getElementById("ev-widget-panel");
  const frame = document.getElementById("ev-widget-frame");
  const closeBtn = document.getElementById("ev-widget-close");
  const expandBtn = document.getElementById("ev-widget-expand");

  let isLoaded = false;
  let needsFreshReset = false;

  function ensureFrameLoaded() {
    if (!isLoaded) {
      frame.src = "chatbot/index.html";
      isLoaded = true;
    }
  }

  function requestSessionRefresh() {
    if (!isLoaded || !frame.contentWindow) return;
    try {
      const targetOrigin = window.location.origin === "null" ? "*" : window.location.origin;
      frame.contentWindow.postMessage({ type: "aps-buddy-reset-session" }, targetOrigin);
    } catch {
      // ignore cross-origin edge cases
    }
  }

  frame.addEventListener("load", () => {
    if (needsFreshReset) {
      needsFreshReset = false;
      requestSessionRefresh();
    }
  });

  function setOpen(open) {
    const wasOpen = root.classList.contains("is-open");
    if (open) {
      ensureFrameLoaded();
      if (needsFreshReset) {
        needsFreshReset = false;
        requestSessionRefresh();
      }
    } else if (wasOpen) {
      needsFreshReset = true;
      requestSessionRefresh();
    }
    root.classList.toggle("is-open", open);
    launcher.setAttribute("aria-expanded", String(open));
    launcher.setAttribute("aria-label", open ? "Close APS Buddy AI Assistant" : "Open APS Buddy AI Assistant");
    panel.setAttribute("aria-hidden", String(!open));
  }

  launcher.addEventListener("mouseenter", ensureFrameLoaded, { once: true });

  launcher.addEventListener("click", () => {
    const nextOpen = !root.classList.contains("is-open");
    setOpen(nextOpen);
  });

  closeBtn.addEventListener("click", () => setOpen(false));

  expandBtn.addEventListener("click", () => {
    const nextExpanded = !root.classList.contains("is-expanded");
    root.classList.toggle("is-expanded", nextExpanded);
    expandBtn.setAttribute("aria-pressed", String(nextExpanded));
    expandBtn.title = nextExpanded ? "Restore chat size" : "Expand chat window";
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && root.classList.contains("is-open")) {
      setOpen(false);
    }
  });
})();
