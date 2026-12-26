import {
  DEFAULT_FUND_ID,
  FUNDS,
  SECTOR_COLORS,
  createFundFormatters,
  getFundById,
} from './data/funds.js';
import {
  calcPortfolioSimulation,
  calcRequiredMove,
  calcStockImpact,
  formatInr,
  formatSigned,
  getTotalWeight,
  normalizeWeights,
  parseWeightsCsv,
  toCsv,
} from './engine/impact.js';
import {
  renderContributionChart,
  renderSensitivityChart,
  renderTreemap,
} from './charts/svgCharts.js';
import { createStockDetailController } from './views/stockDetail.js';
import { createMacroDashboardController } from './views/macroDashboard.js';
import { createRetirementViewController } from './views/retirementView.js';
import { createNetWorthViewController } from './views/netWorthView.js';
import { createOverlapViewController } from './views/overlapView.js';
import { createPdfExporter } from './utils/pdfExport.js';

function createInitialFundState(fund) {
  return {
    indexLevel: fund.defaultLevel,
    stocks: fund.stocks.map((s) => ({ ...s })),
    selectedSymbol: fund.defaultSelected,
    compareSymbol: fund.defaultCompare,
    changePct: 2,
    targetPoints: fund.defaultTargetMove,
    sectorFilter: 'ALL',
    searchFilter: '',
    scenarioMoves: {}, // symbol -> changePct
    isDirtyData: false,
  };
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const state = {
  activeFundId: DEFAULT_FUND_ID,
  fundStates: Object.fromEntries(FUNDS.map((f) => [f.id, createInitialFundState(f)])),
  route: 'home', // 'home' | 'stock' | 'macro' | 'retirement'
  detailSymbol: null,
  macroCountry: 'india', // 'india' | 'us' | 'aus'
  retireCountry: 'aus', // 'india' | 'aus'
  mode: 'single', // 'single' | 'scenario'
  inputUnit: 'pct', // 'pct' | 'price'
  explorerTab: 'treemap', // 'treemap' | 'ranking' | 'sectors' | 'table'
  tableSort: { key: 'weight', dir: 'desc' },
};

function getActiveFund() {
  return getFundById(state.activeFundId);
}

function getFundState() {
  return state.fundStates[state.activeFundId];
}

function getFmt() {
  return createFundFormatters(getActiveFund());
}

function getFundAssetId(fundId) {
  if (fundId === 'inco') return 'INCO';
  if (fundId === 'msci_india_sc') return 'MSCI_INDIA_SC';
  if (fundId === 'nifty_midcap150') return 'NIFTY_MIDCAP150';
  if (fundId === 'nifty_smallcap250') return 'NIFTY_SMALLCAP250';
  return 'NIFTY50';
}

// DOM references
const els = {
  brandHomeBtn: document.getElementById('brandHomeBtn'),
  fundSwitcher: document.getElementById('fundSwitcher'),
  snapshotLabel: document.getElementById('snapshotLabel'),
  baseIndexPill: document.getElementById('baseIndexPill'),
  baseIndexLabel: document.getElementById('baseIndexLabel'),
  baseIndexPrefix: document.getElementById('baseIndexPrefix'),
  baseIndexInput: document.getElementById('baseIndexInput'),
  compareFundBtn: document.getElementById('compareFundBtn'),
  macroNavSwitcher: document.getElementById('macroNavSwitcher'),
  openRetirementBtn: document.getElementById('openRetirementBtn'),
  openNetWorthBtn: document.getElementById('openNetWorthBtn'),
  openDataModalBtn: document.getElementById('openDataModalBtn'),
  exportPdfBtn: document.getElementById('exportPdfBtn'),
  pdfReportHeader: document.getElementById('pdfReportHeader'),
  resetAllBtn: document.getElementById('resetAllBtn'),
  modeBar: document.getElementById('modeBar'),
  totalWeightDisplay: document.getElementById('totalWeightDisplay'),
  constituentCountDisplay: document.getElementById('constituentCountDisplay'),
  allStocksCount: document.getElementById('allStocksCount'),
  modeSingleBtn: document.getElementById('modeSingleBtn'),
  modeScenarioBtn: document.getElementById('modeScenarioBtn'),
  modeOverlapBtn: document.getElementById('modeOverlapBtn'),
  scenarioCountBadge: document.getElementById('scenarioCountBadge'),
  singleView: document.getElementById('singleView'),
  scenarioView: document.getElementById('scenarioView'),
  overlapView: document.getElementById('overlapView'),
  stockDetailView: document.getElementById('stockDetailView'),
  macroDashboardView: document.getElementById('macroDashboardView'),
  retirementView: document.getElementById('retirementView'),
  netWorthView: document.getElementById('netWorthView'),
  footerNote: document.getElementById('footerNote'),

  // Single-stock controls
  stockSearchInput: document.getElementById('stockSearchInput'),
  stockDropdown: document.getElementById('stockDropdown'),
  metaSymbol: document.getElementById('metaSymbol'),
  metaRank: document.getElementById('metaRank'),
  metaName: document.getElementById('metaName'),
  metaWeight: document.getElementById('metaWeight'),
  metaWeightLabel: document.getElementById('metaWeightLabel'),
  metaSector: document.getElementById('metaSector'),
  metaSens: document.getElementById('metaSens'),
  openSelectedStockBtn: document.getElementById('openSelectedStockBtn'),
  unitPctBtn: document.getElementById('unitPctBtn'),
  unitPriceBtn: document.getElementById('unitPriceBtn'),
  pctInputRow: document.getElementById('pctInputRow'),
  priceInputRow: document.getElementById('priceInputRow'),
  changePctInput: document.getElementById('changePctInput'),
  targetPriceInput: document.getElementById('targetPriceInput'),
  pricePreviewText: document.getElementById('pricePreviewText'),
  pctPreviewText: document.getElementById('pctPreviewText'),
  changeSlider: document.getElementById('changeSlider'),
  quickMoveChips: document.getElementById('quickMoveChips'),
  compareSelect: document.getElementById('compareSelect'),
  reverseFundName: document.getElementById('reverseFundName'),
  targetPointsInput: document.getElementById('targetPointsInput'),
  reverseUnit: document.getElementById('reverseUnit'),
  reverseResult: document.getElementById('reverseResult'),
  formulaEq: document.getElementById('formulaEq'),

  // Single-stock KPIs & charts
  kpiProjectedLabel: document.getElementById('kpiProjectedLabel'),
  kpiProjected: document.getElementById('kpiProjected'),
  kpiBaseSub: document.getElementById('kpiBaseSub'),
  kpiDeltaLabel: document.getElementById('kpiDeltaLabel'),
  kpiDeltaPts: document.getElementById('kpiDeltaPts'),
  kpiDeltaPctLabel: document.getElementById('kpiDeltaPctLabel'),
  kpiDeltaPct: document.getElementById('kpiDeltaPct'),
  kpiMoveSub: document.getElementById('kpiMoveSub'),
  kpiSens: document.getElementById('kpiSens'),
  kpiNewWeight: document.getElementById('kpiNewWeight'),
  curveTitle: document.getElementById('curveTitle'),
  curveSubtitle: document.getElementById('curveSubtitle'),
  curveLegend: document.getElementById('curveLegend'),
  sensitivityChart: document.getElementById('sensitivityChart'),
  sensitivityLadder: document.getElementById('sensitivityLadder'),
  explorerBody: document.getElementById('explorerBody'),
  sectorFilter: document.getElementById('sectorFilter'),
  tableSearch: document.getElementById('tableSearch'),

  // Scenario controls & outputs
  presetList: document.getElementById('presetList'),
  shockSectorSelect: document.getElementById('shockSectorSelect'),
  shockPctInput: document.getElementById('shockPctInput'),
  applyShockBtn: document.getElementById('applyShockBtn'),
  clearScenarioBtn: document.getElementById('clearScenarioBtn'),
  scenarioAddInput: document.getElementById('scenarioAddInput'),
  scenarioAddDropdown: document.getElementById('scenarioAddDropdown'),
  activeMoversCount: document.getElementById('activeMoversCount'),
  activeMoversList: document.getElementById('activeMoversList'),
  scKpiProjectedLabel: document.getElementById('scKpiProjectedLabel'),
  scKpiProjected: document.getElementById('scKpiProjected'),
  scKpiBaseSub: document.getElementById('scKpiBaseSub'),
  scKpiDeltaLabel: document.getElementById('scKpiDeltaLabel'),
  scKpiDeltaPts: document.getElementById('scKpiDeltaPts'),
  scKpiDeltaPct: document.getElementById('scKpiDeltaPct'),
  scKpiDeltaPctSub: document.getElementById('scKpiDeltaPctSub'),
  scKpiBreadth: document.getElementById('scKpiBreadth'),
  scKpiBreadthSub: document.getElementById('scKpiBreadthSub'),
  contribTitle: document.getElementById('contribTitle'),
  contributionChart: document.getElementById('contributionChart'),
  heatmapTitle: document.getElementById('heatmapTitle'),
  heatmapSub: document.getElementById('heatmapSub'),
  scenarioTreemap: document.getElementById('scenarioTreemap'),

  // Tooltip & Modal
  tooltip: document.getElementById('tooltip'),
  dataModal: document.getElementById('dataModal'),
  closeDataModalBtn: document.getElementById('closeDataModalBtn'),
  doneDataModalBtn: document.getElementById('doneDataModalBtn'),
  modalTotalWeight: document.getElementById('modalTotalWeight'),
  modalTableBody: document.getElementById('modalTableBody'),
  normalizeBtn: document.getElementById('normalizeBtn'),
  csvFileInput: document.getElementById('csvFileInput'),
  exportCsvBtn: document.getElementById('exportCsvBtn'),
  restoreDefaultsBtn: document.getElementById('restoreDefaultsBtn'),
  csvPasteInput: document.getElementById('csvPasteInput'),
  applyCsvPasteBtn: document.getElementById('applyCsvPasteBtn'),
  csvFeedback: document.getElementById('csvFeedback'),
};

function getRankedStocks() {
  return [...getFundState().stocks].sort((a, b) => b.weight - a.weight);
}

function getStock(symbol) {
  const { stocks } = getFundState();
  return stocks.find((s) => s.symbol === symbol) || stocks[0];
}

function getSectors() {
  return Array.from(new Set(getFundState().stocks.map((s) => s.sector))).sort();
}

function handleTooltip(ev, html) {
  if (!ev || !html) {
    els.tooltip.hidden = true;
    return;
  }
  els.tooltip.innerHTML = html;
  els.tooltip.hidden = false;
  const pad = 14;
  const rect = els.tooltip.getBoundingClientRect();
  let x = ev.clientX + pad;
  let y = ev.clientY + pad;
  if (x + rect.width > window.innerWidth - 10) x = ev.clientX - rect.width - pad;
  if (y + rect.height > window.innerHeight - 10) y = ev.clientY - rect.height - pad;
  els.tooltip.style.left = `${Math.max(8, x)}px`;
  els.tooltip.style.top = `${Math.max(8, y)}px`;
}

function setToneClass(el, value) {
  el.classList.remove('pos', 'neg');
  if (value > 1e-6) el.classList.add('pos');
  else if (value < -1e-6) el.classList.add('neg');
}

function renderFundSwitcher() {
  els.fundSwitcher.innerHTML = FUNDS.map((fund) => {
    const active = fund.id === state.activeFundId;
    return `
      <button
        class="seg-btn fund-btn ${active ? 'is-active' : ''}"
        data-fund="${escapeHtml(fund.id)}"
        role="tab"
        aria-selected="${active}"
        title="${escapeHtml(fund.name)}"
        type="button"
      >
        <span class="fund-btn-ticker">${escapeHtml(fund.ticker)}</span>
        <span class="fund-btn-sub">${escapeHtml(fund.badgeSub)}</span>
      </button>
    `;
  }).join('');
}

function populateStaticSelects() {
  const fund = getActiveFund();
  const fs = getFundState();
  const sectors = getSectors();
  els.sectorFilter.innerHTML = `<option value="ALL">All sectors (${sectors.length})</option>${sectors
    .map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`)
    .join('')}`;
  els.sectorFilter.value = fs.sectorFilter;
  els.tableSearch.value = fs.searchFilter;

  els.shockSectorSelect.innerHTML = sectors
    .map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`)
    .join('');

  els.presetList.innerHTML = fund.presets
    .map(
      (p) =>
        `<button class="preset-btn" data-preset="${escapeHtml(p.id)}" title="${escapeHtml(p.description)}" type="button">${escapeHtml(p.label)}</button>`
    )
    .join('');

  // Fund-specific chrome labels & input constraints
  els.baseIndexLabel.textContent = `BASE ${fund.ticker}`;
  els.baseIndexPill.title = `Edit baseline ${fund.name} level`;
  els.compareFundBtn.textContent = `Compare ${fund.ticker} →`;
  els.compareFundBtn.title = `Open ${fund.name} performance & currency comparison`;
  els.baseIndexPrefix.textContent = fund.levelPrefix;
  els.baseIndexPrefix.hidden = !fund.levelPrefix;
  els.baseIndexInput.step = String(fund.levelStep);
  els.baseIndexInput.min = String(fund.levelMin);
  els.baseIndexInput.max = String(fund.levelMax);

  els.constituentCountDisplay.textContent = String(fs.stocks.length);
  els.allStocksCount.textContent = String(fs.stocks.length);
  els.stockSearchInput.placeholder = fund.searchPlaceholder;
  els.scenarioAddInput.placeholder = fund.addPlaceholder;
  els.csvPasteInput.placeholder = fund.csvPlaceholder;
  els.metaWeightLabel.textContent = `${fund.kindLabel} weight`;

  els.reverseFundName.textContent = fund.shortName;
  els.reverseUnit.textContent = fund.levelUnitHeader;
  els.targetPointsInput.step = String(fund.targetStep);
  els.targetPointsInput.setAttribute('aria-label', `Target ${fund.shortName} ${fund.levelUnitHeader} move`);

  const kindCap = fund.kind === 'etf' ? 'ETF' : 'Index';
  els.kpiProjectedLabel.textContent = `Projected ${fund.shortName}`;
  els.kpiDeltaLabel.textContent = `${kindCap} Change (${fund.levelUnitHeader})`;
  els.kpiDeltaPctLabel.textContent = `${kindCap} Change (%)`;

  els.scKpiProjectedLabel.textContent = `Projected ${fund.shortName}`;
  els.scKpiDeltaLabel.textContent = `Net Change (${fund.levelUnitHeader})`;
  els.scKpiDeltaPctSub.textContent = `weighted ${fund.kindLabel} return`;
  els.contribTitle.textContent = `${fund.levelUnitTitle} Contribution Breakdown`;
  els.heatmapTitle.textContent = `${fund.shortName} Impact Heatmap`;
  els.heatmapSub.textContent = `Tile size = ${fund.kindLabel} weight · Color = simulated move · Click any tile to edit`;
  els.footerNote.textContent = fund.footerNote;
}

function populateCompareSelect() {
  const fs = getFundState();
  const ranked = getRankedStocks();
  const rankBySymbol = new Map(ranked.map((r, i) => [r.symbol, i + 1]));
  const options = [
    `<option value="NONE">None</option>`,
    ...ranked
      .filter((s) => s.symbol !== fs.selectedSymbol)
      .map(
        (s) =>
          `<option value="${escapeHtml(s.symbol)}">${escapeHtml(s.symbol)} (${s.weight.toFixed(2)}% · #${rankBySymbol.get(s.symbol)})</option>`
      ),
  ];
  els.compareSelect.innerHTML = options.join('');
  if (fs.compareSymbol === fs.selectedSymbol) {
    fs.compareSymbol = ranked.find((s) => s.symbol !== fs.selectedSymbol)?.symbol || 'NONE';
  }
  els.compareSelect.value = fs.compareSymbol;
}

function renderPickerDropdown(dropdownEl, query, onPick, excludeSet = null) {
  const q = query.trim().toLowerCase();
  const ranked = getRankedStocks().filter((s) => {
    if (excludeSet && excludeSet.has(s.symbol)) return false;
    if (!q) return true;
    return (
      s.symbol.toLowerCase().includes(q) ||
      s.name.toLowerCase().includes(q) ||
      s.sector.toLowerCase().includes(q)
    );
  });

  const fs = getFundState();
  if (!ranked.length) {
    dropdownEl.innerHTML = `<div class="picker-option"><span class="picker-opt-name">No matching stocks</span></div>`;
  } else {
    dropdownEl.innerHTML = ranked
      .slice(0, 20)
      .map(
        (s) => `
        <div class="picker-option ${s.symbol === fs.selectedSymbol ? 'is-active' : ''}" data-sym="${escapeHtml(s.symbol)}" role="option">
          <div class="picker-opt-main">
            <div class="picker-opt-sym">${escapeHtml(s.symbol)}</div>
            <div class="picker-opt-name">${escapeHtml(s.name)}</div>
          </div>
          <span class="picker-opt-w tabular">${s.weight.toFixed(2)}%</span>
        </div>
      `
      )
      .join('');
    dropdownEl.querySelectorAll('.picker-option[data-sym]').forEach((opt) => {
      opt.addEventListener('mousedown', (ev) => {
        ev.preventDefault();
        onPick(opt.getAttribute('data-sym'));
        dropdownEl.hidden = true;
      });
    });
  }
  dropdownEl.hidden = false;
}

function renderSingleView() {
  const fund = getActiveFund();
  const fs = getFundState();
  const fmt = getFmt();
  const totalWeight = getTotalWeight(fs.stocks);
  const ranked = getRankedStocks();
  const stock = getStock(fs.selectedSymbol);
  const rank = ranked.findIndex((s) => s.symbol === stock.symbol) + 1;
  const compareStock =
    fs.compareSymbol && fs.compareSymbol !== 'NONE' && fs.compareSymbol !== stock.symbol
      ? getStock(fs.compareSymbol)
      : null;

  const impact = calcStockImpact({
    indexLevel: fs.indexLevel,
    weightPct: stock.weight,
    changePct: fs.changePct,
    totalWeight,
  });

  const newPrice = stock.price * (1 + fs.changePct / 100);

  // Selected stock metadata
  if (document.activeElement !== els.stockSearchInput) {
    els.stockSearchInput.value = `${stock.symbol} — ${stock.name}`;
  }
  els.metaSymbol.textContent = stock.symbol;
  els.metaRank.textContent = `#${rank} of ${fs.stocks.length}`;
  els.metaName.textContent = stock.name;
  els.metaWeight.textContent = `${impact.effectiveWeightPct.toFixed(2)}%`;
  els.metaSector.textContent = stock.sector;
  els.metaSens.textContent = `1% = ${fmt.formatSens(impact.pointsPer1Pct)}`;

  // Move inputs (avoid clobbering while user types)
  if (document.activeElement !== els.changePctInput) {
    els.changePctInput.value = Number(fs.changePct.toFixed(2));
  }
  els.changePctInput.classList.toggle('is-pos', fs.changePct > 0.001);
  els.changePctInput.classList.toggle('is-neg', fs.changePct < -0.001);

  if (document.activeElement !== els.targetPriceInput) {
    els.targetPriceInput.value = newPrice.toFixed(2);
  }
  els.pricePreviewText.textContent = `${formatInr(stock.price, 0)} → ${formatInr(newPrice, 2)}`;
  els.pctPreviewText.textContent = `${formatSigned(fs.changePct, 2, '%')} from ${formatInr(stock.price, 0)}`;
  els.changeSlider.value = Math.max(-20, Math.min(20, fs.changePct));

  // Highlight active quick chip
  els.quickMoveChips.querySelectorAll('.chip').forEach((chip) => {
    const val = Number(chip.getAttribute('data-move'));
    chip.classList.toggle('is-active', Math.abs(val - fs.changePct) < 0.001);
  });

  // Reverse calculator
  if (document.activeElement !== els.targetPointsInput) {
    els.targetPointsInput.value = fs.targetPoints;
  }
  const reqPct = calcRequiredMove({
    indexLevel: fs.indexLevel,
    weightPct: stock.weight,
    targetPoints: fs.targetPoints,
    totalWeight,
  });
  if (reqPct === null) {
    els.reverseResult.innerHTML = `<span>Set a positive weight for ${escapeHtml(stock.symbol)}.</span>`;
  } else {
    const reqPrice = stock.price * (1 + reqPct / 100);
    const cls = reqPct > 0 ? 'pos' : reqPct < 0 ? 'neg' : '';
    const clampedWarn = reqPct < -100 ? ' (impossible: < −100%)' : '';
    els.reverseResult.innerHTML = `
      <span>
        <strong>${escapeHtml(stock.symbol)}</strong> needs
        <strong class="${cls} tabular">${formatSigned(reqPct, 2, '%')}</strong>
        ${reqPct >= -100 ? `<span class="tabular">(${formatInr(reqPrice, 0)})</span>` : clampedWarn}
      </span>
      ${
        reqPct >= -99.9
          ? `<button id="applyTargetBtn" class="link-btn" type="button">Apply</button>`
          : ''
      }
    `;
    const applyBtn = els.reverseResult.querySelector('#applyTargetBtn');
    if (applyBtn) {
      applyBtn.addEventListener('click', () => {
        fs.changePct = Math.round(reqPct * 100) / 100;
        render();
      });
    }
  }

  // Formula bar
  els.formulaEq.textContent = `${fmt.formatValue(fs.indexLevel, 2)} × ${impact.effectiveWeightPct.toFixed(
    2
  )}% × (${formatSigned(fs.changePct, 2, '%')}) = ${fmt.formatDelta(impact.deltaPoints)}`;

  // KPI cards
  els.kpiProjected.textContent = fmt.formatValue(impact.newIndex, 2);
  els.kpiBaseSub.textContent = `from ${fmt.formatValue(fs.indexLevel, 2)}`;
  els.kpiDeltaPts.textContent = fmt.formatDeltaBare(impact.deltaPoints);
  setToneClass(els.kpiDeltaPts, impact.deltaPoints);
  els.kpiDeltaPct.textContent = formatSigned(impact.deltaPct, 2, '%');
  setToneClass(els.kpiDeltaPct, impact.deltaPct);
  els.kpiMoveSub.textContent = `if ${stock.symbol} ${formatSigned(fs.changePct, 1, '%')}`;
  els.kpiSens.textContent = fmt.formatSens(impact.pointsPer1Pct);
  els.kpiNewWeight.textContent = `post-move weight: ${impact.newWeightPct.toFixed(2)}%`;

  // Curve title & legend
  els.curveTitle.textContent = `${stock.symbol} → ${fund.shortName} Sensitivity Curve`;
  els.curveSubtitle.textContent = `How ${fund.shortName} moves as ${stock.name} changes in price`;
  els.curveLegend.innerHTML = `
    <span class="legend-item">
      <span class="legend-swatch" style="background: linear-gradient(90deg, #dc2626, #059669)"></span>
      <strong>${escapeHtml(stock.symbol)}</strong> (${escapeHtml(fmt.formatSens(impact.pointsPer1Pct))}/1%)
    </span>
    ${
      compareStock
        ? (() => {
            const cPts = calcStockImpact({
              indexLevel: fs.indexLevel,
              weightPct: compareStock.weight,
              changePct: 1,
              totalWeight,
            }).pointsPer1Pct;
            return `
              <span class="legend-item">
                <span class="legend-swatch dashed"></span>
                ${escapeHtml(compareStock.symbol)} (${escapeHtml(fmt.formatSens(cPts))}/1%)
              </span>
            `;
          })()
        : ''
    }
  `;

  // Sensitivity chart
  renderSensitivityChart(els.sensitivityChart, {
    stock,
    compareStock,
    indexLevel: fs.indexLevel,
    totalWeight,
    changePct: fs.changePct,
    fmt,
    onChangePct: (nextPct) => {
      fs.changePct = nextPct;
      renderSingleView();
      updateResetVisibility();
    },
    onHoverTooltip: handleTooltip,
  });

  // Sensitivity ladder
  const steps = [-5, -3, -2, -1, 1, 2, 3, 5];
  els.sensitivityLadder.innerHTML = steps
    .map((pct) => {
      const pts = calcStockImpact({
        indexLevel: fs.indexLevel,
        weightPct: stock.weight,
        changePct: pct,
        totalWeight,
      }).deltaPoints;
      const isActive = Math.abs(pct - fs.changePct) < 0.001;
      return `
        <button class="ladder-cell ${isActive ? 'is-active' : ''}" data-step="${pct}" type="button">
          <div class="ladder-pct tabular">${formatSigned(pct, 0, '%')}</div>
          <div class="ladder-pts tabular ${pts >= 0 ? 'pos' : 'neg'}">${escapeHtml(fmt.formatDeltaShortBare(pts))}</div>
        </button>
      `;
    })
    .join('');
  els.sensitivityLadder.querySelectorAll('.ladder-cell').forEach((btn) => {
    btn.addEventListener('click', () => {
      fs.changePct = Number(btn.getAttribute('data-step'));
      render();
    });
  });

  renderExplorer();
}

function renderExplorer() {
  const fs = getFundState();
  const fmt = getFmt();
  const sim = calcPortfolioSimulation({
    indexLevel: fs.indexLevel,
    stocks: fs.stocks,
    changesMap: {},
  });

  const q = fs.searchFilter.trim().toLowerCase();
  const filtered = sim.items.filter((item) => {
    if (fs.sectorFilter !== 'ALL' && item.sector !== fs.sectorFilter) return false;
    if (!q) return true;
    return item.symbol.toLowerCase().includes(q) || item.name.toLowerCase().includes(q);
  });

  const onOpenStock = (sym) => {
    navigateToStock(sym);
  };

  if (state.explorerTab === 'treemap') {
    if (!filtered.length) {
      els.explorerBody.innerHTML = `<div class="empty-chart"><p>No matching constituents</p></div>`;
      return;
    }
    renderTreemap(els.explorerBody, {
      items: filtered,
      mode: 'single',
      selectedSymbol: fs.selectedSymbol,
      fmt,
      onSelect: onOpenStock,
      onHoverTooltip: handleTooltip,
    });
    return;
  }

  if (state.explorerTab === 'ranking') {
    const sorted = [...filtered].sort((a, b) => b.pointsPer1Pct - a.pointsPer1Pct);
    const maxPts = Math.max(...sorted.map((s) => s.pointsPer1Pct), 1e-9);
    const allRanked = getRankedStocks();
    const rankBySymbol = new Map(allRanked.map((r, i) => [r.symbol, i + 1]));
    els.explorerBody.innerHTML = `
      <div class="rank-list">
        ${sorted
          .map((s) => {
            const globalRank = rankBySymbol.get(s.symbol) || 0;
            const pct = (s.pointsPer1Pct / maxPts) * 100;
            const color = SECTOR_COLORS[s.sector] || '#2563eb';
            return `
              <div class="rank-row ${s.symbol === fs.selectedSymbol ? 'is-selected' : ''}" data-sym="${escapeHtml(s.symbol)}" title="Open ${escapeHtml(s.symbol)} performance & currency comparison">
                <span class="rank-num tabular">#${globalRank}</span>
                <span class="rank-sym">${escapeHtml(s.symbol)}</span>
                <div class="rank-bar-track">
                  <div class="rank-bar-fill" style="width:${pct.toFixed(1)}%; background:${color}"></div>
                </div>
                <span class="rank-weight tabular">${s.effectiveWeightPct.toFixed(2)}%</span>
                <span class="rank-pts tabular">${escapeHtml(fmt.formatSensSigned(s.pointsPer1Pct))}</span>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
    els.explorerBody.querySelectorAll('.rank-row').forEach((row) => {
      row.addEventListener('click', () => onOpenStock(row.getAttribute('data-sym')));
    });
    return;
  }

  if (state.explorerTab === 'sectors') {
    const maxW = Math.max(...sim.sectors.map((s) => s.weightPct), 1);
    els.explorerBody.innerHTML = `
      <div class="rank-list">
        ${sim.sectors
          .map((sec) => {
            const color = SECTOR_COLORS[sec.sector] || '#475569';
            const pct = (sec.weightPct / maxW) * 100;
            return `
              <div class="sector-row">
                <div class="sector-name-cell">
                  <span class="sector-dot" style="background:${color}"></span>
                  <span>${escapeHtml(sec.sector)}</span>
                </div>
                <div class="rank-bar-track">
                  <div class="rank-bar-fill" style="width:${pct.toFixed(1)}%; background:${color}"></div>
                </div>
                <span class="sector-count tabular">${sec.count} stocks</span>
                <span class="rank-weight tabular">${sec.weightPct.toFixed(2)}%</span>
                <span class="rank-pts sector-pts-col tabular">${escapeHtml(fmt.formatDeltaShort(sec.pointsPer1Pct))}/1%</span>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
    return;
  }

  // Table view
  const { key, dir } = state.tableSort;
  const mult = dir === 'asc' ? 1 : -1;
  const sorted = [...filtered].sort((a, b) => {
    if (key === 'symbol' || key === 'sector') return a[key].localeCompare(b[key]) * mult;
    if (key === 'pts1') return (a.pointsPer1Pct - b.pointsPer1Pct) * mult;
    if (key === 'pts5') return (a.pointsPer1Pct - b.pointsPer1Pct) * mult;
    return (a[key] - b[key]) * mult;
  });

  const arrow = (col) => (key === col ? (dir === 'asc' ? ' ↑' : ' ↓') : '');

  els.explorerBody.innerHTML = `
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th class="sortable" data-sort="symbol">Stock${arrow('symbol')}</th>
            <th class="sortable" data-sort="sector">Sector${arrow('sector')}</th>
            <th class="num sortable" data-sort="price">Ref. Price${arrow('price')}</th>
            <th class="num sortable" data-sort="weight">Weight${arrow('weight')}</th>
            <th class="num sortable" data-sort="pts1">+1% Impact${arrow('pts1')}</th>
            <th class="num sortable" data-sort="pts5">+5% Impact${arrow('pts5')}</th>
          </tr>
        </thead>
        <tbody>
          ${sorted
            .map(
              (s) => `
            <tr class="is-clickable ${s.symbol === fs.selectedSymbol ? 'is-selected' : ''}" data-sym="${escapeHtml(s.symbol)}">
              <td><strong>${escapeHtml(s.symbol)}</strong><div class="picker-opt-name">${escapeHtml(s.name)}</div></td>
              <td>${escapeHtml(s.sector)}</td>
              <td class="num tabular">${formatInr(s.price, 0)}</td>
              <td class="num tabular">${s.effectiveWeightPct.toFixed(2)}%</td>
              <td class="num tabular pos">${escapeHtml(fmt.formatSensSigned(s.pointsPer1Pct))}</td>
              <td class="num tabular pos">${escapeHtml(fmt.formatDelta(s.pointsPer1Pct * 5))}</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;

  els.explorerBody.querySelectorAll('th.sortable').forEach((th) => {
    th.addEventListener('click', () => {
      const col = th.getAttribute('data-sort');
      if (state.tableSort.key === col) {
        state.tableSort.dir = state.tableSort.dir === 'asc' ? 'desc' : 'asc';
      } else {
        state.tableSort = { key: col, dir: col === 'symbol' || col === 'sector' ? 'asc' : 'desc' };
      }
      renderExplorer();
    });
  });

  els.explorerBody.querySelectorAll('tbody tr[data-sym]').forEach((tr) => {
    tr.addEventListener('click', () => onOpenStock(tr.getAttribute('data-sym')));
  });
}

function renderScenarioOutputs(sim) {
  const fs = getFundState();
  const fmt = getFmt();
  els.scKpiProjected.textContent = fmt.formatValue(sim.newIndex, 2);
  els.scKpiBaseSub.textContent = `from ${fmt.formatValue(sim.baseIndex, 2)}`;
  els.scKpiDeltaPts.textContent = fmt.formatDeltaBare(sim.deltaPoints);
  setToneClass(els.scKpiDeltaPts, sim.deltaPoints);
  els.scKpiDeltaPct.textContent = formatSigned(sim.deltaPct, 2, '%');
  setToneClass(els.scKpiDeltaPct, sim.deltaPct);
  els.scKpiBreadth.innerHTML = `<span class="pos">${sim.breadth.up}</span> / <span class="neg">${sim.breadth.down}</span>`;
  els.scKpiBreadthSub.textContent = `${sim.breadth.up} up · ${sim.breadth.down} down · ${sim.breadth.flat} flat`;

  const focusMover = (sym) => {
    if (fs.scenarioMoves[sym] === undefined) {
      fs.scenarioMoves[sym] = 1;
      renderScenarioView();
    }
    const input = els.activeMoversList.querySelector(`.mover-item[data-sym="${CSS.escape(sym)}"] .mover-pct-input`);
    if (input) {
      input.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      input.focus();
      input.select();
    }
  };

  renderContributionChart(els.contributionChart, {
    movers: sim.movers,
    totalDelta: sim.deltaPoints,
    fmt,
    onSelect: focusMover,
  });

  renderTreemap(els.scenarioTreemap, {
    items: sim.items,
    mode: 'scenario',
    selectedSymbol: null,
    fmt,
    onSelect: focusMover,
    onHoverTooltip: handleTooltip,
  });
}

function renderScenarioView() {
  const fs = getFundState();
  const fmt = getFmt();
  const sim = calcPortfolioSimulation({
    indexLevel: fs.indexLevel,
    stocks: fs.stocks,
    changesMap: fs.scenarioMoves,
  });

  const activeSymbols = Object.keys(fs.scenarioMoves);
  els.activeMoversCount.textContent = activeSymbols.length;

  const bySymbol = new Map(sim.items.map((it) => [it.symbol, it]));

  if (!activeSymbols.length) {
    els.activeMoversList.innerHTML = `
      <div class="empty-movers">
        <p>No active movers</p>
        <span>Use a preset, apply a sector shock, or add stocks above.</span>
      </div>
    `;
  } else {
    const sortedSyms = [...activeSymbols].sort(
      (a, b) => Math.abs(bySymbol.get(b)?.deltaPoints || 0) - Math.abs(bySymbol.get(a)?.deltaPoints || 0)
    );

    els.activeMoversList.innerHTML = sortedSyms
      .map((sym) => {
        const item = bySymbol.get(sym);
        if (!item) return '';
        const val = Number(fs.scenarioMoves[sym]) || 0;
        const cls = item.deltaPoints > 1e-6 ? 'pos' : item.deltaPoints < -1e-6 ? 'neg' : '';
        return `
          <div class="mover-item" data-sym="${escapeHtml(sym)}">
            <div class="mover-top">
              <div>
                <button class="mover-sym mover-sym-link" type="button" title="Compare ${escapeHtml(sym)} performance">${escapeHtml(sym)}</button>
                <span class="mover-w tabular">${item.effectiveWeightPct.toFixed(2)}%</span>
              </div>
              <div class="mover-right">
                <span class="mover-pts tabular ${cls}">${escapeHtml(fmt.formatDelta(item.deltaPoints))}</span>
                <button class="mover-remove" type="button" aria-label="Remove ${escapeHtml(sym)}">×</button>
              </div>
            </div>
            <div class="mover-controls">
              <input class="range-slider mover-slider" type="range" min="-20" max="20" step="0.1" value="${Math.max(
                -20,
                Math.min(20, val)
              )}" />
              <input class="mover-pct-input tabular" type="number" step="0.1" min="-50" max="100" value="${val}" />
            </div>
          </div>
        `;
      })
      .join('');

    els.activeMoversList.querySelectorAll('.mover-item').forEach((row) => {
      const sym = row.getAttribute('data-sym');
      const slider = row.querySelector('.mover-slider');
      const numInput = row.querySelector('.mover-pct-input');
      const ptsEl = row.querySelector('.mover-pts');
      const removeBtn = row.querySelector('.mover-remove');
      const symLink = row.querySelector('.mover-sym-link');

      symLink?.addEventListener('click', () => navigateToStock(sym));

      const updateVal = (next) => {
        const clean = Number.isFinite(next) ? Math.round(next * 100) / 100 : 0;
        fs.scenarioMoves[sym] = clean;
        const nextSim = calcPortfolioSimulation({
          indexLevel: fs.indexLevel,
          stocks: fs.stocks,
          changesMap: fs.scenarioMoves,
        });
        const nextItem = nextSim.items.find((it) => it.symbol === sym);
        ptsEl.textContent = fmt.formatDelta(nextItem.deltaPoints);
        setToneClass(ptsEl, nextItem.deltaPoints);
        renderScenarioOutputs(nextSim);
        updateBadges();
        updateResetVisibility();
      };

      slider.addEventListener('input', () => {
        const v = Number(slider.value);
        numInput.value = v;
        updateVal(v);
      });

      numInput.addEventListener('input', () => {
        const v = Number(numInput.value);
        if (Number.isFinite(v)) {
          slider.value = Math.max(-20, Math.min(20, v));
          updateVal(v);
        }
      });

      removeBtn.addEventListener('click', () => {
        delete fs.scenarioMoves[sym];
        renderScenarioView();
        updateBadges();
        updateResetVisibility();
      });
    });
  }

  renderScenarioOutputs(sim);
}

function updateBadges() {
  const count = Object.keys(getFundState().scenarioMoves).length;
  els.scenarioCountBadge.textContent = count;
  els.scenarioCountBadge.hidden = count === 0;
}

function updateResetVisibility() {
  const fund = getActiveFund();
  const fs = getFundState();
  const hasScenario = Object.keys(fs.scenarioMoves).length > 0;
  const changedBase = Math.abs(fs.indexLevel - fund.defaultLevel) > 0.001;
  const changedMove = Math.abs(fs.changePct - 2) > 0.001 || fs.selectedSymbol !== fund.defaultSelected;
  els.resetAllBtn.hidden = !(hasScenario || changedBase || fs.isDirtyData || changedMove);
}

function renderModalTable() {
  const fs = getFundState();
  const total = getTotalWeight(fs.stocks);
  els.modalTotalWeight.textContent = `${total.toFixed(2)}%`;
  els.modalTotalWeight.classList.toggle('neg', Math.abs(total - 100) > 0.05);

  const ranked = getRankedStocks();
  els.modalTableBody.innerHTML = ranked
    .map(
      (s) => `
      <tr data-sym="${escapeHtml(s.symbol)}">
        <td><strong>${escapeHtml(s.symbol)}</strong></td>
        <td>${escapeHtml(s.name)}</td>
        <td>${escapeHtml(s.sector)}</td>
        <td class="num">
          <input class="modal-num-input modal-w tabular" type="number" step="0.01" min="0" value="${s.weight.toFixed(2)}" />
        </td>
        <td class="num">
          <input class="modal-num-input modal-p tabular" type="number" step="1" min="1" value="${s.price}" />
        </td>
      </tr>
    `
    )
    .join('');

  els.modalTableBody.querySelectorAll('tr').forEach((tr) => {
    const sym = tr.getAttribute('data-sym');
    const stock = getStock(sym);
    const wIn = tr.querySelector('.modal-w');
    const pIn = tr.querySelector('.modal-p');

    wIn.addEventListener('change', () => {
      const v = Number(wIn.value);
      if (Number.isFinite(v) && v >= 0) {
        stock.weight = Math.round(v * 100) / 100;
        fs.isDirtyData = true;
        const t = getTotalWeight(fs.stocks);
        els.modalTotalWeight.textContent = `${t.toFixed(2)}%`;
        els.modalTotalWeight.classList.toggle('neg', Math.abs(t - 100) > 0.05);
        populateCompareSelect();
        render();
      }
    });

    pIn.addEventListener('change', () => {
      const v = Number(pIn.value);
      if (Number.isFinite(v) && v > 0) {
        stock.price = Math.round(v * 100) / 100;
        fs.isDirtyData = true;
        render();
      }
    });
  });
}

function showCsvFeedback(msg) {
  els.csvFeedback.textContent = msg;
  els.csvFeedback.hidden = false;
}

function applyCsvText(text) {
  const fs = getFundState();
  const result = parseWeightsCsv(text, fs.stocks);
  fs.stocks = result.stocks;
  fs.isDirtyData = true;
  const parts = [`Updated ${result.updatedCount} stock${result.updatedCount === 1 ? '' : 's'}.`];
  if (result.unknownSymbols.length) {
    parts.push(`Ignored unknown: ${result.unknownSymbols.slice(0, 6).join(', ')}.`);
  }
  if (result.skippedCount) {
    parts.push(`Skipped ${result.skippedCount} invalid row(s).`);
  }
  showCsvFeedback(parts.join(' '));
  populateCompareSelect();
  renderModalTable();
  render();
}

const stockDetail = createStockDetailController({
  rootEl: els.stockDetailView,
  getFundStates: () => state.fundStates,
  getActiveFund,
  onBack: () => navigateHome(),
  onSimulateInFund: (fundId, symbol) => {
    if (state.fundStates[fundId]) {
      state.activeFundId = fundId;
      const fs = state.fundStates[fundId];
      if (fs.stocks.some((s) => s.symbol === symbol)) {
        fs.selectedSymbol = symbol;
      }
      state.mode = 'single';
      renderFundSwitcher();
      populateStaticSelects();
      populateCompareSelect();
    }
    navigateHome();
  },
  onSelectPrimaryStock: (symbol) => navigateToStock(symbol, { resetCurrency: false }),
  onHoverTooltip: handleTooltip,
});

const macroDashboard = createMacroDashboardController({
  rootEl: els.macroDashboardView,
  onBack: () => navigateHome(),
  onSwitchCountry: (country) => navigateToMacro(country),
  onCompareBenchmark: (benchmarkId) => navigateToStock(benchmarkId),
  onHoverTooltip: handleTooltip,
});

const retirementView = createRetirementViewController({
  rootEl: els.retirementView,
  onBack: () => navigateHome(),
  onSwitchCountry: (country) => navigateToRetirement(country),
  onHoverTooltip: handleTooltip,
});

const netWorthView = createNetWorthViewController({
  rootEl: els.netWorthView,
  onBack: () => navigateHome(),
  onHoverTooltip: handleTooltip,
});

const overlapView = createOverlapViewController({
  rootEl: els.overlapView,
  getFundStates: () => state.fundStates,
  onSelectStock: (sym) => navigateToStock(sym),
  onHoverTooltip: handleTooltip,
});

function buildCurrentPdfContext() {
  const fund = getActiveFund();
  const fs = getFundState();
  const fmt = getFmt();
  const totalWeight = getTotalWeight(fs.stocks);
  const stock = getStock(fs.selectedSymbol);
  const effWeight = totalWeight > 0 ? (stock.weight / totalWeight) * 100 : 0;

  return {
    route: state.route,
    mode: state.mode,
    single: {
      fund: { ticker: fund.ticker, shortName: fund.shortName },
      indexLevelFormatted: fmt.formatValue(fs.indexLevel, 2),
      selectedSymbol: stock.symbol,
      selectedName: stock.name,
      weightPct: `${effWeight.toFixed(2)}%`,
      changePctFormatted: formatSigned(fs.changePct, 2, '%'),
      compareSymbol: fs.compareSymbol,
      explorerTab: state.explorerTab,
      sectorFilter: fs.sectorFilter,
      searchFilter: fs.searchFilter,
      isDirtyData: fs.isDirtyData,
    },
    scenario: {
      fund: { ticker: fund.ticker, shortName: fund.shortName },
      indexLevelFormatted: fmt.formatValue(fs.indexLevel, 2),
      movers: Object.entries(fs.scenarioMoves).map(([symbol, changePct]) => ({
        symbol,
        changePct,
      })),
      isDirtyData: fs.isDirtyData,
    },
    overlap: overlapView.getExportContext(),
    stock: stockDetail.getExportContext(),
    macro: macroDashboard.getExportContext(),
    retirement: retirementView.getExportContext(),
    networth: netWorthView.getExportContext(),
  };
}

const pdfExporter = createPdfExporter({
  headerEl: els.pdfReportHeader,
  getContext: buildCurrentPdfContext,
  onBeforeExport: () => {
    handleTooltip(null, null);
    document.querySelectorAll('.picker-dropdown').forEach((dd) => {
      dd.hidden = true;
    });
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
  },
});

function navigateToNetWorth({ pushHash = true } = {}) {
  handleTooltip(null, null);
  state.route = 'networth';
  const targetHash = '#/networth';
  if (pushHash && window.location.hash !== targetHash) {
    window.location.hash = targetHash;
  }
  netWorthView.open();
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function navigateToRetirement(country = state.retireCountry, { pushHash = true } = {}) {
  const valid = country === 'aus' ? 'aus' : 'india';
  handleTooltip(null, null);
  state.route = 'retirement';
  state.retireCountry = valid;
  const targetHash = `#/retirement/${valid}`;
  if (pushHash && window.location.hash !== targetHash) {
    window.location.hash = targetHash;
  }
  retirementView.open(valid);
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function navigateToMacro(country = 'india', { pushHash = true } = {}) {
  const valid = country === 'us' || country === 'aus' ? country : 'india';
  handleTooltip(null, null);
  state.route = 'macro';
  state.macroCountry = valid;
  const targetHash = `#/${valid}`;
  if (pushHash && window.location.hash !== targetHash) {
    window.location.hash = targetHash;
  }
  macroDashboard.open(valid);
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function navigateToStock(symbol, { resetCurrency = true, pushHash = true } = {}) {
  const cleanSym = String(symbol || '').trim().toUpperCase();
  if (!cleanSym) return;
  handleTooltip(null, null);
  state.route = 'stock';
  state.detailSymbol = cleanSym;
  if (pushHash) {
    const targetHash = `#/stock/${encodeURIComponent(cleanSym)}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
  }
  stockDetail.open(cleanSym, { resetCurrency });
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function navigateHome({ pushHash = true } = {}) {
  handleTooltip(null, null);
  state.route = 'home';
  if (pushHash && window.location.hash && window.location.hash !== '#/') {
    window.location.hash = '#/';
  }
  render();
}

function syncRouteFromHash() {
  const hash = window.location.hash || '';
  if (/^#\/overlap(?:[/?#]|$)/i.test(hash)) {
    handleTooltip(null, null);
    state.route = 'home';
    state.mode = 'overlap';
    render();
    return;
  }
  if (/^#\/networth(?:[/?#]|$)/i.test(hash)) {
    navigateToNetWorth({ pushHash: false });
    return;
  }
  const retireMatch = hash.match(/^#\/retirement(?:\/(india|aus))?(?:[/?#]|$)/i);
  if (retireMatch) {
    const c = (retireMatch[1] || state.retireCountry || 'india').toLowerCase();
    navigateToRetirement(c, { pushHash: false });
    return;
  }
  const macroMatch = hash.match(/^#\/(india|us|aus)(?:[/?#]|$)/i);
  if (macroMatch) {
    navigateToMacro(macroMatch[1].toLowerCase(), { pushHash: false });
    return;
  }
  const match = hash.match(/^#\/(?:stock|etf)\/([^/?#]+)/i);
  if (match) {
    const sym = decodeURIComponent(match[1]).toUpperCase();
    navigateToStock(sym, { resetCurrency: state.detailSymbol !== sym, pushHash: false });
  } else if (state.route !== 'home') {
    navigateHome({ pushHash: false });
  }
}

function render() {
  const fund = getActiveFund();
  const fs = getFundState();
  const totalWeight = getTotalWeight(fs.stocks);
  els.totalWeightDisplay.textContent = `${totalWeight.toFixed(2)}%`;
  els.totalWeightDisplay.classList.toggle('neg', Math.abs(totalWeight - 100) > 0.05);
  els.constituentCountDisplay.textContent = String(fs.stocks.length);
  els.allStocksCount.textContent = String(fs.stocks.length);
  els.snapshotLabel.textContent = fs.isDirtyData
    ? `${fund.name} · Custom dataset active`
    : `${fund.name} · ${fund.snapshotLabel}`;

  if (document.activeElement !== els.baseIndexInput) {
    els.baseIndexInput.value = fs.indexLevel.toFixed(2);
  }

  const isStockRoute = state.route === 'stock';
  const isMacroRoute = state.route === 'macro';
  const isRetireRoute = state.route === 'retirement';
  const isNetWorthRoute = state.route === 'networth';
  const isHomeRoute = !isStockRoute && !isMacroRoute && !isRetireRoute && !isNetWorthRoute;
  const isSingle = state.mode === 'single';
  const isScenario = state.mode === 'scenario';
  const isOverlap = state.mode === 'overlap';

  els.modeBar.hidden = !isHomeRoute;
  els.singleView.hidden = !isHomeRoute || !isSingle;
  els.scenarioView.hidden = !isHomeRoute || !isScenario;
  els.overlapView.hidden = !isHomeRoute || !isOverlap;
  els.stockDetailView.hidden = !isStockRoute;
  els.macroDashboardView.hidden = !isMacroRoute;
  els.retirementView.hidden = !isRetireRoute;
  els.netWorthView.hidden = !isNetWorthRoute;
  els.compareFundBtn.hidden = isStockRoute && state.detailSymbol === getFundAssetId(fund.id);
  els.openRetirementBtn.classList.toggle('is-active', isRetireRoute);
  els.openNetWorthBtn?.classList.toggle('is-active', isNetWorthRoute);

  els.macroNavSwitcher.querySelectorAll('[data-macro-country]').forEach((btn) => {
    const active = isMacroRoute && btn.getAttribute('data-macro-country') === state.macroCountry;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  els.modeSingleBtn.classList.toggle('is-active', isSingle);
  els.modeSingleBtn.setAttribute('aria-selected', String(isSingle));
  els.modeScenarioBtn.classList.toggle('is-active', isScenario);
  els.modeScenarioBtn.setAttribute('aria-selected', String(isScenario));
  els.modeOverlapBtn.classList.toggle('is-active', isOverlap);
  els.modeOverlapBtn.setAttribute('aria-selected', String(isOverlap));

  updateBadges();
  updateResetVisibility();

  if (isNetWorthRoute) {
    els.footerNote.textContent =
      'Annual Net Worth Calculator using FY 2026–27 Australian Stage 3 tax brackets + 2% Medicare Levy, 12% SG super ($32,500 concessional cap, 15% contributions tax), and Preservation Age 60 lock-in. Estimates only — not financial advice.';
  } else if (isRetireRoute) {
    els.footerNote.textContent =
      'Educational planning tool using FY 2026–27 statutory baselines (Australia: 12% SG, A$32,500 concessional cap, Preservation Age 60, Age Pension assets test from 67; India: EPF 8.25%, PPF 7.1% / ₹1.5L cap, NPS 60/40 & pre-60 20/80 annuity rules). Returns, taxes, and pension thresholds are simplified estimates — not financial advice.';
  } else if (isMacroRoute) {
    els.footerNote.textContent = macroDashboard.getFooterNote();
  } else if (isStockRoute) {
    els.footerNote.textContent =
      'Live historical closing prices and FX rates (USD/INR, USD/AUD, AUD/INR) are fetched from Yahoo Finance via /api/history (15-minute server cache) with automatic modeled fallback when offline. Raw mode compares native currencies; USD, AUD, and INR modes convert every series date-by-date using historical FX rates.';
    stockDetail.render();
  } else if (isOverlap) {
    els.footerNote.textContent =
      'Look-through holdings: NDIA.AX/INDY/NIFTYBEES use live NIFTY 50 weights; INCO uses live 29-stock holdings; IIND.AX uses Betashares’ official Dec 24, 2026 CSV (30 equities, cash excluded). TATAMOTORS and TMPV are merged automatically via ticker alias.';
    overlapView.render();
  } else {
    els.footerNote.textContent = fund.footerNote;
    if (isSingle) {
      renderSingleView();
    } else {
      renderScenarioView();
    }
  }
}

function switchFund(nextFundId) {
  if (!state.fundStates[nextFundId]) return;
  const changed = nextFundId !== state.activeFundId;
  state.activeFundId = nextFundId;
  handleTooltip(null, null);
  if (
    state.route === 'stock' ||
    state.route === 'macro' ||
    state.route === 'retirement' ||
    state.route === 'networth'
  ) {
    state.route = 'home';
    if (window.location.hash && window.location.hash !== '#/') {
      window.location.hash = '#/';
    }
  } else if (!changed) {
    return;
  }
  renderFundSwitcher();
  populateStaticSelects();
  populateCompareSelect();
  render();
}

function bindEvents() {
  // Brand home link
  els.brandHomeBtn.addEventListener('click', () => {
    if (state.route !== 'home') navigateHome();
  });
  els.brandHomeBtn.addEventListener('keydown', (ev) => {
    if ((ev.key === 'Enter' || ev.key === ' ') && state.route !== 'home') {
      ev.preventDefault();
      navigateHome();
    }
  });

  // Open selected stock comparison page from sidebar card
  els.openSelectedStockBtn.addEventListener('click', () => {
    navigateToStock(getFundState().selectedSymbol);
  });

  // Open active ETF / index comparison page from top bar
  els.compareFundBtn.addEventListener('click', () => {
    navigateToStock(getFundAssetId(getActiveFund().id));
  });

  // Open Macro & Market Indicators dashboards (India / US / AUS)
  els.macroNavSwitcher.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-macro-country]');
    if (!btn) return;
    const country = btn.getAttribute('data-macro-country');
    if (state.route === 'macro' && state.macroCountry === country) {
      navigateHome();
    } else {
      navigateToMacro(country);
    }
  });

  // Open Retirement Calculator (India & Australia)
  els.openRetirementBtn.addEventListener('click', () => {
    if (state.route === 'retirement') navigateHome();
    else navigateToRetirement(state.retireCountry);
  });

  // Open Annual Net Worth Calculator
  els.openNetWorthBtn?.addEventListener('click', () => {
    if (state.route === 'networth') navigateHome();
    else navigateToNetWorth();
  });

  // Browser back/forward hash routing
  window.addEventListener('hashchange', syncRouteFromHash);

  // Fund switcher
  els.fundSwitcher.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-fund]');
    if (!btn) return;
    switchFund(btn.getAttribute('data-fund'));
  });

  // Base index level
  els.baseIndexInput.addEventListener('change', () => {
    const fs = getFundState();
    const v = Number(els.baseIndexInput.value);
    if (Number.isFinite(v) && v > 0) {
      fs.indexLevel = v;
      render();
    } else {
      els.baseIndexInput.value = fs.indexLevel.toFixed(2);
    }
  });

  // Mode toggle
  els.modeSingleBtn.addEventListener('click', () => {
    state.mode = 'single';
    handleTooltip(null, null);
    render();
  });

  els.modeScenarioBtn.addEventListener('click', () => {
    const fs = getFundState();
    state.mode = 'scenario';
    handleTooltip(null, null);
    // Seed with a helpful example if completely empty on first visit
    if (Object.keys(fs.scenarioMoves).length === 0) {
      fs.scenarioMoves = { [fs.selectedSymbol]: fs.changePct };
    }
    render();
  });

  els.modeOverlapBtn.addEventListener('click', () => {
    state.mode = 'overlap';
    handleTooltip(null, null);
    if (window.location.hash !== '#/overlap') {
      window.location.hash = '#/overlap';
    }
    render();
  });

  // Reset all (for active fund)
  els.resetAllBtn.addEventListener('click', () => {
    const fund = getActiveFund();
    state.fundStates[fund.id] = createInitialFundState(fund);
    populateStaticSelects();
    populateCompareSelect();
    render();
  });

  // Stock picker (single mode)
  els.stockSearchInput.addEventListener('focus', () => {
    els.stockSearchInput.select();
    renderPickerDropdown(els.stockDropdown, '', (sym) => {
      getFundState().selectedSymbol = sym;
      populateCompareSelect();
      render();
    });
  });

  els.stockSearchInput.addEventListener('input', () => {
    renderPickerDropdown(els.stockDropdown, els.stockSearchInput.value, (sym) => {
      getFundState().selectedSymbol = sym;
      populateCompareSelect();
      render();
    });
  });

  els.stockSearchInput.addEventListener('blur', () => {
    setTimeout(() => {
      els.stockDropdown.hidden = true;
      const stock = getStock(getFundState().selectedSymbol);
      els.stockSearchInput.value = `${stock.symbol} — ${stock.name}`;
    }, 120);
  });

  // Unit tabs (% vs ₹)
  els.unitPctBtn.addEventListener('click', () => {
    state.inputUnit = 'pct';
    els.unitPctBtn.classList.add('is-active');
    els.unitPriceBtn.classList.remove('is-active');
    els.pctInputRow.hidden = false;
    els.priceInputRow.hidden = true;
  });

  els.unitPriceBtn.addEventListener('click', () => {
    state.inputUnit = 'price';
    els.unitPriceBtn.classList.add('is-active');
    els.unitPctBtn.classList.remove('is-active');
    els.pctInputRow.hidden = true;
    els.priceInputRow.hidden = false;
    els.targetPriceInput.focus();
  });

  // % Change & Slider & Price inputs
  els.changeSlider.addEventListener('input', () => {
    getFundState().changePct = Number(els.changeSlider.value);
    renderSingleView();
    updateResetVisibility();
  });

  els.changePctInput.addEventListener('input', () => {
    const v = Number(els.changePctInput.value);
    if (Number.isFinite(v)) {
      getFundState().changePct = Math.max(-99.9, Math.min(500, v));
      renderSingleView();
      updateResetVisibility();
    }
  });

  els.targetPriceInput.addEventListener('input', () => {
    const fs = getFundState();
    const p = Number(els.targetPriceInput.value);
    const stock = getStock(fs.selectedSymbol);
    if (Number.isFinite(p) && p > 0 && stock.price > 0) {
      fs.changePct = Math.round(((p / stock.price - 1) * 100) * 100) / 100;
      renderSingleView();
      updateResetVisibility();
    }
  });

  // Quick move chips
  els.quickMoveChips.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      getFundState().changePct = Number(chip.getAttribute('data-move'));
      renderSingleView();
      updateResetVisibility();
    });
  });

  // Compare select
  els.compareSelect.addEventListener('change', () => {
    getFundState().compareSymbol = els.compareSelect.value;
    renderSingleView();
  });

  // Reverse calculator
  els.targetPointsInput.addEventListener('input', () => {
    const v = Number(els.targetPointsInput.value);
    if (Number.isFinite(v)) {
      getFundState().targetPoints = v;
      renderSingleView();
    }
  });

  // Explorer tabs & filters
  document.querySelectorAll('[data-explorer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.explorerTab = btn.getAttribute('data-explorer');
      document.querySelectorAll('[data-explorer]').forEach((b) =>
        b.classList.toggle('is-active', b === btn)
      );
      els.sectorFilter.hidden = state.explorerTab === 'sectors';
      els.tableSearch.hidden = state.explorerTab === 'sectors';
      renderExplorer();
    });
  });

  els.sectorFilter.addEventListener('change', () => {
    getFundState().sectorFilter = els.sectorFilter.value;
    renderExplorer();
  });

  els.tableSearch.addEventListener('input', () => {
    getFundState().searchFilter = els.tableSearch.value;
    renderExplorer();
  });

  // Scenario presets
  els.presetList.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-preset]');
    if (!btn) return;
    const fund = getActiveFund();
    const fs = getFundState();
    const preset = fund.presets.find((p) => p.id === btn.getAttribute('data-preset'));
    if (!preset) return;
    if (preset.all !== undefined) {
      fs.scenarioMoves = Object.fromEntries(fs.stocks.map((s) => [s.symbol, preset.all]));
    } else {
      fs.scenarioMoves = { ...preset.moves };
    }
    render();
  });

  // Sector shock
  els.applyShockBtn.addEventListener('click', () => {
    const fs = getFundState();
    const sector = els.shockSectorSelect.value;
    const pct = Number(els.shockPctInput.value);
    if (!sector || !Number.isFinite(pct)) return;
    for (const s of fs.stocks) {
      if (s.sector === sector) {
        fs.scenarioMoves[s.symbol] = pct;
      }
    }
    render();
  });

  els.clearScenarioBtn.addEventListener('click', () => {
    getFundState().scenarioMoves = {};
    render();
  });

  // Scenario add picker
  const addMover = (sym) => {
    const fs = getFundState();
    if (fs.scenarioMoves[sym] === undefined) {
      fs.scenarioMoves[sym] = 1;
    }
    els.scenarioAddInput.value = '';
    render();
  };

  els.scenarioAddInput.addEventListener('focus', () => {
    renderPickerDropdown(
      els.scenarioAddDropdown,
      els.scenarioAddInput.value,
      addMover,
      new Set(Object.keys(getFundState().scenarioMoves))
    );
  });

  els.scenarioAddInput.addEventListener('input', () => {
    renderPickerDropdown(
      els.scenarioAddDropdown,
      els.scenarioAddInput.value,
      addMover,
      new Set(Object.keys(getFundState().scenarioMoves))
    );
  });

  els.scenarioAddInput.addEventListener('blur', () => {
    setTimeout(() => {
      els.scenarioAddDropdown.hidden = true;
    }, 120);
  });

  // Data modal
  els.openDataModalBtn.addEventListener('click', () => {
    els.csvFeedback.hidden = true;
    renderModalTable();
    els.dataModal.showModal();
  });

  // Export current view to PDF
  els.exportPdfBtn?.addEventListener('click', () => {
    pdfExporter.exportPdf();
  });

  const closeModal = () => els.dataModal.close();
  els.closeDataModalBtn.addEventListener('click', closeModal);
  els.doneDataModalBtn.addEventListener('click', closeModal);
  els.dataModal.addEventListener('click', (ev) => {
    if (ev.target === els.dataModal) closeModal();
  });

  els.normalizeBtn.addEventListener('click', () => {
    const fs = getFundState();
    fs.stocks = normalizeWeights(fs.stocks);
    fs.isDirtyData = true;
    populateCompareSelect();
    renderModalTable();
    render();
    showCsvFeedback('Normalized all constituent weights to sum to exactly 100.00%.');
  });

  els.applyCsvPasteBtn.addEventListener('click', () => {
    if (!els.csvPasteInput.value.trim()) return;
    applyCsvText(els.csvPasteInput.value);
    els.csvPasteInput.value = '';
  });

  els.csvFileInput.addEventListener('change', async () => {
    const file = els.csvFileInput.files?.[0];
    if (!file) return;
    const text = await file.text();
    applyCsvText(text);
    els.csvFileInput.value = '';
  });

  els.exportCsvBtn.addEventListener('click', () => {
    const fund = getActiveFund();
    const blob = new Blob([toCsv(getFundState().stocks)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fund.csvFilename;
    a.click();
    URL.revokeObjectURL(url);
  });

  els.restoreDefaultsBtn.addEventListener('click', () => {
    const fund = getActiveFund();
    const fs = getFundState();
    fs.stocks = fund.stocks.map((s) => ({ ...s }));
    fs.indexLevel = fund.defaultLevel;
    fs.isDirtyData = false;
    populateCompareSelect();
    renderModalTable();
    render();
    showCsvFeedback(`Restored default December 2026 ${fund.ticker} snapshot.`);
  });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (state.route === 'stock') stockDetail.render();
      else if (state.mode === 'single' && state.explorerTab === 'treemap') renderExplorer();
      else if (state.mode === 'scenario') renderScenarioView();
    }, 120);
  });
}

// Init
renderFundSwitcher();
populateStaticSelects();
populateCompareSelect();
bindEvents();
syncRouteFromHash();
if (state.route === 'home') {
  render();
}
