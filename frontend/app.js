/* ===== PORTFOLIO OPTIMIZER — APP.JS ===== */

const API_BASE = window.location.origin;

const COLORS = [
  '#00e5c0', '#4f8ef7', '#f5c518', '#ff4d6d',
  '#a78bfa', '#fb923c', '#34d399', '#f472b6'
];

// ===== STATE =====
let state = {
  budget: 10000,
  max_risk: 5000,
  assets: [],
  charts: { donut: null, bar: null },
  currentPreset: 'equilibre'
};

// ===== DEFAULT ASSETS =====
const DEFAULT_ASSETS = {
  conservateur: [
    { name: "Actions Tech (NASDAQ)", return_rate: 0.12, min_allocation: 500, max_allocation: 5000, risk_weight: 0.2 },
    { name: "E-Commerce (ETF)", return_rate: 0.09, min_allocation: 500, max_allocation: 4000, risk_weight: 0.15 },
    { name: "Bitcoin (BTC)", return_rate: 0.25, min_allocation: 100, max_allocation: 2000, risk_weight: 0.6 }
  ],
  equilibre: [
    { name: "Actions Tech (NASDAQ)", return_rate: 0.15, min_allocation: 500, max_allocation: 5000, risk_weight: 0.25 },
    { name: "E-Commerce (ETF)", return_rate: 0.10, min_allocation: 300, max_allocation: 4000, risk_weight: 0.18 },
    { name: "Bitcoin (BTC)", return_rate: 0.35, min_allocation: 100, max_allocation: 3000, risk_weight: 0.65 }
  ],
  agressif: [
    { name: "Actions Tech (NASDAQ)", return_rate: 0.18, min_allocation: 200, max_allocation: 5000, risk_weight: 0.3 },
    { name: "E-Commerce (ETF)", return_rate: 0.12, min_allocation: 100, max_allocation: 3000, risk_weight: 0.2 },
    { name: "Bitcoin (BTC)", return_rate: 0.50, min_allocation: 100, max_allocation: 6000, risk_weight: 0.7 }
  ]
};

const BUDGET_MAP = { conservateur: [10000, 3000], equilibre: [10000, 5000], agressif: [10000, 8000] };

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  loadPreset('equilibre');
  bindEvents();
});

function bindEvents() {
  // Budget inputs
  const budgetInput = document.getElementById('budget');
  const budgetSlider = document.getElementById('budget-slider');
  budgetInput.addEventListener('input', () => { state.budget = +budgetInput.value; budgetSlider.value = state.budget; });
  budgetSlider.addEventListener('input', () => { state.budget = +budgetSlider.value; budgetInput.value = state.budget; });

  // Risk inputs
  const riskInput = document.getElementById('max-risk');
  const riskSlider = document.getElementById('risk-slider');
  riskInput.addEventListener('input', () => { state.max_risk = +riskInput.value; riskSlider.value = state.max_risk; });
  riskSlider.addEventListener('input', () => { state.max_risk = +riskSlider.value; riskInput.value = state.max_risk; });

  // Preset pills
  document.querySelectorAll('.preset-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.preset-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      loadPreset(btn.dataset.preset);
    });
  });

  // Add asset
  document.getElementById('add-asset-btn').addEventListener('click', addAsset);

  // Solve
  document.getElementById('solve-btn').addEventListener('click', solve);
}

function loadPreset(name) {
  state.currentPreset = name;
  const [budget, maxRisk] = BUDGET_MAP[name];
  state.budget = budget;
  state.max_risk = maxRisk;
  state.assets = JSON.parse(JSON.stringify(DEFAULT_ASSETS[name]));

  document.getElementById('budget').value = budget;
  document.getElementById('budget-slider').value = budget;
  document.getElementById('max-risk').value = maxRisk;
  document.getElementById('risk-slider').value = maxRisk;

  renderAssets();
}

// ===== ASSET RENDERING =====
function renderAssets() {
  const container = document.getElementById('assets-container');
  container.innerHTML = '';
  state.assets.forEach((asset, i) => renderAssetCard(asset, i));
}

function renderAssetCard(asset, i) {
  const container = document.getElementById('assets-container');
  const color = COLORS[i % COLORS.length];

  const card = document.createElement('div');
  card.className = 'asset-card';
  card.dataset.index = i;
  card.innerHTML = `
    <div class="asset-header">
      <div class="asset-color" style="background:${color}"></div>
      <input type="text" class="asset-name-input" value="${asset.name}" placeholder="Nom de l'actif">
      <button class="remove-asset-btn" title="Supprimer">×</button>
    </div>
    <div class="asset-fields">
      <div class="asset-field-group">
        <label class="asset-field-label">Taux Rend. (%)</label>
        <input type="number" class="asset-input" data-key="return_rate_pct" value="${(asset.return_rate * 100).toFixed(1)}" min="0.1" max="500" step="0.1">
      </div>
      <div class="asset-field-group">
        <label class="asset-field-label">Poids Risque</label>
        <input type="number" class="asset-input" data-key="risk_weight" value="${asset.risk_weight}" min="0" max="1" step="0.01">
      </div>
      <div class="asset-field-group">
        <label class="asset-field-label">Min. Alloc. (DT)</label>
        <input type="number" class="asset-input" data-key="min_allocation" value="${asset.min_allocation}" min="0" step="50">
      </div>
      <div class="asset-field-group">
        <label class="asset-field-label">Max. Alloc. (DT)</label>
        <input type="number" class="asset-input" data-key="max_allocation" value="${asset.max_allocation}" min="0" step="100">
      </div>
    </div>
  `;

  // Events
  card.querySelector('.asset-name-input').addEventListener('input', e => {
    state.assets[i].name = e.target.value;
  });
  card.querySelector('.remove-asset-btn').addEventListener('click', () => {
    state.assets.splice(i, 1);
    renderAssets();
  });
  card.querySelectorAll('.asset-input').forEach(input => {
    input.addEventListener('input', e => {
      const key = e.target.dataset.key;
      if (key === 'return_rate_pct') {
        state.assets[i].return_rate = +e.target.value / 100;
      } else {
        state.assets[i][key] = +e.target.value;
      }
    });
  });

  container.appendChild(card);
}

function addAsset() {
  const newAsset = {
    name: `Actif ${state.assets.length + 1}`,
    return_rate: 0.10,
    min_allocation: 0,
    max_allocation: state.budget,
    risk_weight: 0.3
  };
  state.assets.push(newAsset);
  renderAssetCard(newAsset, state.assets.length - 1);
}

// ===== SOLVE =====
async function solve() {
  const errorDiv = document.getElementById('error-msg');
  errorDiv.classList.add('hidden');

  if (state.assets.length === 0) {
    showError("Ajoutez au moins un actif avant d'optimiser.");
    return;
  }

  showLoading(true);

  const payload = {
    budget: state.budget,
    max_risk: state.max_risk,
    assets: state.assets
  };

  try {
    const resp = await fetch(`${API_BASE}/api/optimize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await resp.json();

    if (data.error) {
      showError(data.error);
      return;
    }

    renderResults(data);
  } catch (err) {
    showError(`Erreur de connexion au serveur: ${err.message}`);
  } finally {
    showLoading(false);
  }
}

// ===== RENDER RESULTS =====
function renderResults(data) {
  // Show badge
  document.getElementById('result-status').classList.remove('hidden');

  // KPIs
  animateValue('kpi-profit', `${fmt(data.total_profit)} DT`);
  animateValue('kpi-rate', `${data.total_return_rate}%`);
  animateValue('kpi-invested', `${fmt(data.total_invested)} DT`);
  animateValue('kpi-remaining', `${fmt(data.remaining_budget)} DT`);
  document.getElementById('donut-budget-val').textContent = `${fmt(data.budget || state.budget)} DT`;

  // Charts
  renderDonut(data.allocations);
  renderBar(data.allocations);

  // Table
  renderTable(data.allocations);

  // Sensitivity
  renderShadowPrices(data.sensitivity.shadow_prices);
  renderReducedCosts(data.sensitivity.reduced_costs);
  renderAllowableRanges(data.sensitivity.allowable_ranges);
  renderRecommendations(data.recommendations);
}

function animateValue(cardId, newValue) {
  const el = document.querySelector(`#${cardId} .kpi-value`);
  el.style.opacity = '0';
  el.style.transform = 'translateY(6px)';
  setTimeout(() => {
    el.textContent = newValue;
    el.style.transition = 'opacity 0.3s, transform 0.3s';
    el.style.opacity = '1';
    el.style.transform = 'translateY(0)';
  }, 100);
}

function renderDonut(allocations) {
  const ctx = document.getElementById('donut-chart').getContext('2d');
  if (state.charts.donut) state.charts.donut.destroy();

  const labels = allocations.map(a => a.name);
  const values = allocations.map(a => a.amount);
  const colors = allocations.map((_, i) => COLORS[i % COLORS.length]);

  state.charts.donut = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{ data: values, backgroundColor: colors.map(c => c + 'cc'), borderColor: colors, borderWidth: 2, hoverOffset: 8 }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      cutout: '68%',
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => `${fmt(ctx.parsed)} DT (${((ctx.parsed / values.reduce((a, b) => a + b, 0)) * 100).toFixed(1)}%)`
          },
          backgroundColor: '#1a2236', titleColor: '#e8ecf4', bodyColor: '#7a8499',
          borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1,
        }
      },
      animation: { duration: 700, easing: 'easeOutQuart' }
    }
  });
}

function renderBar(allocations) {
  const ctx = document.getElementById('bar-chart').getContext('2d');
  if (state.charts.bar) state.charts.bar.destroy();

  const labels = allocations.map(a => a.name.split(' ')[0]);
  const profits = allocations.map(a => a.profit);
  const colors = allocations.map((_, i) => COLORS[i % COLORS.length]);

  state.charts.bar = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{ label: 'Profit (DT)', data: profits, backgroundColor: colors.map(c => c + '99'), borderColor: colors, borderWidth: 2, borderRadius: 6 }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#7a8499', font: { family: 'DM Mono', size: 10 } } },
        y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#7a8499', font: { family: 'DM Mono', size: 10 }, callback: v => `${v} DT` } }
      },
      plugins: {
        legend: { display: false },
        tooltip: { backgroundColor: '#1a2236', titleColor: '#e8ecf4', bodyColor: '#7a8499', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1 }
      },
      animation: { duration: 700, easing: 'easeOutQuart' }
    }
  });
}

function renderTable(allocations) {
  const tbody = document.getElementById('allocation-tbody');
  tbody.innerHTML = '';

  allocations.forEach((a, i) => {
    const color = COLORS[i % COLORS.length];
    const tr = document.createElement('tr');
    const pctWidth = Math.min(a.percentage, 100);
    tr.innerHTML = `
      <td>
        <span class="asset-dot" style="background:${color}"></span>
        ${a.name}
      </td>
      <td>${fmt(a.amount)} DT</td>
      <td>
        ${a.percentage}%
        <span class="pct-bar" style="width:${pctWidth * 0.8}px; background:${color}66"></span>
      </td>
      <td>${(a.return_rate * 100).toFixed(1)}%</td>
      <td style="color:${color}">${fmt(a.profit)} DT</td>
      <td>${a.risk_weight}</td>
    `;
    tbody.appendChild(tr);
  });
}

// ===== SENSITIVITY RENDERING =====
function renderShadowPrices(shadowPrices) {
  const container = document.getElementById('shadow-prices-container');
  container.innerHTML = '';

  const entries = Object.entries(shadowPrices);
  if (!entries.length) {
    container.innerHTML = '<div class="sens-placeholder">Aucune donnée disponible</div>';
    return;
  }

  const labels = { Budget: 'Budget Total', Risk_Limit: 'Limite de Risque' };
  const desc = { Budget: 'Profit gagné par DT supplémentaire de budget', Risk_Limit: 'Impact d\'une unité de risque additionnelle' };

  entries.forEach(([key, val]) => {
    const card = document.createElement('div');
    card.className = `sens-card${val < 0 ? ' negative' : ''}`;
    card.innerHTML = `
      <div class="sens-card-label">${labels[key] || key}</div>
      <div class="sens-card-value">${val.toFixed(4)}</div>
      <div class="sens-card-desc">${desc[key] || ''}</div>
    `;
    container.appendChild(card);
  });
}

function renderReducedCosts(reducedCosts) {
  const container = document.getElementById('reduced-costs-container');
  container.innerHTML = '';

  if (!reducedCosts.length) {
    container.innerHTML = '<div class="sens-placeholder">Aucune donnée disponible</div>';
    return;
  }

  reducedCosts.forEach(rc => {
    const card = document.createElement('div');
    const isNeg = rc.reduced_cost < 0;
    card.className = `sens-card${isNeg ? ' negative' : ''}`;
    const status = rc.in_solution
      ? '<span style="color:var(--accent);font-size:0.65rem">✓ Dans le portefeuille</span>'
      : '<span style="color:var(--text-dimmer);font-size:0.65rem">✗ Exclu du portefeuille</span>';
    card.innerHTML = `
      <div class="sens-card-label">${rc.name}</div>
      <div class="sens-card-value">${rc.reduced_cost.toFixed(4)}</div>
      <div class="sens-card-desc">${status}</div>
    `;
    container.appendChild(card);
  });
}

function renderAllowableRanges(ranges) {
  const container = document.getElementById('allowable-ranges-container');
  container.innerHTML = '';

  if (!ranges || !ranges.length) {
    container.innerHTML = '<div class="sens-placeholder">Aucune donnée disponible</div>';
    return;
  }

  ranges.forEach(r => {
    const span = r.upper_limit - r.lower_limit || 0.01;
    const fillPct = ((r.current_rate - r.lower_limit) / span * 100).toFixed(1);
    const currentPct = fillPct;

    const item = document.createElement('div');
    item.className = 'range-item';
    item.innerHTML = `
      <div class="range-name">${r.name}</div>
      <div class="range-bar-wrap">
        <div class="range-track">
          <div class="range-fill" style="width:${fillPct}%"></div>
          <div class="range-current" style="left:${currentPct}%"></div>
        </div>
      </div>
      <div class="range-labels">
        <span>${(r.lower_limit * 100).toFixed(1)}%</span>
        <span>${(r.upper_limit * 100).toFixed(1)}%</span>
      </div>
      <div class="range-current-label">Actuel: ${(r.current_rate * 100).toFixed(1)}%</div>
    `;
    container.appendChild(item);
  });
}

function renderRecommendations(recommendations) {
  const container = document.getElementById('recommendations-container');
  container.innerHTML = '';

  if (!recommendations.length) {
    container.innerHTML = '<div class="sens-placeholder">Aucune recommandation</div>';
    return;
  }

  recommendations.forEach(rec => {
    const card = document.createElement('div');
    card.className = `rec-card ${rec.type || ''}`;
    card.innerHTML = `
      <div class="rec-header">
        <span class="rec-icon">${rec.icon}</span>
        <span class="rec-title">${rec.title}</span>
      </div>
      <div class="rec-body">${rec.body}</div>
      <div class="rec-action">→ ${rec.action}</div>
    `;
    container.appendChild(card);
  });
}

// ===== UTILITIES =====
function fmt(n) {
  return new Intl.NumberFormat('fr-TN', { maximumFractionDigits: 2 }).format(n || 0);
}

function showLoading(show) {
  document.getElementById('loading-overlay').classList.toggle('hidden', !show);
}

function showError(msg) {
  const el = document.getElementById('error-msg');
  el.textContent = msg;
  el.classList.remove('hidden');
}