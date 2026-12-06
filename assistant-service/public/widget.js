(() => {
  if (
    document.getElementById("im-assistant-launcher") ||
    /^\/(admin|studio|host|wall)(\/|$)/.test(location.pathname)
  )
    return;
  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = "/assistant/widget.css";
  document.head.append(style);
  const button = document.createElement("button");
  button.id = "im-assistant-launcher";
  button.type = "button";
  button.textContent = "Ask us";
  button.setAttribute("aria-label", "Open service assistant");
  button.setAttribute("aria-expanded", "false");
  document.body.append(button);
  let frame,
    shown = false;
  const remember = () => {
    shown = true;
    try {
      sessionStorage.setItem("im-chat-seen", "1");
    } catch {}
  };
  const seen = () => {
    try {
      return shown || sessionStorage.getItem("im-chat-seen") === "1";
    } catch {
      return shown;
    }
  };
  function close() {
    remember();
    if (frame) frame.hidden = true;
    button.setAttribute("aria-expanded", "false");
    button.focus();
  }
  function open(automatic = false) {
    remember();
    if (!frame) {
      frame = document.createElement("iframe");
      frame.id = "im-assistant-frame";
      frame.title = "Service assistant — chat and callback requests";
      frame.src = "/assistant/chat.html" + (automatic ? "?automatic=1" : "");
      document.body.append(frame);
      button.setAttribute("aria-controls", frame.id);
    }
    frame.hidden = false;
    button.setAttribute("aria-expanded", "true");
    if (!automatic) frame.focus();
  }
  button.onclick = () => (frame && !frame.hidden ? close() : open());
  window.addEventListener("message", (e) => {
    if (e.origin !== location.origin || e.source !== frame?.contentWindow)
      return;
    if (e.data === "im-chat-close") close();
    if (e.data === "im-chat-page")
      frame.contentWindow.postMessage(
        { type: "im-chat-page", path: location.pathname },
        location.origin,
      );
  });
  fetch("/assistant/config")
    .then((r) => (r.ok ? r.json() : null))
    .then((c) => {
      if (!c || !c.enabled) {
        button.remove();
        frame?.remove();
        return;
      }
      if (c.autoOpen !== false && !seen()) {
        let tries = 0;
        const attempt = () => {
          if (seen() || !button.isConnected) return;
          const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(
            document.activeElement?.tagName || "",
          );
          if (
            document.hidden ||
            typing ||
            document.querySelector("dialog[open]")
          ) {
            if (++tries < 60) setTimeout(attempt, 2000);
            return;
          }
          open(true);
        };
        setTimeout(attempt, (c.autoOpenDelay || 8) * 1000);
      }
    })
    .catch(() => button.remove());
})();
