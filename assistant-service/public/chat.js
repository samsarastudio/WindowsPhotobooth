(() => {
  const $ = (id) => document.getElementById(id);
  let page = "/",
    pending = false, visitorName = "", welcome = "", nameEntrySupported = false;
  function showWelcome(returning = false) {
    const ready = Boolean(visitorName);
    $("name-form").hidden = ready;
    $("suggestions").hidden = !ready;
    $("message-form").hidden = !ready;
    $("contact-button").hidden = !ready;
    $("welcome").textContent = ready
      ? `${returning ? "Welcome back" : "Nice to meet you"}, ${visitorName}! ${welcome}`
      : "Welcome! Let’s start with a quick introduction.";
    if (ready && !$("lead-form").elements.name.value)
      $("lead-form").elements.name.value = visitorName;
  }
  const api = async (path, method = "GET", data) => {
    const r = await fetch("/assistant/" + path, {
      method,
      headers: { "Content-Type": "application/json", "X-Chat-Request": "1" },
      ...(data ? { body: JSON.stringify(data) } : {}),
    });
    const j = await r.json();
    if (!r.ok) throw Error(j.error || "Please try again.");
    return j;
  };
  const close = () => parent.postMessage("im-chat-close", location.origin);
  $("close").onclick = close;
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
  parent.postMessage("im-chat-page", location.origin);
  window.addEventListener("message", (e) => {
    if (
      e.source === parent &&
      e.origin === location.origin &&
      e.data?.type === "im-chat-page"
    )
      page = e.data.path;
  });
  function bubble(role, text, sender) {
    const p = document.createElement("p");
    p.className = "bubble " + role;
    p.textContent = sender === "team" ? "Team · " + text : text;
    $("messages").append(p);
    $("conversation").scrollTop = $("conversation").scrollHeight;
  }
  let historySignature = "", polling = false, historyGeneration = 0;
  function renderHistory(h) {
    $("chat-mode").textContent = h.mode === "human"
      ? "You’re chatting with our team. AI replies are paused. Replies appear here while this chat is open."
      : "You’re chatting with our AI assistant.";
    const signature = JSON.stringify(h.messages);
    if (signature !== historySignature) {
      const nearBottom = $("conversation").scrollHeight - $("conversation").scrollTop - $("conversation").clientHeight < 100;
      const scroll = $("conversation").scrollTop;
      $("messages").replaceChildren();
      h.messages.forEach(m => bubble(m.role, m.text, m.sender));
      if (!nearBottom) $("conversation").scrollTop = scroll;
      historySignature = signature;
    }
  }
  async function refreshHistory() {
    if (pending || polling || document.hidden) return;
    polling = true;
    const generation = historyGeneration;
    try { const h = await api("history"); if (!pending && generation === historyGeneration) renderHistory(h); }
    catch { /* Keep the current conversation during temporary network failures. */ }
    finally { polling = false; }
  }
  function contact(show) {
    if (!visitorName) return;
    $("contact").hidden = !show;
    $("conversation").hidden = show;
    $("message-form").hidden = show;
    $("contact-button").hidden = show;
    if (show) $("lead-form").elements.name.focus();
    else $("message").focus();
  }
  $("contact-button").onclick = () => contact(true);
  $("back").onclick = () => contact(false);
  function saved(reference) {
    $("lead-status").textContent =
      "Request saved: " +
      reference +
      ". The team will review it. This is not a confirmed booking or scheduled call.";
    $("lead-form").querySelector("button[type=submit]").disabled = true;
  }
  async function load() {
    const c = await api("config");
    document.body.dataset.brand = c.brand;
    $("name").textContent = c.name;
    welcome = c.welcome;
    nameEntrySupported = c.nameEntrySupported === true;
    $("privacy").textContent =
      `Your chat and contact requests are stored on our server for up to ${c.retentionDays} days of inactivity and can be reviewed by our team. An essential cookie lets this browser resume the conversation.`;
    for (const text of c.suggestions) {
      const b = document.createElement("button");
      b.textContent = text;
      b.onclick = () =>
        /callback|team/i.test(text) ? contact(true) : send(text);
      $("suggestions").append(b);
    }
    const h = await api("history");
    nameEntrySupported ||= Object.hasOwn(h, "visitorName");
    visitorName = h.visitorName || "";
    showWelcome(true);
    renderHistory(h);
    setInterval(refreshHistory, 3000);
    if (h.lead) saved(h.lead.reference);
    if (!location.search.includes("automatic=1")) $(visitorName ? "message" : "visitor-name").focus();
  }
  $("name-form").onsubmit = async (e) => {
    e.preventDefault();
    if (pending) return;
    if (!nameEntrySupported) {
      $("name-status").textContent = "Chat is being updated. Please refresh shortly, or email hello@inmomentservices.com.";
      return;
    }
    pending = true;
    const button = e.submitter;
    button.disabled = true;
    $("name-status").textContent = "";
    try {
      const result = await api("history", "POST", { name: $("visitor-name").value.trim() });
      visitorName = result.visitorName;
      showWelcome();
      $("message").focus();
    } catch (err) { $("name-status").textContent = err.message; }
    finally { pending = false; button.disabled = false; }
  };
  async function send(text) {
    if (pending || !visitorName) return;
    pending = true;
    historyGeneration++;
    $("send").disabled = true;
    $("message").disabled = true;
    $("status").textContent = "Thinking…";
    try {
      const r = await api("message", "POST", { message: text, page });
      try { renderHistory(await api("history")); } catch { /* Polling will recover the saved reply. */ }
      if (r.paused) bubble("assistant", r.reply);
      $("message").value = "";
      $("status").textContent = r.human ? "Message sent to the team." : r.handoff
        ? "You can use “Talk to the team” below."
        : "";
      if (r.paused) contact(true);
    } catch (e) {
      $("status").textContent = e.message;
    } finally {
      pending = false;
      $("send").disabled = false;
      $("message").disabled = false;
      $("message").focus();
    }
  }
  $("message-form").onsubmit = (e) => {
    e.preventDefault();
    const text = $("message").value.trim();
    if (text) send(text);
  };
  $("message").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      $("message-form").requestSubmit();
    }
  });
  $("lead-form").elements.type.onchange = (e) => {
    $("lead-form").elements.phone.required = e.target.value === "callback";
  };
  $("lead-form").onsubmit = async (e) => {
    e.preventDefault();
    const b = e.submitter;
    b.disabled = true;
    try {
      const values = Object.fromEntries(new FormData(e.target));
      values.consent = e.target.elements.consent.checked;
      values.page = page;
      const r = await api("lead", "POST", values);
      saved(r.reference);
    } catch (err) {
      $("lead-status").textContent = err.message;
      b.disabled = false;
    }
  };
  $("clear").onclick = async () => {
    if (pending) {
      $("status").textContent = "Wait for the reply to finish.";
      return;
    }
    if (
      !confirm(
        "Delete this conversation and any callback request saved with it?",
      )
    )
      return;
    try {
      historyGeneration++;
      pending = true;
      await api("history", "DELETE");
      $("messages").replaceChildren();
      historySignature = "";
      $("chat-mode").textContent = "";
      $("lead-form").reset();
      $("lead-status").textContent = "";
      $("lead-form").querySelector("button[type=submit]").disabled = false;
      $("status").textContent = "Chat cleared.";
      $("contact").hidden = true;
      $("conversation").hidden = false;
      visitorName = "";
      $("name-form").reset();
      $("name-status").textContent = "";
      showWelcome();
      $("visitor-name").focus();
    } catch (e) {
      $("status").textContent = e.message;
    } finally { pending = false; }
  };
  load().catch((e) => {
    $("welcome").textContent =
      "Chat is temporarily unavailable. Please contact hello@inmomentservices.com.";
    $("status").textContent = e.message;
  });
})();
