/* ===== STATE ===== */
const API = '';
let allTrades = [];
let allMissed = [];
let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth() + 1;
let analytics = {};
let radarChart, barChart;
let ruleState = [false, false, false, false, false, false];
const RULES = [
  'Followed the trading plan',
  'No revenge trading',
  'Respected stop loss',
  'Waited for confirmation signal',
  'Logged the trade immediately',
  'Kept risk ≤ 1% per trade'
];
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

/* ===== INIT ===== */
document.addEventListener('DOMContentLoaded', async () => {
  setTodayDates();
  setupTabs();
  setupSidebarNav();
  setupMiniTabs();
  setupDbFilters();
  await loadAll();
  renderRules();
  await loadWeeklySnap();
});

function setTodayDates() {
  const today = new Date().toISOString().slice(0, 10);
  document.getElementById('f-date').value = today;
  document.getElementById('mf-date').value = today;
  document.getElementById('review-date').value = today;
}

/* ===== TABS ===== */
function setupTabs() {
  document.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => {
      const t = btn.dataset.tab;
      switchTab(t);
      document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('.snav').forEach(b => {
        b.classList.toggle('active', b.dataset.tab === t);
      });
    });
  });
}

function setupSidebarNav() {
  document.querySelectorAll('.snav').forEach(btn => {
    btn.addEventListener('click', () => {
      const t = btn.dataset.tab;
      switchTab(t);
      document.querySelectorAll('.snav').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('.tab').forEach(b => {
        b.classList.toggle('active', b.dataset.tab === t);
      });
    });
  });
}

function switchTab(id) {
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  const el = document.getElementById('tab-' + id);
  if (el) el.classList.add('active');
  if (id === 'analytics') loadAll();
  if (id === 'trades') loadTradesTable('all');
  if (id === 'missed') loadMissedTable('all');
  if (id === 'milestones') renderMilestones();
}

/* ===== LOAD ALL ===== */
async function loadAll() {
  await Promise.all([
    loadAnalytics(),
    loadCalendar(),
    loadMiniTable('week')
  ]);
}

/* ===== API HELPERS ===== */
async function apiFetch(url, opts = {}) {
  try {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...opts
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || res.statusText);
    }
    setConnected(true);
    return await res.json();
  } catch (e) {
    setConnected(false);
    throw e;
  }
}

function setConnected(ok) {
  const dot = document.getElementById('conn-status').querySelector('.conn-dot');
  const txt = document.getElementById('conn-status').querySelector('.conn-text');
  dot.className = 'conn-dot ' + (ok ? 'connected' : 'error');
  txt.textContent = ok ? 'Connected' : 'Offline';
}

/* ===== ANALYTICS ===== */
async function loadAnalytics() {
  try {
    analytics = await apiFetch('/api/trades/analytics');
    document.getElementById('s-wr').textContent = analytics.winRate + '%';
    document.getElementById('s-wr').className = 'stat-val ' + (analytics.winRate >= 50 ? 'green' : 'red');
    const pnl = analytics.totalPnl;
    document.getElementById('s-pnl').textContent = '$' + formatPnl(pnl);
    document.getElementById('s-pnl').className = 'stat-val ' + (pnl >= 0 ? 'green' : 'red');
    const ret = analytics.returns;
    document.getElementById('s-ret').textContent = ret + '%';
    document.getElementById('s-ret').className = 'stat-val ' + (ret >= 0 ? 'green' : 'red');
    document.getElementById('s-pf').textContent = analytics.profitFactor;
    document.getElementById('s-pf').className = 'stat-val ' + (analytics.profitFactor >= 1 ? 'green' : 'red');
    renderRadar();
    renderMilestones();
  } catch (e) { showToast('Failed to load analytics: ' + e.message, 'error'); }
}

/* ===== CHARTS ===== */
function renderRadar() {
  const a = analytics;
  const wr = Math.min(a.winRate || 0, 100);
  const pf = Math.min((a.profitFactor || 0) * 20, 100);
  const pa = Math.min(a.planAdherence || 0, 100);
  const cs = Math.min(a.consistency || 0, 100);
  const rf = 30;
  const canvas = document.getElementById('radarChart');
  if (radarChart) radarChart.destroy();
  radarChart = new Chart(canvas, {
    type: 'radar',
    data: {
      labels: ['Win Rate', 'Recovery\nFactor', 'Profit\nFactor', 'Consistency\nScore', 'Plan\nAdherence'],
      datasets: [{
        data: [wr, rf, pf, cs, pa],
        backgroundColor: 'rgba(46,204,113,0.15)',
        borderColor: '#2ecc71',
        pointBackgroundColor: '#2ecc71',
        pointRadius: 4,
        borderWidth: 1.5
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: true,
      plugins: { legend: { display: false } },
      scales: {
        r: {
          min: 0, max: 100,
          ticks: { display: true, stepSize: 20, color: '#555', backdropColor: 'transparent', font: { size: 8 } },
          grid: { color: '#2a2a2a' },
          pointLabels: { color: '#666', font: { size: 8 } },
          angleLines: { color: '#2a2a2a' }
        }
      }
    }
  });
}

async function renderBarChart(trades) {
  const byDay = {};
  trades.forEach(t => {
    const d = new Date(t.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    byDay[d] = (byDay[d] || 0) + t.pnl;
  });
  const labels = Object.keys(byDay).slice(-10);
  const data = labels.map(l => byDay[l]);
  const colors = data.map(v => v >= 0 ? '#2ecc71' : '#e74c3c');
  const canvas = document.getElementById('barChart');
  if (barChart) barChart.destroy();
  barChart = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors,
        borderRadius: 3
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: '#555', font: { size: 9 } }, grid: { color: '#1e1e1e' } },
        y: { ticks: { color: '#555', font: { size: 9 }, callback: v => '$' + v }, grid: { color: '#1e1e1e' } }
      }
    }
  });
}

/* ===== CALENDAR ===== */
async function loadCalendar() {
  document.getElementById('cal-month-label').textContent = MONTHS[calMonth - 1] + '-' + calYear;
  try {
    const trades = await apiFetch(`/api/trades/calendar/${calYear}/${calMonth}`);
    renderCalendar(trades);
    renderBarChart(trades);
  } catch (e) { showToast('Failed to load calendar', 'error'); }
}

function renderCalendar(trades) {
  const byDay = {};
  trades.forEach(t => {
    const d = new Date(t.date).getDate();
    if (!byDay[d]) byDay[d] = [];
    byDay[d].push(t);
  });
  const totalPnl = trades.reduce((s, t) => s + t.pnl, 0);
  document.getElementById('cal-pl-label').textContent = formatPnl(totalPnl);
  document.getElementById('cal-pl-label').className = totalPnl >= 0 ? 'green' : 'red';
  document.getElementById('cal-trades-label').textContent = trades.length;

  const grid = document.getElementById('cal-grid');
  const heads = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Summary'];
  let html = heads.map(h => `<div class="cal-head">${h}</div>`).join('');

  const first = new Date(calYear, calMonth - 1, 1);
  let dow = first.getDay();
  if (dow === 0) dow = 7;
  dow--;

  const daysInMonth = new Date(calYear, calMonth, 0).getDate();
  let weekPnl = 0, weekTrades = 0;

  for (let e = 0; e < dow; e++) html += `<div class="cal-cell empty"></div>`;

  for (let d = 1; d <= daysInMonth; d++) {
    const dayTrades = byDay[d] || [];
    const pnl = dayTrades.reduce((s, t) => s + t.pnl, 0);
    weekPnl += pnl;
    weekTrades += dayTrades.length;
    let cls = 'cal-cell';
    if (dayTrades.length > 0) cls += pnl >= 0 ? ' win' : ' loss';
    html += `<div class="${cls}">
      <div class="cal-day-num">${d}</div>
      ${dayTrades.length > 0 ? `
        <div class="cal-trade-count">${dayTrades.length} trade${dayTrades.length > 1 ? 's' : ''}</div>
        <div class="cal-pnl ${pnl >= 0 ? 'g' : 'r'}">${pnl >= 0 ? '+' : ''}${pnl.toFixed(1)}</div>
      ` : ''}
    </div>`;

    const actualDow = new Date(calYear, calMonth - 1, d).getDay();
    if (actualDow === 5 || d === daysInMonth) {
      const cls2 = weekPnl >= 0 ? 'g' : 'r';
      html += `<div class="cal-sum">
        <div class="cal-sum-label">${weekTrades > 0 ? weekTrades + ' trade' + (weekTrades > 1 ? 's' : '') : ''}</div>
        <div class="cal-sum-pnl ${cls2}">${weekTrades > 0 ? (weekPnl >= 0 ? '+' : '') + weekPnl.toFixed(1) : ''}</div>
      </div>`;
      weekPnl = 0; weekTrades = 0;
    }
  }
  grid.innerHTML = html;
}

function goToToday() {
  calYear = new Date().getFullYear();
  calMonth = new Date().getMonth() + 1;
  loadCalendar();
}

document.getElementById('cal-prev').addEventListener('click', () => {
  calMonth--;
  if (calMonth < 1) { calMonth = 12; calYear--; }
  loadCalendar();
});
document.getElementById('cal-next').addEventListener('click', () => {
  calMonth++;
  if (calMonth > 12) { calMonth = 1; calYear++; }
  loadCalendar();
});

/* ===== MINI TABLE ===== */
function setupMiniTabs() {
  document.querySelectorAll('.mini-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mini-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      loadMiniTable(btn.dataset.filter);
    });
  });
}

async function loadMiniTable(filter) {
  const url = filter === 'week' ? '/api/trades?week=true' : `/api/trades?month=${calMonth}&year=${calYear}`;
  try {
    const trades = await apiFetch(url);
    const tbody = document.getElementById('mini-tbody');
    if (!trades.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="10">No trades this ${filter === 'week' ? 'week' : 'month'}</td></tr>`;
      return;
    }
    tbody.innerHTML = trades.map((t, i) => buildTradeRow(t, i + 1, true)).join('');
  } catch (e) {}
}

/* ===== TRADES DB ===== */
function setupDbFilters() {
  document.querySelectorAll('#tab-trades .db-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#tab-trades .db-filter').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      loadTradesTable(btn.dataset.filter);
    });
  });
  document.querySelectorAll('#tab-missed .db-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#tab-missed .db-filter').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      loadMissedTable(btn.dataset.filter);
    });
  });
  document.getElementById('trades-search').addEventListener('input', (e) => {
    filterTradesTable(e.target.value.toLowerCase());
  });
}

async function loadTradesTable(filter) {
  const tbody = document.getElementById('trades-tbody');
  tbody.innerHTML = `<tr class="loading-row"><td colspan="15">Loading...</td></tr>`;
  let url = '/api/trades';
  if (filter === 'week') url += '?week=true';
  else if (filter === 'month') url += `?month=${calMonth}&year=${calYear}`;
  try {
    allTrades = await apiFetch(url);
    renderTradesTable(allTrades);
  } catch (e) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="15">Failed to load trades</td></tr>`;
  }
}

function renderTradesTable(trades) {
  const tbody = document.getElementById('trades-tbody');
  const tfoot = document.getElementById('trades-tfoot');
  if (!trades.length) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="15">No trades found. Click "+ New Trade" to add one.</td></tr>`;
    tfoot.innerHTML = '';
    return;
  }
  tbody.innerHTML = trades.map((t, i) => buildTradeRow(t, i + 1, false)).join('');
  const totalPnl = trades.reduce((s, t) => s + t.pnl, 0);
  const wins = trades.filter(t => t.pnl > 0).length;
  const wr = trades.length ? Math.round(wins / trades.length * 100) : 0;
  tfoot.innerHTML = `<tr>
    <td colspan="5"></td>
    <td>SUM <span class="mono ${totalPnl >= 0 ? 'green' : 'red'}">${totalPnl.toFixed(0)}</span></td>
    <td><span class="mono">${wr}%</span></td>
    <td colspan="8"></td>
  </tr>`;
}

function buildTradeRow(t, i, mini) {
  const sessClass = t.session === 'London' ? 'badge-london' : t.session === 'New York' ? 'badge-ny' : 'badge-asia';
  const dirClass = t.direction === 'LONG' ? 'badge-long' : 'badge-short';
  const pnlClass = t.pnl >= 0 ? 'green' : 'red';
  const acctClass = t.account === 'Account2' ? 'badge-acc2' : t.account === 'Account3' ? 'badge-acc3' : 'badge-acc1';
  const ptags = (t.positiveTags || []).map(p => `<span class="badge badge-ptag">${p}</span>`).join(' ');
  const ntags = (t.negativeTags || []).map(n => `<span class="badge badge-ntag">${n}</span>`).join(' ');
  const dateStr = new Date(t.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

  if (mini) {
    return `<tr>
      <td class="muted">${i}</td>
      <td>${dateStr}</td>
      <td><span class="badge badge-pair">${t.pair}</span></td>
      <td><span class="badge ${sessClass}">${t.session}</span></td>
      <td><span class="badge ${dirClass}">${t.direction}</span></td>
      <td class="mono ${pnlClass}">${t.pnl >= 0 ? '+' : ''}${t.pnl}</td>
      <td><div class="chk ${t.followed ? 'on' : ''}"></div></td>
      <td><div class="chk ${t.be ? 'on' : ''}"></div></td>
      <td class="muted mono" style="font-size:11px">${t.entryWindow || '—'}</td>
      <td><span class="badge badge-model">${t.model}</span></td>
    </tr>`;
  }

  return `<tr data-id="${t._id}">
    <td style="color:var(--text3);font-size:11px">📄</td>
    <td class="muted">${i}</td>
    <td>${dateStr}</td>
    <td><span class="badge badge-pair">${t.pair}</span></td>
    <td><span class="badge ${sessClass}">${t.session}</span></td>
    <td><span class="badge ${dirClass}">${t.direction}</span></td>
    <td class="mono ${pnlClass}">${t.pnl >= 0 ? '+' : ''}${t.pnl}</td>
    <td><div class="chk ${t.followed ? 'on' : ''}"></div></td>
    <td><div class="chk ${t.be ? 'on' : ''}"></div></td>
    <td class="muted mono" style="font-size:11px">${t.entryWindow || '—'}</td>
    <td><span class="badge badge-model">${t.model}</span></td>
    <td>${ptags || '<span class="muted">—</span>'}</td>
    <td>${ntags || '<span class="muted">—</span>'}</td>
    <td><span class="badge ${acctClass}">${t.account}</span></td>
    <td>
      <button class="action-btn" onclick="editTrade('${t._id}')">Edit</button>
      <button class="action-btn del" onclick="deleteTrade('${t._id}')">Del</button>
    </td>
  </tr>`;
}

function filterTradesTable(q) {
  if (!q) { renderTradesTable(allTrades); return; }
  const filtered = allTrades.filter(t =>
    t.pair.toLowerCase().includes(q) ||
    t.session.toLowerCase().includes(q) ||
    t.direction.toLowerCase().includes(q) ||
    t.model.toLowerCase().includes(q) ||
    t.account.toLowerCase().includes(q) ||
    (t.positiveTags || []).some(p => p.toLowerCase().includes(q)) ||
    (t.negativeTags || []).some(n => n.toLowerCase().includes(q))
  );
  renderTradesTable(filtered);
}

/* ===== MISSED TRADES ===== */
async function loadMissedTable(filter) {
  const tbody = document.getElementById('missed-tbody');
  tbody.innerHTML = `<tr class="loading-row"><td colspan="12">Loading...</td></tr>`;
  try {
    allMissed = await apiFetch('/api/missed-trades');
    if (!allMissed.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="12">No missed trades logged. Click "+ Add Missed Trade" to add one.</td></tr>`;
      return;
    }
    tbody.innerHTML = allMissed.map((t, i) => {
      const sessClass = t.session === 'London' ? 'badge-london' : t.session === 'New York' ? 'badge-ny' : 'badge-asia';
      const dirClass = t.direction === 'LONG' ? 'badge-long' : 'badge-short';
      const pnlClass = (t.estimatedPnl || 0) >= 0 ? 'green' : 'red';
      const dateStr = new Date(t.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
      return `<tr>
        <td style="color:var(--text3);font-size:11px">📄</td>
        <td class="muted">${i + 1}</td>
        <td>${dateStr}</td>
        <td><span class="badge badge-pair">${t.pair}</span></td>
        <td><span class="badge ${sessClass}">${t.session}</span></td>
        <td><span class="badge ${dirClass}">${t.direction}</span></td>
        <td class="mono ${pnlClass}">${t.estimatedPnl >= 0 ? '+' : ''}${t.estimatedPnl || 0}</td>
        <td>${t.reasonMissed || '<span class="muted">—</span>'}</td>
        <td class="muted mono" style="font-size:11px">${t.entryWindow || '—'}</td>
        <td><span class="badge badge-model">${t.model}</span></td>
        <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;color:var(--text3)">${t.notes || '—'}</td>
        <td>
          <button class="action-btn del" onclick="deleteMissed('${t._id}')">Del</button>
        </td>
      </tr>`;
    }).join('');
  } catch (e) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="12">Failed to load missed trades</td></tr>`;
  }
}

/* ===== TRADE MODAL ===== */
function openTradeModal(data) {
  document.getElementById('f-id').value = data ? data._id : '';
  document.getElementById('trade-modal-title').textContent = data ? 'Edit Trade' : '+ New Trade Entry';
  if (data) {
    document.getElementById('f-date').value = new Date(data.date).toISOString().slice(0, 10);
    document.getElementById('f-pair').value = data.pair;
    document.getElementById('f-session').value = data.session;
    document.getElementById('f-dir').value = data.direction;
    document.getElementById('f-pnl').value = data.pnl;
    document.getElementById('f-entry').value = data.entryWindow || '';
    document.getElementById('f-model').value = data.model;
    document.getElementById('f-account').value = data.account;
    document.getElementById('f-followed').checked = data.followed;
    document.getElementById('f-be').checked = data.be;
    document.getElementById('f-ptags').value = (data.positiveTags || []).join(', ');
    document.getElementById('f-ntags').value = (data.negativeTags || []).join(', ');
    document.getElementById('f-notes').value = data.notes || '';
  } else {
    document.getElementById('f-pnl').value = '';
    document.getElementById('f-entry').value = '';
    document.getElementById('f-ptags').value = '';
    document.getElementById('f-ntags').value = '';
    document.getElementById('f-notes').value = '';
    document.getElementById('f-followed').checked = false;
    document.getElementById('f-be').checked = false;
  }
  document.getElementById('trade-modal-overlay').classList.add('open');
}

function closeTradeModal(e) {
  if (e.target === document.getElementById('trade-modal-overlay')) closeTradeModalDirect();
}
function closeTradeModalDirect() {
  document.getElementById('trade-modal-overlay').classList.remove('open');
}

async function saveTrade() {
  const id = document.getElementById('f-id').value;
  const pnl = parseFloat(document.getElementById('f-pnl').value);
  if (isNaN(pnl)) { showToast('Please enter a valid P/L value', 'error'); return; }
  const body = {
    date: document.getElementById('f-date').value,
    pair: document.getElementById('f-pair').value,
    session: document.getElementById('f-session').value,
    direction: document.getElementById('f-dir').value,
    pnl,
    entryWindow: document.getElementById('f-entry').value,
    model: document.getElementById('f-model').value,
    account: document.getElementById('f-account').value,
    followed: document.getElementById('f-followed').checked,
    be: document.getElementById('f-be').checked,
    positiveTags: document.getElementById('f-ptags').value.split(',').map(s => s.trim()).filter(Boolean),
    negativeTags: document.getElementById('f-ntags').value.split(',').map(s => s.trim()).filter(Boolean),
    notes: document.getElementById('f-notes').value
  };
  try {
    if (id) {
      await apiFetch(`/api/trades/${id}`, { method: 'PUT', body: JSON.stringify(body) });
      showToast('Trade updated ✓', 'success');
    } else {
      await apiFetch('/api/trades', { method: 'POST', body: JSON.stringify(body) });
      showToast('Trade saved ✓', 'success');
    }
    closeTradeModalDirect();
    await loadAll();
    loadTradesTable('all');
  } catch (e) { showToast('Error: ' + e.message, 'error'); }
}

async function editTrade(id) {
  const t = allTrades.find(t => t._id === id);
  if (t) openTradeModal(t);
}

async function deleteTrade(id) {
  if (!confirm('Delete this trade?')) return;
  try {
    await apiFetch(`/api/trades/${id}`, { method: 'DELETE' });
    showToast('Trade deleted', 'success');
    await loadAll();
    loadTradesTable('all');
  } catch (e) { showToast('Error: ' + e.message, 'error'); }
}

/* ===== MISSED MODAL ===== */
function openMissedModal() {
  document.getElementById('mf-id').value = '';
  document.getElementById('mf-pnl').value = '';
  document.getElementById('mf-entry').value = '';
  document.getElementById('mf-reason').value = '';
  document.getElementById('mf-notes').value = '';
  document.getElementById('missed-modal-overlay').classList.add('open');
}
function closeMissedModal(e) {
  if (e.target === document.getElementById('missed-modal-overlay')) closeMissedModalDirect();
}
function closeMissedModalDirect() {
  document.getElementById('missed-modal-overlay').classList.remove('open');
}

async function saveMissedTrade() {
  const body = {
    date: document.getElementById('mf-date').value,
    pair: document.getElementById('mf-pair').value,
    session: document.getElementById('mf-session').value,
    direction: document.getElementById('mf-dir').value,
    estimatedPnl: parseFloat(document.getElementById('mf-pnl').value) || 0,
    entryWindow: document.getElementById('mf-entry').value,
    model: document.getElementById('mf-model').value,
    reasonMissed: document.getElementById('mf-reason').value,
    notes: document.getElementById('mf-notes').value
  };
  try {
    await apiFetch('/api/missed-trades', { method: 'POST', body: JSON.stringify(body) });
    showToast('Missed trade saved ✓', 'success');
    closeMissedModalDirect();
    loadMissedTable('all');
  } catch (e) { showToast('Error: ' + e.message, 'error'); }
}

async function deleteMissed(id) {
  if (!confirm('Delete this missed trade?')) return;
  try {
    await apiFetch(`/api/missed-trades/${id}`, { method: 'DELETE' });
    showToast('Deleted', 'success');
    loadMissedTable('all');
  } catch (e) { showToast('Error: ' + e.message, 'error'); }
}

/* ===== REVIEW ===== */
async function loadReview() {
  const date = document.getElementById('review-date').value;
  if (!date) return;
  try {
    const r = await apiFetch(`/api/reviews/${date}`);
    document.getElementById('review-notes').value = r.dailyNotes || '';
    document.getElementById('review-market').value = r.marketObservations || '';
    if (r.ruleAdherence && r.ruleAdherence.length) {
      ruleState = r.ruleAdherence;
    } else {
      ruleState = RULES.map(() => false);
    }
    renderRules();
    showToast('Review loaded', 'success');
  } catch (e) { showToast('No review found for this date', 'error'); }
}

async function saveReview() {
  const date = document.getElementById('review-date').value;
  if (!date) { showToast('Please select a date', 'error'); return; }
  const body = {
    date,
    dailyNotes: document.getElementById('review-notes').value,
    marketObservations: document.getElementById('review-market').value,
    ruleAdherence: ruleState
  };
  try {
    await apiFetch('/api/reviews', { method: 'POST', body: JSON.stringify(body) });
    showToast('Review saved ✓', 'success');
  } catch (e) { showToast('Error: ' + e.message, 'error'); }
}

function renderRules() {
  const list = document.getElementById('rules-list');
  list.innerHTML = RULES.map((r, i) => `
    <div class="rule-item" onclick="toggleRule(${i})">
      <div class="rule-chk ${ruleState[i] ? 'on' : ''}">${ruleState[i] ? '✓' : ''}</div>
      <span class="rule-text">${r}</span>
    </div>`).join('');
  const score = Math.round(ruleState.filter(Boolean).length / RULES.length * 100);
  const el = document.getElementById('rule-score');
  el.textContent = score + '%';
  el.style.color = score >= 80 ? 'var(--green)' : score >= 50 ? 'var(--amber)' : 'var(--red)';
}

function toggleRule(i) {
  ruleState[i] = !ruleState[i];
  renderRules();
}

async function loadWeeklySnap() {
  try {
    const trades = await apiFetch('/api/trades?week=true');
    const pnl = trades.reduce((s, t) => s + t.pnl, 0);
    const wins = trades.filter(t => t.pnl > 0).length;
    const wr = trades.length ? Math.round(wins / trades.length * 100) : 0;
    const pnls = trades.map(t => t.pnl);
    const best = pnls.length ? Math.max(...pnls) : null;
    const worst = pnls.length ? Math.min(...pnls) : null;
    document.getElementById('snap-trades').textContent = trades.length;
    const pnlEl = document.getElementById('snap-pnl');
    pnlEl.textContent = '$' + pnl.toFixed(0);
    pnlEl.className = 'snap-val ' + (pnl >= 0 ? 'green' : 'red');
    document.getElementById('snap-wr').textContent = wr + '%';
    document.getElementById('snap-best').textContent = best !== null ? '+$' + best : '—';
    document.getElementById('snap-worst').textContent = worst !== null ? '$' + worst : '—';
  } catch (e) {}
}

/* ===== MILESTONES ===== */
function renderMilestones() {
  const a = analytics;
  const totalPnl = a.totalPnl || 0;
  const savedStart = parseFloat(localStorage.getItem('startBalance') || '10000');
  const startBalance = Number.isFinite(savedStart) && savedStart > 0 ? savedStart : 10000;
  const currentBalance = startBalance + totalPnl;
  const t10 = startBalance * 1.10;
  const t25 = startBalance * 1.25;
  const t50 = startBalance * 1.50;
  const t100 = startBalance * 2.00;
  const pct10 = Math.min(((currentBalance - startBalance) / (startBalance * 0.10)) * 100, 100);
  const pct25 = Math.min(((currentBalance - startBalance) / (startBalance * 0.25)) * 100, 100);
  const pct50 = Math.min(((currentBalance - startBalance) / (startBalance * 0.50)) * 100, 100);
  const pct100 = Math.min(((currentBalance - startBalance) / startBalance) * 100, 100);
  const wr = a.winRate || 0;
  const pf = a.profitFactor || 0;
  const total = a.total || 0;

  function fmtMoney(n) {
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
    } catch (e) {
      return '$' + Number(n || 0).toFixed(0);
    }
  }
  function pBar(pct, color = '') {
    return `<div class="progress-bar"><div class="progress-fill ${color}" style="width:${Math.max(0, pct).toFixed(0)}%"></div></div>`;
  }
  function statusBadge(done, inProg) {
    if (done) return `<span class="badge-done">DONE</span>`;
    if (inProg) return `<span class="badge-wip">IN PROGRESS</span>`;
    return `<span class="badge-locked">LOCKED</span>`;
  }

  const grid = document.getElementById('milestones-grid');
  grid.innerHTML = `
    <!-- Account Growth -->
    <div class="milestone-card">
      <div class="milestone-card-title">💰 Account Growth</div>
      <div class="m-row">
        <div class="m-label">Starting Balance</div>
        <div class="m-top">
          <div class="m-vals"><span class="m-current" style="color:var(--text)">${fmtMoney(startBalance)}</span></div>
          <span class="badge-base">BASE</span>
          <button class="btn" id="milestone-edit-start-balance" type="button" style="margin-left:10px; padding:6px 10px; font-size:12px;">Edit</button>
        </div>
      </div>
      <div class="m-row">
        <div class="m-label">10% Milestone — ${fmtMoney(t10)}</div>
        <div class="m-top">
          <div class="m-vals">
            <span class="m-current ${currentBalance >= t10 ? 'green' : ''}">${fmtMoney(currentBalance)}</span>
            <span class="m-target">/ ${fmtMoney(t10)}</span>
          </div>
          ${statusBadge(currentBalance >= t10, currentBalance >= startBalance)}
        </div>
        ${pBar(pct10)}
        <div class="m-pct">${pct10.toFixed(0)}%</div>
      </div>
      <div class="m-row">
        <div class="m-label">25% Milestone — ${fmtMoney(t25)}</div>
        <div class="m-top">
          <div class="m-vals">
            <span class="m-current ${currentBalance >= t25 ? 'green' : ''}">${fmtMoney(currentBalance)}</span>
            <span class="m-target">/ ${fmtMoney(t25)}</span>
          </div>
          ${statusBadge(currentBalance >= t25, currentBalance > startBalance)}
        </div>
        ${pBar(pct25, pct25 < 100 ? 'amber' : '')}
        <div class="m-pct">${pct25.toFixed(0)}%</div>
      </div>
      <div class="m-row">
        <div class="m-label">50% Milestone — ${fmtMoney(t50)}</div>
        <div class="m-top">
          <div class="m-vals">
            <span class="m-current">${fmtMoney(currentBalance)}</span>
            <span class="m-target">/ ${fmtMoney(t50)}</span>
          </div>
          ${statusBadge(currentBalance >= t50, currentBalance > t25)}
        </div>
        ${pBar(pct50, 'amber')}
        <div class="m-pct">${pct50.toFixed(0)}%</div>
      </div>
      <div class="m-row">
        <div class="m-label">100% — Double Up — ${fmtMoney(t100)}</div>
        <div class="m-top">
          <div class="m-vals">
            <span class="m-current">${fmtMoney(currentBalance)}</span>
            <span class="m-target">/ ${fmtMoney(t100)}</span>
          </div>
          ${statusBadge(currentBalance >= t100, currentBalance > t50)}
        </div>
        ${pBar(pct100, 'amber')}
        <div class="m-pct">${pct100.toFixed(0)}%</div>
      </div>
    </div>

    <!-- Performance Goals -->
    <div class="milestone-card">
      <div class="milestone-card-title">📊 Performance Goals</div>
      <div class="m-row">
        <div class="m-label">Win Rate ≥ 55%</div>
        <div class="m-top">
          <div class="m-vals">
            <span class="m-current ${wr >= 55 ? 'green' : 'red'}">${wr}%</span>
            <span class="m-target">/ 55%</span>
          </div>
          ${statusBadge(wr >= 55, wr >= 40)}
        </div>
        ${pBar(wr / 55 * 100, wr < 55 ? 'amber' : '')}
        <div class="m-pct">${Math.min(wr / 55 * 100, 100).toFixed(0)}%</div>
      </div>
      <div class="m-row">
        <div class="m-label">Profit Factor ≥ 2.0</div>
        <div class="m-top">
          <div class="m-vals">
            <span class="m-current ${pf >= 2 ? 'green' : 'red'}">${pf}</span>
            <span class="m-target">/ 2.0</span>
          </div>
          ${statusBadge(pf >= 2, pf >= 1)}
        </div>
        ${pBar(Math.min(pf / 2 * 100, 100))}
        <div class="m-pct">${Math.min(pf / 2 * 100, 100).toFixed(0)}%</div>
      </div>
      <div class="m-row">
        <div class="m-label">30 Trades Logged</div>
        <div class="m-top">
          <div class="m-vals">
            <span class="m-current" style="color:var(--text)">${total}</span>
            <span class="m-target">/ 30</span>
          </div>
          ${statusBadge(total >= 30, total > 0)}
        </div>
        ${pBar(total / 30 * 100, total < 30 ? 'amber' : '')}
        <div class="m-pct">${Math.min(total / 30 * 100, 100).toFixed(0)}%</div>
      </div>
      <div class="m-row">
        <div class="m-label">Max Drawdown &lt; 5%</div>
        <div class="m-top">
          <div class="m-vals">
            <span class="m-current green">${Math.abs(a.returns || 0) < 5 ? Math.abs(a.returns || 0).toFixed(1) : 'Over'}%</span>
            <span class="m-target">limit 5%</span>
          </div>
          ${statusBadge(Math.abs(a.returns || 0) < 5, true)}
        </div>
      </div>
    </div>

    <!-- Consistency Streaks -->
    <div class="milestone-card">
      <div class="milestone-card-title">🧠 Consistency Streaks</div>
      <div class="m-row">
        <div class="m-label">5 Consecutive Green Days</div>
        <div class="m-top">
          <div class="m-vals">
            <span class="m-current" style="color:var(--text)">Track manually</span>
          </div>
          <span class="badge-wip">IN PROGRESS</span>
        </div>
      </div>
      <div class="m-row">
        <div class="m-label">No Revenge Trades (7 days)</div>
        <div class="m-top">
          <div class="m-vals">
            <span class="m-current" style="color:var(--text)">Check Negative Tags</span>
          </div>
          <span class="badge-wip">IN PROGRESS</span>
        </div>
      </div>
      <div class="m-row">
        <div class="m-label">Follow Plan (10 trades)</div>
        <div class="m-top">
          <div class="m-vals">
            <span class="m-current ${a.planAdherence >= 80 ? 'green' : ''}">${a.planAdherence || 0}%</span>
            <span class="m-target">≥ 80%</span>
          </div>
          ${statusBadge(a.planAdherence >= 80, (a.planAdherence || 0) > 0)}
        </div>
        ${pBar(Math.min((a.planAdherence || 0) / 80 * 100, 100), (a.planAdherence || 0) < 80 ? 'amber' : '')}
      </div>
    </div>

    <!-- Unlocks -->
    <div class="milestone-card">
      <div class="milestone-card-title">🏆 Unlocks &amp; Rewards</div>
      <div class="m-row">
        <div class="m-label">Increase lot size to 0.2</div>
        <div class="m-top"><div></div>
          ${statusBadge(currentBalance >= t10, currentBalance >= (startBalance + (t10 - startBalance) / 2))}
        </div>
        <div class="m-note">Reach 10% account growth first</div>
      </div>
      <div class="m-row">
        <div class="m-label">Add 2nd account</div>
        <div class="m-top"><div></div>
          ${statusBadge(currentBalance >= t25, currentBalance >= t10)}
        </div>
        <div class="m-note">Reach 25% growth first</div>
      </div>
      <div class="m-row">
        <div class="m-label">Withdraw 10% profits</div>
        <div class="m-top"><div></div>
          ${statusBadge(currentBalance >= t50, currentBalance >= t25)}
        </div>
        <div class="m-note">Reach 50% milestone first</div>
      </div>
      <div class="m-row">
        <div class="m-label">Scale to 0.5 lots</div>
        <div class="m-top"><div></div>
          ${statusBadge(currentBalance >= t100, currentBalance >= t50)}
        </div>
        <div class="m-note">Reach 100% (double up) first</div>
      </div>
    </div>
  `;

  const editBtn = document.getElementById('milestone-edit-start-balance');
  if (editBtn) {
    editBtn.onclick = () => {
      const next = prompt('Set Starting Balance (numbers only, e.g. 10000):', String(startBalance));
      if (next === null) return;
      const n = parseFloat(String(next).replace(/[^0-9.\-]/g, ''));
      if (!Number.isFinite(n) || n <= 0) {
        alert('Invalid starting balance. Please enter a positive number.');
        return;
      }
      localStorage.setItem('startBalance', String(n));
      renderMilestones();
    };
  }
}

/* ===== UTILS ===== */
function formatPnl(v) {
  if (Math.abs(v) >= 1000) return (v / 1000).toFixed(1) + 'K';
  return v.toFixed(0);
}

let toastTimer;
function showToast(msg, type = '') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast show ' + type;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = 'toast'; }, 3000);
}
