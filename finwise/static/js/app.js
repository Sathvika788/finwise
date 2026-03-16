/**
 * FinWise — AI Personal Finance Advisor
 * app.js  —  All frontend logic
 */

"use strict";

/* ══════════════════════════════════════════════════
   STATE
   ══════════════════════════════════════════════════ */
let profile  = null;   // user's financial profile
let messages = [];     // conversation history sent to API
let isLoading = false; // prevent double-sends

/* ══════════════════════════════════════════════════
   UTILITIES
   ══════════════════════════════════════════════════ */
const $ = id => document.getElementById(id);

const fmtINR = n =>
  "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 });

const nowTime = () =>
  new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

function showToast(msg, duration = 2800) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), duration);
}

/* ══════════════════════════════════════════════════
   DARK MODE
   ══════════════════════════════════════════════════ */
const html = document.documentElement;

function applyTheme(dark) {
  html.setAttribute("data-theme", dark ? "dark" : "light");
  $("darkToggle").textContent = dark ? "☀️" : "🌙";
  localStorage.setItem("fw-theme", dark ? "dark" : "light");
}

// Restore saved preference
applyTheme(localStorage.getItem("fw-theme") === "dark");

$("darkToggle").addEventListener("click", () => {
  applyTheme(html.getAttribute("data-theme") !== "dark");
});

/* ══════════════════════════════════════════════════
   API KEY
   ══════════════════════════════════════════════════ */
function getApiKey() {
  return $("apiKeyInput").value.trim();
}

// Check if server has key configured
async function checkServerKey() {
  try {
    const r = await fetch("/api/health");
    const d = await r.json();
    if (!d.key_configured) {
      $("noKeyBanner").style.display = "block";
    }
  } catch (_) { /* ignore */ }
}

checkServerKey();

$("apiKeyInput").addEventListener("input", () => {
  if (getApiKey()) $("noKeyBanner").style.display = "none";
});

/* ══════════════════════════════════════════════════
   ONBOARDING
   ══════════════════════════════════════════════════ */
$("startBtn").addEventListener("click", handleStart);

function handleStart() {
  const income     = parseFloat($("f-income").value)      || 0;
  const expenses   = parseFloat($("f-expenses").value)    || 0;
  const goalAmount = parseFloat($("f-goal-amount").value) || 0;
  const goalMonths = parseFloat($("f-goal-months").value) || 12;
  const risk       = $("f-risk").value;
  const goalType   = $("f-goal-type").value;

  if (!income || income <= 0) {
    showToast("⚠️ Please enter your monthly income!");
    $("f-income").focus();
    return;
  }
  if (!expenses || expenses <= 0) {
    showToast("⚠️ Please enter your monthly expenses!");
    $("f-expenses").focus();
    return;
  }

  profile  = { income, expenses, goalAmount, goalMonths, risk, goalType };
  messages = [];
  launchApp();
}

/* Allow Enter key on last form field */
$("f-goal-type").addEventListener("keydown", e => {
  if (e.key === "Enter") handleStart();
});

/* ── EDIT PROFILE ─────────────────────────────────── */
$("editProfileBtn").addEventListener("click", () => {
  $("main").classList.remove("visible");
  $("onboarding").style.display = "flex";

  // Pre-fill form
  $("f-income").value      = profile.income;
  $("f-expenses").value    = profile.expenses;
  $("f-goal-amount").value = profile.goalAmount;
  $("f-goal-months").value = profile.goalMonths;
  $("f-risk").value        = profile.risk;
  $("f-goal-type").value   = profile.goalType;
});

/* ══════════════════════════════════════════════════
   LAUNCH APP
   ══════════════════════════════════════════════════ */
function launchApp() {
  $("onboarding").style.display = "none";
  $("main").classList.add("visible");
  updateSidebar();
  renderChart();

  // Send welcome message from AI
  setTimeout(() => {
    const savings  = profile.income - profile.expenses;
    const rate     = profile.income > 0
      ? ((savings / profile.income) * 100).toFixed(1)
      : 0;
    const calcMo   = savings > 0
      ? Math.ceil(profile.goalAmount / savings)
      : "∞";

    const greeting = `👋 Welcome! I've reviewed your financial profile. Here's a quick snapshot:

**Monthly Savings:** ${fmtINR(savings)} (${rate}% savings rate)
**Goal:** ${fmtINR(profile.goalAmount)} in ${profile.goalMonths} months
**At current pace:** ~${calcMo} months to reach your goal

${calcMo <= profile.goalMonths
  ? `✅ Great news — you're on track to reach your goal!`
  : `⚠️ At your current savings rate, you'll need about **${calcMo} months** — longer than your ${profile.goalMonths}-month target. Let's work on closing that gap!`}

Feel free to ask me anything, or use the quick actions below to get started. 💡`;

    addMessage("ai", greeting, true);
  }, 400);
}

/* ══════════════════════════════════════════════════
   SIDEBAR
   ══════════════════════════════════════════════════ */
function updateSidebar() {
  if (!profile) return;
  const { income, expenses, goalAmount, goalMonths, risk, goalType } = profile;
  const savings = income - expenses;
  const rate    = income > 0 ? ((savings / income) * 100).toFixed(1) : 0;
  const calcMo  = savings > 0 ? Math.ceil(goalAmount / savings) : "∞";

  $("s-income").textContent   = fmtINR(income);
  $("s-expenses").textContent = fmtINR(expenses);
  $("s-savings").textContent  = fmtINR(savings);
  $("s-savings").className    = "summary-val " + (savings >= 0 ? "positive" : "negative");
  $("s-rate").textContent     = rate + "%";
  $("s-months").textContent   = calcMo + " mo";

  $("m-goal").textContent      = fmtINR(goalAmount);
  $("m-months").textContent    = calcMo;
  $("m-risk").textContent      = risk;
  $("m-goal-type").textContent = goalType;
}

/* ══════════════════════════════════════════════════
   SVG BAR CHART
   ══════════════════════════════════════════════════ */
function renderChart() {
  if (!profile) return;
  const svg = $("finChart");
  const { income, expenses } = profile;
  const savings = Math.max(0, income - expenses);
  const max = Math.max(income, expenses, savings, 1);

  const W = 260, H = 110, pad = 26, barW = 52, gap = 18;
  const chartH = H - pad - 18;

  const bars = [
    { val: income,   label: "Income",   color: "#1a56db", x: 14 },
    { val: expenses, label: "Expenses", color: "#dc2626", x: 14 + barW + gap },
    { val: savings,  label: "Savings",  color: "#059669", x: 14 + (barW + gap) * 2 },
  ];

  let html = "";

  // Grid lines
  [0, 1, 2, 3, 4].forEach(i => {
    const y = pad + (chartH / 4) * i;
    html += `<line x1="0" y1="${y}" x2="${W}" y2="${y}"
      stroke="var(--border)" stroke-width="0.6" stroke-dasharray="4,4"/>`;
  });

  bars.forEach(b => {
    const bH  = max > 0 ? (b.val / max) * chartH : 0;
    const y   = pad + chartH - bH;
    const pct = max > 0 ? Math.round((b.val / max) * 100) : 0;

    // Animated bar (CSS transition won't work in SVG inline, so just render)
    html += `
      <rect x="${b.x}" y="${y}" width="${barW}" height="${bH}"
        rx="7" fill="${b.color}" opacity="0.82"/>
      <text x="${b.x + barW / 2}" y="${Math.max(y - 4, 12)}"
        text-anchor="middle" font-size="9.5" fill="var(--text-muted)"
        font-family="DM Sans,sans-serif" font-weight="600">${pct}%</text>
      <text x="${b.x + barW / 2}" y="${H - 2}"
        text-anchor="middle" font-size="9" fill="var(--text-faint)"
        font-family="DM Sans,sans-serif">${b.label}</text>
    `;
  });

  svg.innerHTML = html;
}

/* ══════════════════════════════════════════════════
   CHAT — ADD MESSAGE TO DOM
   ══════════════════════════════════════════════════ */
function addMessage(role, content, isWelcome = false) {
  // Remove welcome placeholder
  const wm = $("welcomeMsg");
  if (wm) wm.remove();

  const wrap = document.createElement("div");
  wrap.className = `msg-wrap ${role}`;

  /* Avatar */
  const avatar = document.createElement("div");
  avatar.className = "msg-avatar";
  avatar.textContent = role === "user" ? "👤" : "🤖";

  /* Content column */
  const msgContent = document.createElement("div");
  msgContent.className = "msg-content";

  /* Bubble */
  const bubble = document.createElement("div");
  bubble.className = "msg-bubble";

  if (role === "ai") {
    bubble.innerHTML = markdownToHtml(content);
  } else {
    bubble.textContent = content;
  }

  /* Meta row */
  const meta = document.createElement("div");
  meta.className = "msg-meta";

  const timeEl = document.createElement("span");
  timeEl.className = "msg-time";
  timeEl.textContent = nowTime();
  meta.appendChild(timeEl);

  /* Copy button for AI messages */
  if (role === "ai") {
    const copyBtn = document.createElement("button");
    copyBtn.className = "copy-btn";
    copyBtn.innerHTML = "📋 Copy";
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(content);
        copyBtn.textContent = "✅ Copied!";
        setTimeout(() => { copyBtn.innerHTML = "📋 Copy"; }, 1800);
      } catch (_) {
        showToast("Copy failed — please copy manually.");
      }
    });
    meta.appendChild(copyBtn);
  }

  msgContent.appendChild(bubble);
  msgContent.appendChild(meta);
  wrap.appendChild(avatar);
  wrap.appendChild(msgContent);

  $("messages").appendChild(wrap);
  scrollToBottom();
  return { wrap, bubble };
}

/* ── SIMPLE MARKDOWN → HTML ─────────────────────── */
function markdownToHtml(text) {
  return text
    // Bold
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    // Italic
    .replace(/(?<!\*)\*(?!\*)(.*?)(?<!\*)\*(?!\*)/g, "<em>$1</em>")
    // Inline code
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    // Headings h3-h1 → bold paragraph
    .replace(/^#{1,3} (.+)$/gm, "<strong>$1</strong>")
    // Unordered lists
    .replace(/^[\-\*\•] (.+)$/gm, "<li>$1</li>")
    // Wrap consecutive <li> in <ul>
    .replace(/(<li>[\s\S]*?<\/li>)(?=\s*<li>|$)/g, m => m)
    .replace(/((?:<li>.*?<\/li>\n?)+)/g, "<ul>$1</ul>")
    // Double newline → paragraph break
    .replace(/\n\n/g, "</p><p>")
    // Single newline
    .replace(/\n/g, "<br>")
    // Wrap in paragraph if not already a block element
    .replace(/^(?!<[uol]|<li|<\/[uol]|<strong|<br)(.+)/gm,
      (m, p1) => `<p>${p1}</p>`);
}

/* ── TYPING INDICATOR ─────────────────────────────── */
function showTyping() {
  const wrap = document.createElement("div");
  wrap.className = "typing-wrap";
  wrap.id = "typingIndicator";

  const avatar = document.createElement("div");
  avatar.className = "msg-avatar";
  avatar.style.background = "linear-gradient(135deg,#10b981,#059669)";
  avatar.textContent = "🤖";

  const bubble = document.createElement("div");
  bubble.className = "typing-bubble";
  bubble.innerHTML = `<div class="dot"></div><div class="dot"></div><div class="dot"></div>`;

  wrap.appendChild(avatar);
  wrap.appendChild(bubble);
  $("messages").appendChild(wrap);
  scrollToBottom();
}

function removeTyping() {
  const t = $("typingIndicator");
  if (t) t.remove();
}

function scrollToBottom() {
  const el = $("messages");
  el.scrollTop = el.scrollHeight;
}

/* ══════════════════════════════════════════════════
   SEND MESSAGE
   ══════════════════════════════════════════════════ */
async function sendMessage(text) {
  text = text.trim();
  if (!text || isLoading) return;

  isLoading = true;
  $("sendBtn").disabled = true;
  $("chatInput").value = "";
  $("chatInput").style.height = "auto";

  addMessage("user", text);
  messages.push({ role: "user", content: text });

  showTyping();

  try {
    const headers = { "Content-Type": "application/json" };
    const clientKey = getApiKey();
    if (clientKey) headers["X-API-Key"] = clientKey;

    const res = await fetch("/api/chat", {
      method: "POST",
      headers,
      body: JSON.stringify({ profile, messages }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || `Server error ${res.status}`);
    }

    const reply = data.reply;
    messages.push({ role: "assistant", content: reply });

    removeTyping();
    addMessage("ai", reply);

  } catch (err) {
    removeTyping();
    const { wrap, bubble } = addMessage("ai",
      `⚠️ **Something went wrong:** ${err.message}\n\nPlease check your API key or try again.`
    );
    bubble.classList.add("error-bubble");
    // Don't push error to history
    messages.pop(); // remove the user message since we got no reply
  } finally {
    isLoading = false;
    $("sendBtn").disabled = false;
    $("chatInput").focus();
  }
}

/* ══════════════════════════════════════════════════
   UI EVENTS
   ══════════════════════════════════════════════════ */

/* Send button */
$("sendBtn").addEventListener("click", () => sendMessage($("chatInput").value));

/* Enter key (Shift+Enter = new line) */
$("chatInput").addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage($("chatInput").value);
  }
});

/* Auto-resize textarea */
$("chatInput").addEventListener("input", function () {
  this.style.height = "auto";
  this.style.height = Math.min(this.scrollHeight, 160) + "px";
});

/* Quick action buttons */
document.querySelectorAll(".qa-btn").forEach(btn => {
  btn.addEventListener("click", () => sendMessage(btn.dataset.msg));
});

/* New session */
$("newSessionBtn").addEventListener("click", () => {
  messages = [];
  $("messages").innerHTML = `
    <div class="welcome-msg" id="welcomeMsg">
      <span class="welcome-icon">🔄</span>
      <h3>Fresh session started!</h3>
      <p>Your profile is still loaded. Ask me anything about your finances.</p>
    </div>`;
  showToast("✅ New session started!");
});
