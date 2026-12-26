const state = {
  holdings: [],
  summary: {},
  market: [],
  transactions: [],
  charts: {},
};

const SECTION_META = {
  dashboard: ["Dashboard", "Overview of your simulated Indian stock portfolio"],
  portfolio: ["Portfolio Management", "Add, edit, search, sort, and manage your stock holdings"],
  simulator: ["Market Simulator", "Simulate Indian stock market price movements (educational data)"],
  analytics: ["Interactive Analytics", "Visual breakdown of allocation, values, and profit/loss"],
  transactions: ["Transaction History", "Audit log of every addition, edit, and deletion"],
  reports: ["Portfolio Reports", "Export CSV/TXT reports or print a clean summary"],
  help: ["Help & How to Use", "Step-by-step guide to using InvestTrack"],
  about: ["About Project", "CodeAlpha Python Programming Internship – Task 2"],
};

const COLORS = [
  "#10b981", "#0b1f3a", "#2563eb", "#f59e0b",
  "#8b5cf6", "#06b6d4", "#ec4899", "#ef4444",
];

function formatINR(value) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

function formatSignedINR(value) {
  const num = Number(value) || 0;
  const sign = num > 0 ? "+" : "";
  return `${sign}${formatINR(num)}`;
}

function showToast(message, type = "success") {
  const container = document.getElementById("toastContainer");
  const el = document.createElement("div");
  el.className = `toast ${type === "error" ? "error" : ""}`;
  el.innerHTML = `<i class="fa-solid ${type === "error" ? "fa-circle-exclamation" : "fa-circle-check"}"></i><span>${message}</span>`;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

function switchSection(section) {
  document.querySelectorAll(".nav-item").forEach((b) => {
    b.classList.toggle("active", b.dataset.section === section);
  });
  document.querySelectorAll(".section").forEach((s) => {
    s.classList.toggle("active", s.id === `section-${section}`);
  });
  const meta = SECTION_META[section] || SECTION_META.dashboard;
  document.getElementById("pageTitle").textContent = meta[0];
  document.getElementById("pageSubtitle").textContent = meta[1];
  document.getElementById("sidebar").classList.remove("open");

  if (section === "analytics") renderAnalyticsCharts();
  if (section === "transactions") fetchTransactions();
}

async function fetchPortfolio() {
  const res = await fetch("/api/portfolio");
  const data = await res.json();
  state.holdings = data.holdings || [];
  state.summary = data.summary || {};
  state.market = data.market || [];
  renderAll();
}

async function fetchTransactions() {
  const res = await fetch("/api/transactions");
  const data = await res.json();
  state.transactions = data.transactions || [];
  renderTransactions();
}

function renderAll() {
  renderKPIs();
  renderDashboardTable();
  renderPortfolioTable();
  renderMarketGrid();
  renderReport();
  renderStockSelect();
  renderDashboardCharts();
  renderAnalyticsCharts();
}

function renderKPIs() {
  const s = state.summary;
  document.getElementById("kpiInvested").textContent = formatINR(s.total_invested || 0);
  document.getElementById("kpiCurrent").textContent = formatINR(s.total_current || 0);

  const pnlEl = document.getElementById("kpiPnl");
  const pnl = Number(s.total_pnl || 0);
  pnlEl.textContent = formatSignedINR(pnl);
  pnlEl.className = `kpi-value ${pnl >= 0 ? "profit" : "loss"}`;

  const pnlIcon = document.getElementById("kpiPnlIcon");
  pnlIcon.className = `kpi-icon ${pnl >= 0 ? "profit" : "loss"}`;
  pnlIcon.innerHTML = `<i class="fa-solid ${pnl >= 0 ? "fa-arrow-trend-up" : "fa-arrow-trend-down"}"></i>`;

  const retEl = document.getElementById("kpiReturn");
  const ret = Number(s.overall_return_pct || 0);
  retEl.textContent = `${ret >= 0 ? "+" : ""}${ret.toFixed(2)}%`;
  retEl.className = `kpi-value ${ret >= 0 ? "profit" : "loss"}`;

  document.getElementById("kpiHoldingsFoot").textContent = `${s.total_holdings || 0} stock holding${s.total_holdings === 1 ? "" : "s"}`;
}

function renderDashboardTable() {
  const tbody = document.getElementById("dashboardTableBody");
  if (!state.holdings.length) {
    tbody.innerHTML = `<tr><td colspan="8" class="empty-cell">No holdings yet. Add a stock or click <strong>Demo Data</strong>.</td></tr>`;
    return;
  }
  tbody.innerHTML = state.holdings.slice(0, 6).map((h) => `
    <tr>
      <td class="stock-cell"><strong>${h.symbol}</strong><small>${h.name}</small></td>
      <td>${h.quantity}</td>
      <td>${formatINR(h.buy_price)}</td>
      <td>${formatINR(h.current_price)}</td>
      <td>${formatINR(h.invested_value)}</td>
      <td>${formatINR(h.current_value)}</td>
      <td class="${h.pnl >= 0 ? "profit" : "loss"}">${formatSignedINR(h.pnl)}</td>
      <td class="${h.return_pct >= 0 ? "profit" : "loss"}">${h.return_pct >= 0 ? "+" : ""}${h.return_pct.toFixed(2)}%</td>
    </tr>
  `).join("");
}

function renderPortfolioTable() {
  const q = document.getElementById("portfolioSearch").value.trim().toLowerCase();
  const filter = document.getElementById("portfolioFilter").value;
  const sort = document.getElementById("portfolioSort").value;

  let list = [...state.holdings];
  if (q) {
    list = list.filter((h) => h.symbol.toLowerCase().includes(q) || h.name.toLowerCase().includes(q));
  }
  if (filter === "profit") list = list.filter((h) => h.pnl >= 0);
  if (filter === "loss") list = list.filter((h) => h.pnl < 0);

  if (sort === "pnl_desc") list.sort((a, b) => b.pnl - a.pnl);
  if (sort === "pnl_asc") list.sort((a, b) => a.pnl - b.pnl);
  if (sort === "value_desc") list.sort((a, b) => b.current_value - a.current_value);
  if (sort === "return_desc") list.sort((a, b) => b.return_pct - a.return_pct);
  if (sort === "name_asc") list.sort((a, b) => a.symbol.localeCompare(b.symbol));

  const tbody = document.getElementById("portfolioTableBody");
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="10" class="empty-cell">No matching stock holdings found.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map((h) => `
    <tr>
      <td class="stock-cell"><strong>${h.symbol}</strong><small>${h.name}</small></td>
      <td>${h.sector}</td>
      <td>${h.quantity}</td>
      <td>${formatINR(h.buy_price)}</td>
      <td>${formatINR(h.current_price)}</td>
      <td>${formatINR(h.invested_value)}</td>
      <td>${formatINR(h.current_value)}</td>
      <td class="${h.pnl >= 0 ? "profit" : "loss"}">${formatSignedINR(h.pnl)}</td>
      <td class="${h.return_pct >= 0 ? "profit" : "loss"}">${h.return_pct >= 0 ? "+" : ""}${h.return_pct.toFixed(2)}%</td>
      <td>
        <div class="row-actions">
          <button class="row-btn edit" title="Edit" onclick="openEditModal(${h.id})"><i class="fa-solid fa-pen"></i></button>
          <button class="row-btn del" title="Delete" onclick="deleteHolding(${h.id}, '${h.symbol}')"><i class="fa-solid fa-trash"></i></button>
        </div>
      </td>
    </tr>
  `).join("");
}

function renderMarketGrid() {
  const grid = document.getElementById("marketGrid");
  grid.innerHTML = state.market.map((m) => {
    const up = m.change >= 0;
    return `
      <div class="stock-card">
        <div class="stock-card-top">
          <span class="stock-symbol">${m.symbol}</span>
          <span class="stock-sector">${m.sector}</span>
        </div>
        <div class="stock-name">${m.name}</div>
        <div class="stock-price">${formatINR(m.price)}</div>
        <div class="stock-change ${up ? "profit" : "loss"}">
          <i class="fa-solid ${up ? "fa-caret-up" : "fa-caret-down"}"></i>
          ${m.change >= 0 ? "+" : ""}${m.change.toFixed(2)} (${m.change_pct >= 0 ? "+" : ""}${m.change_pct.toFixed(2)}%)
        </div>
        <button class="btn btn-outline btn-sm" style="width:100%" onclick="openAddModalFor('${m.symbol}')">
          <i class="fa-solid fa-plus"></i> Add to Portfolio
        </button>
      </div>
    `;
  }).join("");
}

function renderReport() {
  const s = state.summary;
  document.getElementById("repInvested").textContent = formatINR(s.total_invested || 0);
  document.getElementById("repCurrent").textContent = formatINR(s.total_current || 0);
  const pnlEl = document.getElementById("repPnl");
  pnlEl.textContent = formatSignedINR(s.total_pnl || 0);
  pnlEl.className = (s.total_pnl || 0) >= 0 ? "profit" : "loss";
  const retEl = document.getElementById("repReturn");
  const ret = Number(s.overall_return_pct || 0);
  retEl.textContent = `${ret >= 0 ? "+" : ""}${ret.toFixed(2)}%`;
  retEl.className = ret >= 0 ? "profit" : "loss";

  const tbody = document.getElementById("reportTableBody");
  if (!state.holdings.length) {
    tbody.innerHTML = `<tr><td colspan="9" class="empty-cell">No holdings to report.</td></tr>`;
    return;
  }
  tbody.innerHTML = state.holdings.map((h) => `
    <tr>
      <td><strong>${h.symbol}</strong></td>
      <td>${h.name}</td>
      <td>${h.quantity}</td>
      <td>${formatINR(h.buy_price)}</td>
      <td>${formatINR(h.current_price)}</td>
      <td>${formatINR(h.invested_value)}</td>
      <td>${formatINR(h.current_value)}</td>
      <td class="${h.pnl >= 0 ? "profit" : "loss"}">${formatSignedINR(h.pnl)}</td>
      <td class="${h.return_pct >= 0 ? "profit" : "loss"}">${h.return_pct >= 0 ? "+" : ""}${h.return_pct.toFixed(2)}%</td>
    </tr>
  `).join("");
}

function renderTransactions() {
  const q = document.getElementById("txSearch").value.trim().toLowerCase();
  const filter = document.getElementById("txFilter").value;
  let list = [...state.transactions];
  if (filter !== "all") list = list.filter((t) => t.action === filter);
  if (q) {
    list = list.filter((t) =>
      t.symbol.toLowerCase().includes(q) ||
      t.name.toLowerCase().includes(q) ||
      t.details.toLowerCase().includes(q)
    );
  }
  document.getElementById("txCountBadge").textContent = `${list.length} record${list.length === 1 ? "" : "s"}`;
  const tbody = document.getElementById("txTableBody");
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty-cell">No transactions match your filter.</td></tr>`;
    return;
  }
  tbody.innerHTML = list.map((t) => `
    <tr>
      <td>${t.timestamp}</td>
      <td><span class="action-tag ${t.action}">${t.action}</span></td>
      <td class="stock-cell"><strong>${t.symbol}</strong><small>${t.name}</small></td>
      <td>${t.quantity}</td>
      <td>${formatINR(t.price)}</td>
      <td>${t.details}</td>
    </tr>
  `).join("");
}

function renderStockSelect() {
  const sel = document.getElementById("stockSelect");
  const currentVal = sel.value;
  sel.innerHTML = state.market.map((m) =>
    `<option value="${m.symbol}">${m.name} (${m.symbol}) – ${formatINR(m.price)}</option>`
  ).join("");
  if (currentVal) sel.value = currentVal;
  updateModalPreview();
}

function destroyChart(key) {
  if (state.charts[key]) {
    state.charts[key].destroy();
    delete state.charts[key];
  }
}

function getChartTextColor() {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "#cbd5e1" : "#475569";
}

function renderAllocationChart(canvasId, emptyId, key) {
  const empty = document.getElementById(emptyId);
  destroyChart(key);
  if (!state.holdings.length) {
    empty.classList.add("show");
    return;
  }
  empty.classList.remove("show");
  const ctx = document.getElementById(canvasId).getContext("2d");
  state.charts[key] = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: state.holdings.map((h) => h.symbol),
      datasets: [{
        data: state.holdings.map((h) => h.current_value),
        backgroundColor: state.holdings.map((_, i) => COLORS[i % COLORS.length]),
        borderWidth: 2,
        borderColor: document.documentElement.getAttribute("data-theme") === "dark" ? "#0f2038" : "#ffffff",
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "62%",
      plugins: {
        legend: { position: "bottom", labels: { color: getChartTextColor(), padding: 12 } },
        tooltip: {
          callbacks: {
            label: (c) => `${c.label}: ${formatINR(c.raw)}`,
          },
        },
      },
    },
  });
}

function renderCompareChart(canvasId, emptyId, key) {
  const empty = document.getElementById(emptyId);
  destroyChart(key);
  if (!state.holdings.length) {
    empty.classList.add("show");
    return;
  }
  empty.classList.remove("show");
  const ctx = document.getElementById(canvasId).getContext("2d");
  state.charts[key] = new Chart(ctx, {
    type: "bar",
    data: {
      labels: state.holdings.map((h) => h.symbol),
      datasets: [
        {
          label: "Invested (₹)",
          data: state.holdings.map((h) => h.invested_value),
          backgroundColor: "#0b1f3a",
          borderRadius: 6,
        },
        {
          label: "Current Value (₹)",
          data: state.holdings.map((h) => h.current_value),
          backgroundColor: "#10b981",
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: "top", labels: { color: getChartTextColor() } },
        tooltip: {
          callbacks: { label: (c) => `${c.dataset.label}: ${formatINR(c.raw)}` },
        },
      },
      scales: {
        x: { ticks: { color: getChartTextColor() }, grid: { display: false } },
        y: { ticks: { color: getChartTextColor() }, grid: { color: "rgba(148,163,184,0.18)" } },
      },
    },
  });
}

function renderPnlChart() {
  const empty = document.getElementById("analyticsPnlEmpty");
  destroyChart("analyticsPnl");
  if (!state.holdings.length) {
    empty.classList.add("show");
    return;
  }
  empty.classList.remove("show");
  const ctx = document.getElementById("analyticsPnlChart").getContext("2d");
  state.charts.analyticsPnl = new Chart(ctx, {
    type: "bar",
    data: {
      labels: state.holdings.map((h) => h.symbol),
      datasets: [{
        label: "Profit / Loss (₹)",
        data: state.holdings.map((h) => h.pnl),
        backgroundColor: state.holdings.map((h) => (h.pnl >= 0 ? "#10b981" : "#ef4444")),
        borderRadius: 8,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (c) => `P&L: ${formatSignedINR(c.raw)}` } },
      },
      scales: {
        x: { ticks: { color: getChartTextColor() }, grid: { display: false } },
        y: { ticks: { color: getChartTextColor() }, grid: { color: "rgba(148,163,184,0.18)" } },
      },
    },
  });
}

function renderDashboardCharts() {
  renderAllocationChart("dashAllocationChart", "dashAllocEmpty", "dashAlloc");
  renderCompareChart("dashCompareChart", "dashCompEmpty", "dashComp");
}

function renderAnalyticsCharts() {
  renderAllocationChart("analyticsAllocChart", "analyticsAllocEmpty", "analyticsAlloc");
  renderCompareChart("analyticsCompareChart", "analyticsCompEmpty", "analyticsComp");
  renderPnlChart();
}

// Modal helpers
function openAddModal() {
  document.getElementById("modalTitle").textContent = "Add Stock Holding";
  document.getElementById("editHoldingId").value = "";
  document.getElementById("stockQty").value = "";
  const firstSym = document.getElementById("stockSelect").value;
  const info = state.market.find((m) => m.symbol === firstSym);
  document.getElementById("stockBuyPrice").value = info ? info.price.toFixed(2) : "";
  updateModalPreview();
  document.getElementById("holdingModal").classList.add("open");
}

window.openAddModalFor = function (symbol) {
  openAddModal();
  document.getElementById("stockSelect").value = symbol;
  const info = state.market.find((m) => m.symbol === symbol);
  document.getElementById("stockBuyPrice").value = info ? info.price.toFixed(2) : "";
  updateModalPreview();
};

window.openEditModal = function (id) {
  const h = state.holdings.find((x) => x.id === id);
  if (!h) return;
  document.getElementById("modalTitle").textContent = `Edit ${h.symbol} Holding`;
  document.getElementById("editHoldingId").value = h.id;
  document.getElementById("stockSelect").value = h.symbol;
  document.getElementById("stockQty").value = h.quantity;
  document.getElementById("stockBuyPrice").value = h.buy_price.toFixed(2);
  updateModalPreview();
  document.getElementById("holdingModal").classList.add("open");
};

function closeModal() {
  document.getElementById("holdingModal").classList.remove("open");
}

function updateModalPreview() {
  const sym = document.getElementById("stockSelect").value;
  const info = state.market.find((m) => m.symbol === sym);
  const qty = parseFloat(document.getElementById("stockQty").value) || 0;
  const buy = parseFloat(document.getElementById("stockBuyPrice").value) || 0;
  document.getElementById("selectedStockHint").textContent = info
    ? `Simulated current price: ${formatINR(info.price)} (${info.sector})`
    : "";
  document.getElementById("previewInvested").textContent = formatINR(qty * buy);
  document.getElementById("previewCurrent").textContent = formatINR(qty * (info ? info.price : buy));
}

async function saveHolding(e) {
  e.preventDefault();
  const id = document.getElementById("editHoldingId").value;
  const payload = {
    symbol: document.getElementById("stockSelect").value,
    quantity: parseFloat(document.getElementById("stockQty").value),
    buy_price: parseFloat(document.getElementById("stockBuyPrice").value),
  };

  if (!(payload.quantity > 0) || !(payload.buy_price > 0)) {
    showToast("Quantity and purchase price must be greater than 0.", "error");
    return;
  }

  const url = id ? `/api/holdings/${id}` : "/api/holdings";
  const method = id ? "PUT" : "POST";
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    showToast(data.error || "Failed to save holding.", "error");
    return;
  }
  state.holdings = data.holdings;
  state.summary = data.summary;
  state.market = data.market;
  renderAll();
  fetchTransactions();
  closeModal();
  showToast(data.message);
}

window.deleteHolding = async function (id, symbol) {
  if (!confirm(`Remove ${symbol} from your portfolio?`)) return;
  const res = await fetch(`/api/holdings/${id}`, { method: "DELETE" });
  const data = await res.json();
  if (!res.ok) {
    showToast(data.error || "Delete failed.", "error");
    return;
  }
  state.holdings = data.holdings;
  state.summary = data.summary;
  state.market = data.market;
  renderAll();
  fetchTransactions();
  showToast(data.message);
};

async function simulateMarket() {
  const res = await fetch("/api/market/simulate", { method: "POST" });
  const data = await res.json();
  state.holdings = data.holdings;
  state.summary = data.summary;
  state.market = data.market;
  document.getElementById("lastSimulatedTime").textContent = `Updated: ${data.simulated_at}`;
  renderAll();
  showToast("Simulated market prices updated!");
}

async function loadDemoPortfolio() {
  const res = await fetch("/api/demo", { method: "POST" });
  const data = await res.json();
  state.holdings = data.holdings;
  state.summary = data.summary;
  state.market = data.market;
  renderAll();
  fetchTransactions();
  showToast(data.message);
}

async function resetPortfolio() {
  const res = await fetch("/api/reset", { method: "POST" });
  const data = await res.json();
  state.holdings = data.holdings;
  state.summary = data.summary;
  state.market = data.market;
  renderAll();
  fetchTransactions();
  document.getElementById("resetModal").classList.remove("open");
  showToast(data.message);
}

function toggleTheme() {
  const html = document.documentElement;
  const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
  html.setAttribute("data-theme", next);
  localStorage.setItem("investtrack_theme", next);
  document.getElementById("btnTheme").innerHTML = `<i class="fa-solid ${next === "dark" ? "fa-sun" : "fa-moon"}"></i>`;
  renderDashboardCharts();
  renderAnalyticsCharts();
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.();
  } else {
    document.exitFullscreen?.();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  // Restore theme
  const savedTheme = localStorage.getItem("investtrack_theme");
  if (savedTheme === "dark") {
    document.documentElement.setAttribute("data-theme", "dark");
    document.getElementById("btnTheme").innerHTML = `<i class="fa-solid fa-sun"></i>`;
  }

  // Nav bindings
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => switchSection(btn.dataset.section));
  });
  document.querySelectorAll("[data-goto]").forEach((btn) => {
    btn.addEventListener("click", () => switchSection(btn.dataset.goto));
  });
  document.getElementById("mobileMenuBtn").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
  });

  // Topbar & quick buttons
  document.getElementById("btnSimulateTop").addEventListener("click", simulateMarket);
  document.getElementById("btnSimulateMarket").addEventListener("click", simulateMarket);
  document.getElementById("btnDemoTop").addEventListener("click", loadDemoPortfolio);
  document.getElementById("btnQuickDemo").addEventListener("click", loadDemoPortfolio);
  document.getElementById("btnQuickAdd").addEventListener("click", openAddModal);
  document.getElementById("btnOpenAddModal").addEventListener("click", openAddModal);
  document.getElementById("btnQuickReset").addEventListener("click", () => {
    document.getElementById("resetModal").classList.add("open");
  });
  document.getElementById("closeResetModal").addEventListener("click", () => {
    document.getElementById("resetModal").classList.remove("open");
  });
  document.getElementById("cancelResetBtn").addEventListener("click", () => {
    document.getElementById("resetModal").classList.remove("open");
  });
  document.getElementById("confirmResetBtn").addEventListener("click", resetPortfolio);

  document.getElementById("btnTheme").addEventListener("click", toggleTheme);
  document.getElementById("btnFullscreen").addEventListener("click", toggleFullscreen);
  document.getElementById("btnPrintReport").addEventListener("click", () => window.print());

  // Modal bindings
  document.getElementById("closeModalBtn").addEventListener("click", closeModal);
  document.getElementById("cancelModalBtn").addEventListener("click", closeModal);
  document.getElementById("holdingForm").addEventListener("submit", saveHolding);
  document.getElementById("stockSelect").addEventListener("change", updateModalPreview);
  document.getElementById("stockQty").addEventListener("input", updateModalPreview);
  document.getElementById("stockBuyPrice").addEventListener("input", updateModalPreview);

  // Close modals on backdrop click or Escape key
  document.getElementById("holdingModal").addEventListener("click", (e) => {
    if (e.target.id === "holdingModal") closeModal();
  });
  document.getElementById("resetModal").addEventListener("click", (e) => {
    if (e.target.id === "resetModal") document.getElementById("resetModal").classList.remove("open");
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeModal();
      document.getElementById("resetModal").classList.remove("open");
    }
  });

  // Filters
  document.getElementById("portfolioSearch").addEventListener("input", renderPortfolioTable);
  document.getElementById("portfolioFilter").addEventListener("change", renderPortfolioTable);
  document.getElementById("portfolioSort").addEventListener("change", renderPortfolioTable);
  document.getElementById("txSearch").addEventListener("input", renderTransactions);
  document.getElementById("txFilter").addEventListener("change", renderTransactions);

  fetchPortfolio();
  fetchTransactions();
});
