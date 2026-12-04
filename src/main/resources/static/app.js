const API_URL = "/api/clients";
const AVATAR_COLORS = ["avatar-pink", "avatar-blue", "avatar-orange", "avatar-green", "avatar-violet"];
const STATUS_INFO = {
  NEW: { label: "New 💙", badge: "badge-new", accent: "#6d8ff0" },
  FOLLOW_UP: { label: "Follow-up 🧡", badge: "badge-follow", accent: "#f49a59" },
  INTERESTED: { label: "Interested 💜", badge: "badge-interested", accent: "#a276e5" },
  DEAL_DONE: { label: "Deal done ✅", badge: "badge-done", accent: "#42bc8d" },
  LOST: { label: "Lost", badge: "badge-lost", accent: "#a6a3ae" }
};
const state = {
  clients: [],
  todayIds: new Set(),
  invoicesByClient: {},
  invoices: [],
  filter: "ALL",
  query: "",
  ascending: true
};
const PROFILE_KEY = "nova.profile";
const SETTINGS_KEY = "nova.settings";
const DEFAULT_PROFILE = {
  name: "Vinni",
  businessName: "Nexora DigiSolutions",
  phone: "",
  email: "",
  whatsapp: "",
  city: "Guntur",
  bio: "",
  photo: ""
};
const DEFAULT_SETTINGS = {
  theme: "violet",
  darkMode: false,
  whatsappMessage: "Hi [Name], This is Vinni from Nova ✨",
  reminderTime: "09:00",
  language: "en"
};
const THEME_NAMES = ["violet", "pink", "blue", "green", "orange"];
let profile = readStored(PROFILE_KEY, DEFAULT_PROFILE);
let settings = readStored(SETTINGS_KEY, DEFAULT_SETTINGS);
const grid = document.querySelector("#client-grid");
const dialog = document.querySelector("#client-dialog");
const form = document.querySelector("#client-form");
const formError = document.querySelector("#form-error");
const invoiceDialog = document.querySelector("#invoice-dialog");
const invoiceForm = document.querySelector("#invoice-form");
const invoiceFormError = document.querySelector("#invoice-form-error");
let invoiceClient = null;
let displayedInvoice = null;

function readStored(key, defaults) {
  try {
    const stored = localStorage.getItem(key);
    return stored ? { ...defaults, ...JSON.parse(stored) } : { ...defaults };
  } catch (error) {
    showToast(`Could not read saved ${key === PROFILE_KEY ? "profile" : "settings"}.`, true);
    return { ...defaults };
  }
}

function saveStored(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    throw new Error("Nova couldn't save this on your device. Check available browser storage and try again.");
  }
}

function persistSettings() {
  saveStored(SETTINGS_KEY, settings);
  applyPreferences();
}

function applyPreferences() {
  const theme = THEME_NAMES.includes(settings.theme) ? settings.theme : "violet";
  document.body.dataset.theme = theme;
  document.body.dataset.mode = settings.darkMode ? "dark" : "light";
  const locale = settings.language === "te" ? "te-IN"
    : settings.language === "hi" ? "hi-IN" : "en-IN";
  document.documentElement.lang = locale;
  document.querySelector("#today-label").textContent = new Intl.DateTimeFormat(locale, {
    weekday: "long", month: "long", day: "numeric"
  }).format(new Date());
  document.querySelectorAll(".theme-swatch").forEach(swatch => {
    const selected = swatch.dataset.theme === theme;
    swatch.classList.toggle("selected", selected);
    swatch.setAttribute("aria-pressed", String(selected));
  });
  document.querySelector("#dark-mode-toggle").checked = settings.darkMode;
  document.querySelector("#whatsapp-message-setting").value = settings.whatsappMessage;
  document.querySelector("#reminder-time-select").value = settings.reminderTime;
  document.querySelector("#language-select").value = settings.language;
}

function applyProfile() {
  for (const [key, value] of Object.entries(profile)) {
    const field = document.querySelector(`#profile-form [name="${key}"]`);
    if (field && key !== "photo") field.value = value || "";
  }
  document.querySelector("#profile-preview-name").textContent = profile.name || "Your name";
  document.querySelector("#profile-preview-business").textContent = profile.businessName || "Your business";
  document.querySelector("#profile-preview-bio").textContent = profile.bio || "Your next great connection starts here. ✨";
  document.querySelector("#profile-preview-city").textContent = profile.city ? `📍 ${profile.city}` : "📍 Add your city";
  document.querySelector("#dropdown-name").textContent = profile.name || "Your profile";
  document.querySelector("#bio-counter").textContent = `${(profile.bio || "").length} / 280`;
  renderProfilePhoto(profile.photo);
}

function renderProfilePhoto(photo) {
  const validPhoto = typeof photo === "string"
    && /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(photo);
  const targets = [
    document.querySelector("#header-profile-photo"),
    document.querySelector("#profile-photo-display")
  ];
  targets.forEach(target => {
    target.innerHTML = validPhoto ? `<img src="${photo}" alt="Your profile photo">` : "V";
  });
}

function renderProfileStats() {
  document.querySelector("#profile-client-count").textContent = state.clients.length;
  document.querySelector("#profile-deal-count").textContent =
    state.clients.filter(client => client.status === "DEAL_DONE").length;
}

document.querySelector("#today-label").textContent = new Intl.DateTimeFormat("en", {
  weekday: "long", month: "long", day: "numeric"
}).format(new Date());
applyPreferences();
applyProfile();

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers }
  });
  if (!response.ok) {
    let message = `Something went wrong (${response.status}). Please try again.`;
    try {
      const problem = await response.json();
      message = problem.detail || problem.message || problem.title || message;
      if (problem.errors) message = Object.values(problem.errors).join(" ");
    } catch {
      // Keep the readable status message when the server does not return JSON.
    }
    throw new Error(message);
  }
  return response.status === 204 ? null : response.json();
}

async function loadClients() {
  try {
    const [clients, today] = await Promise.all([
      request(API_URL),
      request(`${API_URL}/today`)
    ]);
    const invoiceEntries = await Promise.all(clients.map(async client => [
      client.id,
      await request(`${API_URL}/${client.id}/invoices`)
    ]));
    state.clients = clients;
    state.todayIds = new Set(today.map(client => client.id));
    state.invoicesByClient = Object.fromEntries(invoiceEntries);
    state.invoices = invoiceEntries.flatMap(([, invoices]) => invoices);
    render();
  } catch (error) {
    showToast(error.message, true);
    grid.innerHTML = `<div class="empty-state"><span>☁️</span><h3>We couldn't reach your clients</h3><p>${escapeHtml(error.message)}</p><button class="button button-primary" id="retry-button">Try again</button></div>`;
    document.querySelector("#retry-button").addEventListener("click", loadClients);
  }
}

function render() {
  const counts = {
    total: state.clients.length,
    today: state.todayIds.size,
    interested: state.clients.filter(client => client.status === "INTERESTED").length,
    done: state.clients.filter(client => client.status === "DEAL_DONE").length,
    pending: state.clients.reduce((sum, client) => sum + getPendingAmount(client), 0)
  };
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const monthEarning = state.invoices
    .filter(invoice => invoice.invoiceDate.startsWith(monthKey))
    .reduce((sum, invoice) => sum + (Number(invoice.amount) || 0), 0);
  document.querySelector("#total-count").textContent = counts.total;
  document.querySelector("#today-count").textContent = counts.today;
  document.querySelector("#interested-count").textContent = counts.interested;
  document.querySelector("#deal-count").textContent = counts.done;
  document.querySelector("#pending-total").textContent = formatMoney(counts.pending);
  document.querySelector("#month-earning").textContent = formatMoney(monthEarning);
  document.querySelector("#story-today-count").textContent = `${counts.today} due`;
  document.querySelector("#story-pending-count").textContent =
    `${state.clients.filter(client => getPendingAmount(client) > 0).length} clients`;
  document.querySelector("#story-new-count").textContent =
    `${state.clients.filter(client => client.status === "NEW").length} new`;
  renderProfileStats();
  renderTodaysFollowUps();

  const visible = state.clients.filter(client => {
    const matchesFilter = state.filter === "ALL"
      || (state.filter === "TODAY" && state.todayIds.has(client.id))
      || (state.filter === "PENDING_PAYMENT" && getPendingAmount(client) > 0)
      || client.status === state.filter;
    const searchText = `${client.name} ${client.company || ""} ${client.phone} ${client.requirement || ""}`.toLowerCase();
    return matchesFilter && searchText.includes(state.query.toLowerCase());
  }).sort((a, b) => {
    const aToday = state.todayIds.has(a.id) ? 0 : 1;
    const bToday = state.todayIds.has(b.id) ? 0 : 1;
    if (aToday !== bToday) return aToday - bToday;
    const aDate = a.followUp ? new Date(a.followUp).getTime() : Number.MAX_SAFE_INTEGER;
    const bDate = b.followUp ? new Date(b.followUp).getTime() : Number.MAX_SAFE_INTEGER;
    return (aDate - bDate) * (state.ascending ? 1 : -1);
  });
  document.querySelector("#visible-count").textContent = visible.length;
  grid.innerHTML = visible.map((client, index) => clientCard(client, index)).join("");
  grid.classList.toggle("hidden", visible.length === 0);
  document.querySelector("#empty-state").classList.toggle("hidden", visible.length !== 0);
}

function getPendingAmount(client) {
  if (client.pendingAmount !== null && client.pendingAmount !== undefined) {
    return Math.max(0, Number(client.pendingAmount) || 0);
  }
  return Math.max(0, (Number(client.totalAmount) || 0) - (Number(client.paidAmount) || 0));
}

function formatMoney(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
    minimumFractionDigits: 0
  }).format(Number(amount) || 0);
}

function renderTodaysFollowUps() {
  const todayClients = state.clients
    .filter(client => state.todayIds.has(client.id))
    .sort((a, b) => new Date(a.followUp) - new Date(b.followUp));
  document.querySelector("#today-followups-banner-count").textContent = todayClients.length;
  document.querySelector("#today-followups-empty").classList.toggle("hidden", todayClients.length > 0);
  document.querySelector("#today-followup-list").innerHTML = todayClients.map(client =>
    `<button class="today-followup-item" type="button" data-today-id="${client.id}">
      <span class="today-item-bell">🔔</span>
      <span class="today-item-copy"><strong>${escapeHtml(client.name)}</strong><small>${escapeHtml(client.company || "Independent")}</small></span>
      <span class="today-item-time">${escapeHtml(formatFollowUp(client.followUp))}</span>
      <span class="today-item-arrow">↗</span>
    </button>`
  ).join("");
}

function clientCard(client, index) {
  const status = STATUS_INFO[client.status] || STATUS_INFO.NEW;
  const isToday = state.todayIds.has(client.id);
  const avatar = AVATAR_COLORS[stableHash(client.name) % AVATAR_COLORS.length];
  const followUpLabel = client.followUp ? formatFollowUp(client.followUp) : "Not scheduled yet";
  const lastNote = client.notes || client.requirement || "No recent note";
  const totalAmount = Math.max(0, Number(client.totalAmount) || 0);
  const paidAmount = Math.min(totalAmount, Math.max(0, Number(client.paidAmount) || 0));
  const pendingAmount = getPendingAmount(client);
  const paymentComplete = totalAmount > 0 && pendingAmount === 0;
  const paidPercent = totalAmount > 0 ? Math.min(100, paidAmount / totalAmount * 100) : 0;
  const followUpButton = client.status === "DEAL_DONE" || client.status === "LOST"
    ? ""
    : `<button class="action-button action-done" data-action="done" data-id="${client.id}">✓ Done</button>`;
  const paymentButton = pendingAmount > 0 && totalAmount > 0
    ? `<button class="action-button action-paid" data-action="paid" data-id="${client.id}">✓ Mark as paid</button>`
    : "";
  const journeyStage = getJourneyStage(client);
  const journeySteps = ["New", "Talked", "Interested", "Payment", "Done"];
  const timeline = journeySteps.map((label, step) =>
    `<div class="timeline-step${step < journeyStage ? " complete" : ""}${step === journeyStage ? " current" : ""}">
      <span>${step < journeyStage ? "✓" : step + 1}</span><small>${label}</small>
    </div>`
  ).join("");
  const invoices = state.invoicesByClient[client.id] || [];
  const invoiceHistory = invoices.length
    ? invoices.map(invoice =>
      `<button class="invoice-history-item" data-action="view-invoice" data-id="${client.id}" data-invoice-id="${invoice.id}">
        <span>${escapeHtml(invoice.invoiceNumber)}</span><strong>${escapeHtml(formatMoney(invoice.total))}</strong>
      </button>`
    ).join("")
    : '<span class="invoice-empty">No invoices yet</span>';
  const waNumber = client.phone.replace(/\D/g, "");
  const waMessage = (settings.whatsappMessage || DEFAULT_SETTINGS.whatsappMessage)
    .replace(/\[Name\]/gi, client.name);
  return `<article class="client-card chat-card${isToday ? " today-card" : ""}" data-client-id="${client.id}" style="--accent:${status.accent};animation-delay:${Math.min(index * 45, 270)}ms">
    ${isToday ? '<span class="today-ribbon">🔔 FOLLOW-UP TODAY</span>' : ""}
    <div class="card-head chat-row">
      <div class="avatar ${avatar}">${escapeHtml((client.name || "?").trim().charAt(0).toUpperCase())}</div>
      <div class="identity">
        <h3 class="client-name">${escapeHtml(client.name)}</h3>
        <div class="company-name">${escapeHtml(client.company || "Independent")}</div>
        <div class="chat-last-note">${escapeHtml(lastNote)}</div>
      </div>
      <div class="chat-meta"><span class="status-badge ${status.badge}">${status.label}</span><small>${escapeHtml(followUpLabel)}</small></div>
    </div>
    <div class="card-actions">
      <a class="action-button action-whatsapp" href="https://wa.me/${encodeURIComponent(waNumber)}?text=${encodeURIComponent(waMessage)}" target="_blank" rel="noopener noreferrer">◉ WhatsApp</a>
      <a class="action-button action-call" href="tel:${encodeURIComponent(client.phone)}">↗ Call</a>
      <button class="action-button action-edit" data-action="edit" data-id="${client.id}">✎ Edit</button>
      <button class="action-button action-delete" data-action="delete" data-id="${client.id}">× Delete</button>
      ${followUpButton}
    </div>
    <details class="client-details">
      <summary>Project, payment &amp; invoices <span>${paymentComplete ? "✓ Paid" : pendingAmount > 0 ? `Pending ${escapeHtml(formatMoney(pendingAmount))}` : "View details"}</span></summary>
      <div class="client-detail">
        <div class="requirement">${escapeHtml(client.requirement || "No requirement added yet")}</div>
        <div class="detail-line"><span>☎ ${escapeHtml(client.phone)}</span>${client.budget ? `<span>✦ ${escapeHtml(client.budget)}</span>` : ""}</div>
      </div>
      <div class="follow-pill">${isToday ? "🔔" : "◷"} ${escapeHtml(followUpLabel)}</div>
      <section class="payment-tracker${paymentComplete ? " payment-complete" : ""}" aria-label="Payment tracker for ${escapeHtml(client.name)}">
        <div class="payment-tracker-heading"><strong>Payment tracker</strong><span>${totalAmount > 0 ? `${Math.round(paidPercent)}% paid` : "Add payment amounts"}</span></div>
        <div class="payment-progress-track"><span class="payment-progress-bar${paymentComplete ? " complete" : ""}" style="width:${paidPercent}%"></span></div>
        <div class="payment-amounts">
          <span><small>Total</small><strong>${escapeHtml(formatMoney(totalAmount))}</strong></span>
          <span><small>Paid</small><strong>${escapeHtml(formatMoney(paidAmount))}</strong></span>
          <span class="payment-pending"><small>Pending</small><strong>${escapeHtml(formatMoney(pendingAmount))}</strong></span>
        </div>
        ${paymentComplete ? '<span class="paid-status">✓ Fully paid</span>' : paymentButton}
      </section>
      <section class="client-timeline" aria-label="Client journey">
        <div class="client-timeline-heading"><strong>Client journey</strong><span>5 steps</span></div>
        <div class="timeline-steps">${timeline}</div>
      </section>
      <section class="client-invoices" aria-label="Invoice history">
        <div class="invoice-history-heading"><strong>Invoice history</strong><span>${invoices.length}</span></div>
        <div class="invoice-history-list">${invoiceHistory}</div>
        <button class="button generate-invoice-button" data-action="invoice" data-id="${client.id}">＋ Generate invoice</button>
      </section>
    </details>
  </article>`;
}

function getJourneyStage(client) {
  if (client.status === "DEAL_DONE") return 4;
  if ((Number(client.paidAmount) || 0) > 0) return 3;
  if (client.status === "INTERESTED") return 2;
  if (client.status === "FOLLOW_UP") return 1;
  return 0;
}

function stableHash(value) {
  return Array.from(value || "").reduce((hash, character) => (hash * 31 + character.charCodeAt(0)) >>> 0, 0);
}

function formatFollowUp(value) {
  const date = new Date(value);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const days = Math.round((target - today) / 86400000);
  const dayLabel = days === 0 ? "Today" : days === 1 ? "Tomorrow" : days === -1 ? "Yesterday"
    : new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date);
  return `${dayLabel} • ${new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(date)}`;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function openDialog(client) {
  form.reset();
  formError.classList.add("hidden");
  formError.textContent = "";
  document.querySelector("#dialog-title").innerHTML = client
    ? "Let’s make an <span>update</span>"
    : "Add your next <span>favorite</span> client";
  if (client) {
    for (const [key, value] of Object.entries(client)) {
      const field = form.elements.namedItem(key);
      if (!field) continue;
      if (key === "status") {
        const radio = form.querySelector(`input[name="status"][value="${CSS.escape(value)}"]`);
        if (radio) radio.checked = true;
      } else if (key === "followUp" && value) {
        field.value = value.slice(0, 16);
      } else if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) {
        field.value = value ?? "";
      }
    }
  } else {
    form.querySelector('input[name="status"][value="NEW"]').checked = true;
  }
  updatePendingAmountPreview();
  dialog.showModal();
  form.elements.namedItem("name").focus();
}

function updatePendingAmountPreview() {
  const totalField = form.elements.namedItem("totalAmount");
  const paidField = form.elements.namedItem("paidAmount");
  const total = Number(totalField.value) || 0;
  const paid = Number(paidField.value) || 0;
  if (total > 0) paidField.max = String(total);
  else paidField.removeAttribute("max");
  paidField.setCustomValidity(paid > 0 && total === 0
    ? "Enter a total amount before adding a payment."
    : paid > total ? "Paid amount cannot exceed the total amount." : "");
  document.querySelector("#pending-amount-preview").textContent = formatMoney(Math.max(0, total - paid));
}

function updateInvoicePreview() {
  const amount = Number(invoiceForm.elements.namedItem("amount").value) || 0;
  const gstRate = Number(invoiceForm.elements.namedItem("gstRate").value) || 0;
  document.querySelector("#invoice-total-preview").textContent =
    formatMoney(amount + amount * gstRate / 100);
}

function openInvoiceForm(client) {
  invoiceClient = client;
  displayedInvoice = null;
  invoiceForm.reset();
  invoiceForm.elements.namedItem("serviceName").value = client.requirement || "Professional services";
  invoiceForm.elements.namedItem("amount").value =
    getPendingAmount(client) || Number(client.totalAmount) || "";
  invoiceFormError.classList.add("hidden");
  invoiceFormError.textContent = "";
  document.querySelector("#invoice-dialog-title").textContent = `Invoice for ${client.name}`;
  invoiceForm.classList.remove("hidden");
  document.querySelector("#invoice-document").classList.add("hidden");
  updateInvoicePreview();
  invoiceDialog.showModal();
}

function displayInvoice(invoice, client) {
  invoiceClient = client;
  displayedInvoice = invoice;
  document.querySelector("#invoice-dialog-title").textContent = `Invoice ${invoice.invoiceNumber}`;
  document.querySelector("#invoice-number").textContent = invoice.invoiceNumber;
  document.querySelector("#invoice-date").textContent = new Intl.DateTimeFormat(
    document.documentElement.lang || "en-IN",
    { year: "numeric", month: "long", day: "numeric" }
  ).format(new Date(`${invoice.invoiceDate}T00:00:00`));
  document.querySelector("#invoice-client-name").textContent = invoice.clientName;
  document.querySelector("#invoice-service-name").textContent = invoice.serviceName;
  document.querySelector("#invoice-amount").textContent = formatMoney(invoice.amount);
  document.querySelector("#invoice-gst-rate").textContent =
    Number(invoice.gstRate).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  document.querySelector("#invoice-gst-amount").textContent = formatMoney(invoice.gstAmount);
  document.querySelector("#invoice-total").textContent = formatMoney(invoice.total);
  invoiceForm.classList.add("hidden");
  document.querySelector("#invoice-document").classList.remove("hidden");
  if (!invoiceDialog.open) invoiceDialog.showModal();
}

function clientRequestBody(client, overrides = {}) {
  return {
    name: client.name,
    phone: client.phone,
    company: client.company,
    requirement: client.requirement,
    budget: client.budget,
    totalAmount: client.totalAmount,
    paidAmount: client.paidAmount,
    source: client.source,
    status: client.status,
    followUp: client.followUp,
    notes: client.notes,
    ...overrides
  };
}

function navigateToView(viewName) {
  const knownViews = ["dashboard", "profile", "settings"];
  const selectedView = knownViews.includes(viewName) ? viewName : "dashboard";
  knownViews.forEach(name => {
    document.querySelector(`#${name}-view`).classList.toggle("hidden", name !== selectedView);
  });
  const activeNavigation = selectedView === "dashboard" ? "bottom-nav-home" : "bottom-nav-profile";
  setBottomNavigationActive(activeNavigation);
  document.querySelector("#profile-dropdown").classList.add("hidden");
  document.querySelector("#profile-menu-button").setAttribute("aria-expanded", "false");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setBottomNavigationActive(activeId) {
  document.querySelectorAll(".bottom-nav-item").forEach(button => {
    const active = button.id === activeId;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
}

function showClients(filter = state.filter) {
  navigateToView("dashboard");
  state.filter = filter;
  document.querySelectorAll(".filter-chip").forEach(chip => {
    chip.classList.toggle("active", chip.dataset.filter === filter);
  });
  render();
  setBottomNavigationActive("bottom-nav-clients");
  document.querySelector("#clients-section").scrollIntoView({ behavior: "smooth", block: "start" });
}

function showToast(message, isError = false) {
  const toast = document.createElement("div");
  toast.className = `toast${isError ? " toast-error" : ""}`;
  toast.textContent = message;
  document.querySelector("#toast-region").append(toast);
  window.setTimeout(() => toast.remove(), 3400);
}

function celebrate() {
  const colors = ["#f27b92", "#9d70e8", "#ffba5e", "#43c998", "#64a1f4"];
  for (let i = 0; i < 38; i += 1) {
    const piece = document.createElement("i");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}vw`;
    piece.style.background = colors[i % colors.length];
    piece.style.borderRadius = i % 2 ? "50%" : "2px";
    piece.style.setProperty("--drift", `${Math.random() * 180 - 90}px`);
    piece.style.animationDelay = `${Math.random() * .45}s`;
    document.body.append(piece);
    window.setTimeout(() => piece.remove(), 2400);
  }
}

document.querySelector("#add-client-button").addEventListener("click", () => openDialog());
document.querySelector("#mobile-add-button").addEventListener("click", () => openDialog());
document.querySelector("#empty-add-button").addEventListener("click", () => openDialog());
document.querySelector("#close-dialog").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => {
  if (event.target === dialog) dialog.close();
});
document.querySelector("#search-input").addEventListener("input", event => {
  state.query = event.target.value.trim();
  if (state.query && document.querySelector("#dashboard-view").classList.contains("hidden")) {
    navigateToView("dashboard");
  }
  if (state.query) setBottomNavigationActive("bottom-nav-clients");
  render();
});
document.querySelector("#search-input").addEventListener("keydown", event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    event.currentTarget.focus();
  }
  if (event.key === "Escape") {
    event.currentTarget.value = "";
    state.query = "";
    render();
  }
});
document.querySelectorAll(".filter-chip").forEach(button => button.addEventListener("click", () => {
  state.filter = button.dataset.filter;
  document.querySelectorAll(".filter-chip").forEach(chip => chip.classList.toggle("active", chip === button));
  render();
  setBottomNavigationActive("bottom-nav-clients");
}));
document.querySelectorAll("[data-story-filter]").forEach(button => {
  button.addEventListener("click", () => showClients(button.dataset.storyFilter));
});
document.querySelector("#story-add-client").addEventListener("click", () => openDialog());
document.querySelector("#bottom-nav-home").addEventListener("click", () => navigateToView("dashboard"));
document.querySelector("#bottom-nav-clients").addEventListener("click", () => showClients("ALL"));
document.querySelector("#bottom-nav-add").addEventListener("click", () => openDialog());
document.querySelector("#bottom-nav-profile").addEventListener("click", () => navigateToView("profile"));
document.querySelector("#sort-button").addEventListener("click", () => {
  state.ascending = !state.ascending;
  document.querySelector("#sort-button").innerHTML = `${state.ascending ? "↑" : "↓"} Next follow-up <span>⌄</span>`;
  render();
});

document.querySelector("#profile-menu-button").addEventListener("click", () => {
  const dropdown = document.querySelector("#profile-dropdown");
  const opening = dropdown.classList.contains("hidden");
  dropdown.classList.toggle("hidden", !opening);
  document.querySelector("#profile-menu-button").setAttribute("aria-expanded", String(opening));
});
document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => {
  navigateToView(button.dataset.view);
}));
document.addEventListener("click", event => {
  if (!event.target.closest(".profile-menu-wrap")) {
    document.querySelector("#profile-dropdown").classList.add("hidden");
    document.querySelector("#profile-menu-button").setAttribute("aria-expanded", "false");
  }
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    document.querySelector("#profile-dropdown").classList.add("hidden");
    document.querySelector("#profile-menu-button").setAttribute("aria-expanded", "false");
  }
});
document.querySelector("#logout-button").addEventListener("click", () => {
  navigateToView("dashboard");
  showToast("Nova has no sign-in session yet, so your local profile and clients stay right here.");
});

document.querySelectorAll(".theme-swatch").forEach(button => button.addEventListener("click", () => {
  settings.theme = button.dataset.theme;
  persistSettings();
  showToast(`${button.getAttribute("aria-label").replace(" theme", "")} theme saved ✨`);
}));
document.querySelector("#dark-mode-toggle").addEventListener("change", event => {
  settings.darkMode = event.target.checked;
  persistSettings();
  showToast(`Dark mode ${settings.darkMode ? "on" : "off"} ✨`);
});
document.querySelector("#reminder-time-select").addEventListener("change", event => {
  settings.reminderTime = event.target.value;
  persistSettings();
  showToast("Your reminder time is saved ✨");
});
document.querySelector("#language-select").addEventListener("change", event => {
  settings.language = event.target.value;
  persistSettings();
  showToast("Your language preference is saved ✨");
});
form.elements.namedItem("totalAmount").addEventListener("input", updatePendingAmountPreview);
form.elements.namedItem("paidAmount").addEventListener("input", updatePendingAmountPreview);
document.querySelector("#whatsapp-message-setting").addEventListener("change", event => {
  settings.whatsappMessage = event.target.value.trim() || DEFAULT_SETTINGS.whatsappMessage;
  persistSettings();
  event.target.value = settings.whatsappMessage;
  showToast("Your WhatsApp message is saved ✨");
});

document.querySelector("#profile-form").addEventListener("submit", event => {
  event.preventDefault();
  const error = document.querySelector("#profile-error");
  const formData = new FormData(event.currentTarget);
  const updatedProfile = { ...profile };
  for (const key of ["name", "businessName", "phone", "email", "whatsapp", "city", "bio"]) {
    updatedProfile[key] = String(formData.get(key) || "").trim();
  }
  try {
    saveStored(PROFILE_KEY, updatedProfile);
    profile = updatedProfile;
    applyProfile();
    error.classList.add("hidden");
    showToast("Your profile looks lovely ✨");
  } catch (saveError) {
    error.textContent = saveError.message;
    error.classList.remove("hidden");
  }
});
document.querySelector("#profile-form [name=\"bio\"]").addEventListener("input", event => {
  document.querySelector("#bio-counter").textContent = `${event.target.value.length} / 280`;
});
document.querySelector("#profile-photo-input").addEventListener("change", event => {
  const file = event.target.files[0];
  if (!file) return;
  if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type)) {
    showToast("Choose a PNG, JPEG, WebP or GIF photo.", true);
    event.target.value = "";
    return;
  }
  if (file.size > 1024 * 1024) {
    showToast("Choose a photo smaller than 1 MB so it fits in local storage.", true);
    event.target.value = "";
    return;
  }
  const reader = new FileReader();
  reader.addEventListener("load", () => {
    try {
      const updatedProfile = { ...profile, photo: String(reader.result) };
      saveStored(PROFILE_KEY, updatedProfile);
      profile = updatedProfile;
      renderProfilePhoto(profile.photo);
      showToast("Your new profile photo is saved ✨");
    } catch (error) {
      showToast(error.message, true);
    }
  });
  reader.addEventListener("error", () => showToast("Nova couldn't read that photo. Please try another.", true));
  reader.readAsDataURL(file);
});

function csvCell(value) {
  let text = String(value ?? "");
  if (/^[\t\r ]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function downloadFile(filename, content, mimeType) {
  const file = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function exportClients(format) {
  try {
    const clients = await request(API_URL);
    const columns = [
      ["Name", "name"], ["Phone", "phone"], ["Company", "company"],
      ["Requirement", "requirement"], ["Budget", "budget"], ["Source", "source"],
      ["Total amount", "totalAmount"], ["Paid amount", "paidAmount"], ["Pending amount", "pendingAmount"],
      ["Status", "status"], ["Next follow-up", "followUp"], ["Notes", "notes"]
    ];
    const rows = [columns.map(([label]) => label), ...clients.map(client =>
      columns.map(([, key]) => key === "followUp" && client[key]
        ? new Date(client[key]).toLocaleString()
        : String(client[key] ?? ""))
    )];
    if (format === "csv") {
      const csv = `\uFEFF${rows.map(row => row.map(csvCell).join(",")).join("\r\n")}`;
      downloadFile("nova-clients.csv", csv, "text/csv;charset=utf-8");
    } else {
      const escapeXml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;"
      })[character]);
      const spreadsheetRows = rows.map(row =>
        `<Row>${row.map(value => `<Cell><Data ss:Type="String">${escapeXml(value)}</Data></Cell>`).join("")}</Row>`
      ).join("");
      const workbook = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Nova Clients"><Table>${spreadsheetRows}</Table></Worksheet></Workbook>`;
      downloadFile("nova-clients.xls", workbook, "application/vnd.ms-excel;charset=utf-8");
    }
    showToast(`${clients.length} client${clients.length === 1 ? "" : "s"} exported ✨`);
  } catch (error) {
    showToast(error.message, true);
  }
}

document.querySelector("#export-csv-button").addEventListener("click", () => exportClients("csv"));
document.querySelector("#export-excel-button").addEventListener("click", () => exportClients("excel"));
document.querySelector("#delete-all-clients-button").addEventListener("click", async () => {
  if (!window.confirm("Delete every client from Nova? This cannot be undone. Export a backup first if you need one.")) return;
  try {
    await request(API_URL, { method: "DELETE" });
    state.filter = "ALL";
    document.querySelectorAll(".filter-chip").forEach(chip => {
      chip.classList.toggle("active", chip.dataset.filter === "ALL");
    });
    await loadClients();
    showToast("All clients have been deleted.");
  } catch (error) {
    showToast(error.message, true);
  }
});

invoiceForm.elements.namedItem("amount").addEventListener("input", updateInvoicePreview);
invoiceForm.elements.namedItem("gstRate").addEventListener("input", updateInvoicePreview);
document.querySelector("#close-invoice-dialog").addEventListener("click", () => invoiceDialog.close());
invoiceDialog.addEventListener("click", event => {
  if (event.target === invoiceDialog) invoiceDialog.close();
});
invoiceForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!invoiceClient) return;
  invoiceFormError.classList.add("hidden");
  const requestBody = {
    serviceName: invoiceForm.elements.namedItem("serviceName").value.trim(),
    amount: Number(invoiceForm.elements.namedItem("amount").value),
    gstRate: Number(invoiceForm.elements.namedItem("gstRate").value)
  };
  try {
    const invoice = await request(`${API_URL}/${invoiceClient.id}/invoices`, {
      method: "POST",
      body: JSON.stringify(requestBody)
    });
    const client = invoiceClient;
    await loadClients();
    displayInvoice(invoice, client);
    showToast(`${invoice.invoiceNumber} is ready ✨`);
  } catch (error) {
    invoiceFormError.textContent = error.message;
    invoiceFormError.classList.remove("hidden");
  }
});
document.querySelector("#download-invoice-button").addEventListener("click", () => {
  if (!displayedInvoice) return;
  const invoice = displayedInvoice;
  const safeText = value => String(value ?? "")
    .normalize("NFKD")
    .replace(/[^\x20-\x7E]/g, "?")
    .replace(/([\\()])/g, "\\$1")
    .slice(0, 100);
  const text = (value, x, y, size, color = "0.22 0.20 0.29") =>
    `BT ${color} rg /F1 ${size} Tf ${x} ${y} Td (${safeText(value)}) Tj ET\n`;
  const invoiceDate = new Intl.DateTimeFormat("en-IN", {
    year: "numeric", month: "long", day: "numeric"
  }).format(new Date(`${invoice.invoiceDate}T00:00:00`));
  const commands = [
    "0.44 0.31 0.82 rg 50 746 38 38 re f\n",
    "BT 1 1 1 rg /F1 22 Tf 59 757 Td (N) Tj ET\n",
    text("Nexora DigiSolutions", 102, 767, 17, "0.22 0.18 0.35"),
    text("INVOICE", 420, 777, 9, "0.47 0.43 0.54"),
    text(invoice.invoiceNumber, 420, 758, 13, "0.44 0.31 0.82"),
    "0.84 0.81 0.89 RG 50 728 m 545 728 l S\n",
    text("Invoice date", 50, 694, 9, "0.48 0.45 0.54"),
    text(invoiceDate, 50, 676, 11),
    text("Billed to", 310, 694, 9, "0.48 0.45 0.54"),
    text(invoice.clientName, 310, 676, 11),
    text("Service", 50, 620, 9, "0.48 0.45 0.54"),
    text(invoice.serviceName, 50, 599, 11),
    text("Amount", 50, 553, 10, "0.48 0.45 0.54"),
    text(`Rs. ${formatMoney(invoice.amount).replace(/[^\x20-\x7E]/g, "")}`, 420, 553, 10),
    text(`GST (${invoice.gstRate}%)`, 50, 529, 10, "0.48 0.45 0.54"),
    text(`Rs. ${formatMoney(invoice.gstAmount).replace(/[^\x20-\x7E]/g, "")}`, 420, 529, 10),
    "0.91 0.89 0.95 rg 50 490 495 1 re f\n",
    text("TOTAL DUE", 50, 463, 11, "0.28 0.23 0.39"),
    text(`Rs. ${formatMoney(invoice.total).replace(/[^\x20-\x7E]/g, "")}`, 420, 463, 15, "0.44 0.31 0.82"),
    text("Thank you for choosing Nexora DigiSolutions.", 50, 410, 10, "0.48 0.45 0.54")
  ].join("");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${commands.length} >>\nstream\n${commands}endstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach(offset => {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  downloadFile(`${invoice.invoiceNumber}.pdf`, pdf, "application/pdf");
});
document.querySelector("#send-invoice-whatsapp").addEventListener("click", () => {
  if (!displayedInvoice || !invoiceClient) return;
  const phone = invoiceClient.phone.replace(/\D/g, "");
  const message = `Hi ${invoiceClient.name}, your invoice ${displayedInvoice.invoiceNumber} for ${displayedInvoice.serviceName} is ready. Total: ${formatMoney(displayedInvoice.total)} (including GST). Thank you for choosing Nexora DigiSolutions ✨`;
  window.open(`https://wa.me/${encodeURIComponent(phone)}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
});

grid.addEventListener("click", async event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const client = state.clients.find(item => item.id === Number(button.dataset.id));
  if (!client) return;
  try {
    if (button.dataset.action === "edit") openDialog(client);
    if (button.dataset.action === "invoice") {
      openInvoiceForm(client);
      return;
    }
    if (button.dataset.action === "view-invoice") {
      const invoice = (state.invoicesByClient[client.id] || [])
        .find(item => item.id === Number(button.dataset.invoiceId));
      if (invoice) displayInvoice(invoice, client);
      return;
    }
    if (button.dataset.action === "delete") {
      if (!window.confirm(`Remove ${client.name} from your client circle?`)) return;
      await request(`${API_URL}/${client.id}`, { method: "DELETE" });
      showToast(`${client.name} has been removed.`);
      await loadClients();
    }
    if (button.dataset.action === "done") {
      await request(`${API_URL}/${client.id}`, {
        method: "PUT",
        body: JSON.stringify(clientRequestBody(client, { status: "DEAL_DONE" }))
      });
      celebrate();
      showToast(`A little celebration for ${client.name}'s deal! 🎉`);
      await loadClients();
    }
    if (button.dataset.action === "paid") {
      await request(`${API_URL}/${client.id}`, {
        method: "PUT",
        body: JSON.stringify(clientRequestBody(client, { paidAmount: client.totalAmount }))
      });
      showToast(`${client.name}'s payment is marked as paid ✨`);
      await loadClients();
    }
  } catch (error) {
    showToast(error.message, true);
  }
});

document.querySelector("#today-followup-list").addEventListener("click", event => {
  const item = event.target.closest("[data-today-id]");
  if (!item) return;
  const clientCard = document.querySelector(`[data-client-id="${item.dataset.todayId}"]`);
  if (clientCard) {
    clientCard.scrollIntoView({ behavior: "smooth", block: "center" });
    clientCard.classList.add("card-highlight");
    window.setTimeout(() => clientCard.classList.remove("card-highlight"), 1800);
  }
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  formError.classList.add("hidden");
  const data = Object.fromEntries(new FormData(form).entries());
  const id = data.id;
  delete data.id;
  data.followUp = data.followUp ? `${data.followUp}:00` : null;
  data.totalAmount = data.totalAmount === "" ? null : Number(data.totalAmount);
  data.paidAmount = data.paidAmount === "" ? null : Number(data.paidAmount);
  try {
    await request(id ? `${API_URL}/${id}` : API_URL, {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(data)
    });
    dialog.close();
    showToast(id ? "Your client details are looking fresh! ✨" : "A new connection — how exciting! ✨");
    await loadClients();
  } catch (error) {
    formError.textContent = error.message;
    formError.classList.remove("hidden");
  }
});

loadClients();
