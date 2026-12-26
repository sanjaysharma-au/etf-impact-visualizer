/**
 * Multi-ETF & ADR Portfolio Overlap / Look-Through X-Ray View Controller.
 */

import {
  PORTFOLIO_PRESETS,
  QUICK_OVERLAP_IDS,
  buildOverlapInstrumentCatalog,
  buildResolvedInstrumentEntry,
  createCustomHoldingEntry,
} from '../data/etfHoldings.js';
import { computePortfolioOverlap, withRunningTotal } from '../engine/overlap.js';
import {
  renderOverlapHoldingsChart,
  renderOverlapSectorChart,
} from '../charts/overlapCharts.js';

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatMoney(val) {
  const n = Number(val) || 0;
  return `$${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

export function createOverlapViewController({
  rootEl,
  getFundStates,
  onSelectStock,
  onHoverTooltip,
}) {
  const viewState = {
    inputMode: 'percent', // 'percent' | 'amount'
    activePresetId: PORTFOLIO_PRESETS[0].id,
    allocations: PORTFOLIO_PRESETS[0].allocations.map((a) => ({ ...a })),
    customItems: [],
    chartFilter: 'top15', // 'top15' | 'all' | 'overlap'
    tableFilter: 'all', // 'all' | 'overlap' | fundId
    searchQuery: '',
  };

  let bound = false;
  let lastSnapshot = null;

  const dom = {
    presets: rootEl.querySelector('#overlapPresets'),
    inputModeSwitcher: rootEl.querySelector('#overlapInputModeSwitcher'),
    allocList: rootEl.querySelector('#overlapAllocList'),
    addInput: rootEl.querySelector('#overlapAddInput'),
    addDropdown: rootEl.querySelector('#overlapAddDropdown'),
    addPills: rootEl.querySelector('#overlapAddPills'),
    pairwiseBox: rootEl.querySelector('#overlapPairwiseBox'),
    kpiGrid: rootEl.querySelector('#overlapKpiGrid'),
    chartFilter: rootEl.querySelector('#overlapChartFilter'),
    holdingsChart: rootEl.querySelector('#overlapHoldingsChart'),
    sectorChart: rootEl.querySelector('#overlapSectorChart'),
    tableFilters: rootEl.querySelector('#overlapTableFilters'),
    tableSearch: rootEl.querySelector('#overlapTableSearch'),
    tableHead: rootEl.querySelector('#overlapTableHead'),
    tableBody: rootEl.querySelector('#overlapTableBody'),
    tableCount: rootEl.querySelector('#overlapTableCount'),
  };

  function getCatalog() {
    return buildOverlapInstrumentCatalog(getFundStates?.(), viewState.customItems);
  }

  async function lookupLiveInstrument(targetId, querySymbol) {
    try {
      const resp = await fetch(`/api/instrument?symbol=${encodeURIComponent(querySymbol)}`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      const idx = viewState.customItems.findIndex((c) => c.id === targetId);
      if (idx === -1) return;
      if (data?.ok && data.instrument) {
        viewState.customItems[idx] = buildResolvedInstrumentEntry(data.instrument, targetId);
      } else {
        viewState.customItems[idx] = {
          ...viewState.customItems[idx],
          snapshotNote: `Direct holding · 100% ${targetId}`,
        };
      }
      updateOutputs();
    } catch {
      const idx = viewState.customItems.findIndex((c) => c.id === targetId);
      if (idx === -1) return;
      viewState.customItems[idx] = {
        ...viewState.customItems[idx],
        snapshotNote: `Direct holding · 100% ${targetId}`,
      };
      updateOutputs();
    }
  }

  function addInstrumentById(id, { isCustom = false, rawTicker = '' } = {}) {
    let targetId = id;
    let shouldLookup = false;
    const cleanSym = String(rawTicker || id || '').trim().toUpperCase();
    if (isCustom) {
      const entry = {
        ...createCustomHoldingEntry(cleanSym),
        snapshotNote: 'Looking up ETF holdings on Yahoo…',
      };
      targetId = entry.id;
      if (!targetId) return;
      if (!viewState.customItems.some((c) => c.id === targetId)) {
        viewState.customItems.push(entry);
        shouldLookup = true;
      }
    }
    if (!targetId || viewState.allocations.some((a) => a.fundId === targetId)) return;
    viewState.allocations.push({
      fundId: targetId,
      amount: viewState.inputMode === 'amount' ? 20000 : 20,
    });
    viewState.activePresetId = null;
    if (dom.addInput) dom.addInput.value = '';
    if (dom.addDropdown) dom.addDropdown.hidden = true;
    updateOutputs();
    if (shouldLookup) {
      lookupLiveInstrument(targetId, cleanSym);
    }
  }

  function renderAddDropdown(query = '') {
    if (!dom.addDropdown) return;
    const catalog = getCatalog();
    const activeIds = new Set(viewState.allocations.map((a) => a.fundId));
    const q = String(query || '').trim().toLowerCase();

    const available = catalog.filter((item) => {
      if (activeIds.has(item.id)) return false;
      if (!q) return true;
      return (
        item.id.toLowerCase().includes(q) ||
        item.ticker.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.exchange.toLowerCase().includes(q)
      );
    });

    const groups = [
      { label: 'ETFs (Look-Through)', items: available.filter((i) => i.kind === 'etf') },
      { label: 'Indexes (Look-Through)', items: available.filter((i) => i.kind === 'index') },
      { label: 'India ADRs (NYSE · USD)', items: available.filter((i) => i.kind === 'adr') },
      {
        label: 'India Stocks (NSE · INR)',
        items: available.filter((i) => i.kind === 'stock' && i.region === 'india').slice(0, 12),
      },
      {
        label: 'Global Stocks (US / ASX)',
        items: available.filter((i) => i.kind === 'stock' && i.region === 'global').slice(0, 12),
      },
    ];

    const htmlParts = [];
    for (const grp of groups) {
      if (!grp.items.length) continue;
      htmlParts.push(`<div class="picker-group-label">${escapeHtml(grp.label)}</div>`);
      for (const item of grp.items) {
        const badge =
          item.kind === 'index'
            ? 'INDEX'
            : item.kind === 'adr'
              ? 'ADR'
              : item.kind === 'etf'
                ? `${item.currency} · ${item.merPct.toFixed(2)}%`
                : `${item.exchange} · ${item.currency}`;
        htmlParts.push(`
          <button
            type="button"
            class="picker-option"
            role="option"
            data-ov-pick="${escapeHtml(item.id)}"
          >
            <div class="picker-opt-main">
              <span class="picker-opt-sym">${escapeHtml(item.ticker)}</span>
              <span class="picker-opt-name">${escapeHtml(item.name)}</span>
            </div>
            <span class="picker-opt-w tabular">${escapeHtml(badge)}</span>
          </button>
        `);
      }
    }

    const cleanSym = String(query || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9.\-&]/g, '')
      .slice(0, 16);
    const exactExists =
      catalog.some((i) => i.id.toUpperCase() === cleanSym || i.ticker.toUpperCase() === cleanSym) ||
      activeIds.has(cleanSym);

    if (cleanSym && !exactExists) {
      htmlParts.push(`<div class="picker-group-label">Custom Ticker</div>`);
      htmlParts.push(`
        <button
          type="button"
          class="picker-option"
          role="option"
          data-ov-custom="${escapeHtml(cleanSym)}"
        >
          <div class="picker-opt-main">
            <span class="picker-opt-sym">+ Add "${escapeHtml(cleanSym)}"</span>
            <span class="picker-opt-name">Auto-detect ETF holdings or direct stock via Yahoo</span>
          </div>
          <span class="picker-opt-w">CUSTOM</span>
        </button>
      `);
    }

    if (!htmlParts.length) {
      dom.addDropdown.innerHTML = `<div class="empty-hint" style="padding:10px 12px;">No matching stocks, ETFs, or ADRs.</div>`;
    } else {
      dom.addDropdown.innerHTML = htmlParts.join('');
    }
    dom.addDropdown.hidden = false;
  }

  function renderControls(result, catalog) {
    const catalogMap = new Map(catalog.map((f) => [f.id, f]));

    dom.presets.innerHTML = PORTFOLIO_PRESETS.map(
      (p) => `
      <button
        class="preset-btn ${viewState.activePresetId === p.id ? 'is-active' : ''}"
        data-ov-preset="${escapeHtml(p.id)}"
        type="button"
      >${escapeHtml(p.label)}</button>
    `
    ).join('');

    dom.inputModeSwitcher.innerHTML = [
      { id: 'percent', label: 'Weights (%)' },
      { id: 'amount', label: 'Amounts ($)' },
    ]
      .map(
        (m) => `
        <button
          class="mini-tab ${viewState.inputMode === m.id ? 'is-active' : ''}"
          data-ov-mode="${m.id}"
          type="button"
          aria-pressed="${viewState.inputMode === m.id}"
        >${escapeHtml(m.label)}</button>
      `
      )
      .join('');

    const totalRaw = viewState.allocations.reduce(
      (s, a) => s + Math.max(0, Number(a.amount) || 0),
      0
    );

    dom.allocList.innerHTML = viewState.allocations.length
      ? viewState.allocations
          .map((a) => {
            const meta = catalogMap.get(a.fundId);
            if (!meta) return '';
            const pct = totalRaw > 0 ? (Math.max(0, Number(a.amount) || 0) / totalRaw) * 100 : 0;
            return `
            <div class="overlap-alloc-row">
              <div class="overlap-alloc-info">
                <span class="compare-dot" style="background:${escapeHtml(meta.color)}"></span>
                <div>
                  <div class="overlap-alloc-sym">${escapeHtml(meta.ticker)} <span class="cur-mini-badge">${escapeHtml(meta.currency)}</span></div>
                  <div class="overlap-alloc-sub">${escapeHtml(meta.snapshotNote)}</div>
                </div>
              </div>
              <div class="overlap-alloc-inputs">
                <input
                  type="text"
                  inputmode="decimal"
                  class="text-input compact tabular overlap-amt-input${viewState.inputMode === 'amount' ? ' is-amount' : ''}"
                  data-ov-fund="${escapeHtml(meta.id)}"
                  value="${a.amount}"
                />
                <span class="overlap-share-pct tabular">${pct.toFixed(1)}%</span>
                <button
                  class="compare-remove overlap-rm-btn"
                  type="button"
                  data-ov-remove="${escapeHtml(meta.id)}"
                  aria-label="Remove ${escapeHtml(meta.ticker)}"
                  ${viewState.allocations.length <= 1 ? 'disabled' : ''}
                >×</button>
              </div>
            </div>
          `;
          })
          .join('')
      : `<div class="empty-hint">Select at least one stock, ETF, or ADR below.</div>`;

    const activeIds = new Set(viewState.allocations.map((a) => a.fundId));
    dom.addPills.innerHTML = QUICK_OVERLAP_IDS.map((id) => catalogMap.get(id))
      .filter((f) => f && !activeIds.has(f.id))
      .map(
        (f) => `
        <button
          class="bench-pill overlap-etf-chip"
          type="button"
          data-ov-add="${escapeHtml(f.id)}"
        >
          <span>+ ${escapeHtml(f.ticker)}</span>
          <span class="bench-cur">${f.kind === 'index' ? 'INDEX' : f.kind === 'adr' ? 'ADR' : escapeHtml(f.currency)}</span>
        </button>
      `
      )
      .join('');

    if (result.pairwiseOverlaps.length === 0) {
      dom.pairwiseBox.innerHTML = `<div class="empty-hint">Add a second stock, ETF, or ADR to measure pairwise overlap.</div>`;
    } else {
      dom.pairwiseBox.innerHTML = result.pairwiseOverlaps
        .map(
          (p) => `
          <div class="overlap-pair-card">
            <div class="overlap-pair-head">
              <span>
                <span class="compare-dot" style="background:${escapeHtml(p.fundA.color)}"></span>
                <strong>${escapeHtml(p.fundA.ticker)}</strong>
                <span class="muted-cell">×</span>
                <span class="compare-dot" style="background:${escapeHtml(p.fundB.color)}"></span>
                <strong>${escapeHtml(p.fundB.ticker)}</strong>
              </span>
              <strong class="tabular overlap-pct-val">${p.overlapPct.toFixed(1)}%</strong>
            </div>
            <div class="overlap-pair-sub tabular">
              ${p.sharedCount} shared stocks${
                p.topShared.length
                  ? ` · Top: ${p.topShared
                      .slice(0, 4)
                      .map((s) => escapeHtml(s.symbol))
                      .join(', ')}`
                  : ''
              }
            </div>
          </div>
        `
        )
        .join('');
    }
  }

  function updateOutputs() {
    const catalog = getCatalog();
    const result = computePortfolioOverlap({
      allocations: viewState.allocations,
      funds: catalog,
      fundStates: getFundStates?.(),
    });
    renderControls(result, catalog);

    const { summary, holdings, sectors, activeFunds } = result;
    const isAmount = viewState.inputMode === 'amount';

    const topStock = summary.topStock;
    const topSub = topStock
      ? `${topStock.symbol} (${topStock.fundCount} fund${topStock.fundCount > 1 ? 's' : ''}) · Top 10: ${summary.top10WeightPct.toFixed(1)}%`
      : 'Add funds to analyze';

    dom.kpiGrid.innerHTML = `
      <article class="kpi-card">
        <div class="kpi-label">Unique Stocks Held</div>
        <div class="kpi-value tabular">${summary.uniqueStockCount}</div>
        <div class="kpi-sub tabular">${summary.activeFundCount} holding${summary.activeFundCount === 1 ? '' : 's'} · ${isAmount ? formatMoney(summary.totalAmount) : '100% total'}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Overlapping Stocks (2+)</div>
        <div class="kpi-value tabular ${summary.overlapStockCount > 0 ? 'pos' : ''}">${summary.overlapStockCount}</div>
        <div class="kpi-sub tabular">${summary.overlapWeightPct.toFixed(1)}% of portfolio${summary.tripleOverlapCount > 0 ? ` · ${summary.tripleOverlapCount} in 3+` : ''}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Largest Look-Through Holding</div>
        <div class="kpi-value tabular">${topStock ? `${topStock.combinedWeightPct.toFixed(2)}%` : '—'}</div>
        <div class="kpi-sub tabular">${escapeHtml(topSub)}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Blended Expense Ratio</div>
        <div class="kpi-value tabular">${summary.blendedMerPct.toFixed(2)}%</div>
        <div class="kpi-sub tabular">${isAmount ? `Est. ${formatMoney((summary.totalAmount * summary.blendedMerPct) / 100)}/yr fees` : 'Weighted MER across holdings'}</div>
      </article>
    `;

    // Chart filter switcher
    dom.chartFilter.innerHTML = [
      { id: 'top15', label: 'Top 15' },
      { id: 'all', label: `Show All (${holdings.length})` },
      { id: 'overlap', label: `Overlapping (${summary.overlapStockCount})` },
    ]
      .map(
        (c) => `
        <button
          class="mini-tab ${viewState.chartFilter === c.id ? 'is-active' : ''}"
          data-ov-chart-filter="${c.id}"
          type="button"
        >${escapeHtml(c.label)}</button>
      `
      )
      .join('');

    const chartHoldings =
      viewState.chartFilter === 'overlap' ? holdings.filter((h) => h.isOverlapping) : holdings;
    const chartRowCount =
      viewState.chartFilter === 'top15'
        ? Math.min(15, chartHoldings.length)
        : chartHoldings.length;
    const holdingsChartPanel = dom.holdingsChart?.closest('.chart-panel');
    if (holdingsChartPanel) {
      holdingsChartPanel.classList.toggle('is-tall-chart', chartRowCount > 22);
    }
    renderOverlapHoldingsChart(dom.holdingsChart, {
      holdings: chartHoldings,
      activeFunds,
      inputMode: viewState.inputMode,
      maxRows: viewState.chartFilter === 'top15' ? 15 : Infinity,
      onSelectStock,
      onHoverTooltip,
    });

    renderOverlapSectorChart(dom.sectorChart, {
      sectors,
      activeFunds,
      onHoverTooltip,
    });

    // Guard tableFilter if its fund was removed
    if (
      viewState.tableFilter !== 'all' &&
      viewState.tableFilter !== 'overlap' &&
      !activeFunds.some((f) => f.id === viewState.tableFilter)
    ) {
      viewState.tableFilter = 'all';
    }

    const filterBtns = [
      { id: 'all', label: `All (${holdings.length})` },
      { id: 'overlap', label: `Overlapping (${summary.overlapStockCount})` },
      ...activeFunds.map((f) => ({ id: f.id, label: f.ticker })),
    ];
    dom.tableFilters.innerHTML = filterBtns
      .map(
        (fb) => `
        <button
          class="mini-tab ${viewState.tableFilter === fb.id ? 'is-active' : ''}"
          data-ov-table-filter="${escapeHtml(fb.id)}"
          type="button"
        >${escapeHtml(fb.label)}</button>
      `
      )
      .join('');

    const q = viewState.searchQuery.trim().toLowerCase();
    const filtered = holdings.filter((h) => {
      if (viewState.tableFilter === 'overlap' && !h.isOverlapping) return false;
      if (
        viewState.tableFilter !== 'all' &&
        viewState.tableFilter !== 'overlap' &&
        !h.contributions.some((c) => c.fundId === viewState.tableFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        h.symbol.toLowerCase().includes(q) ||
        h.name.toLowerCase().includes(q) ||
        h.sector.toLowerCase().includes(q)
      );
    });

    const displayed = withRunningTotal(filtered);

    const catalogMap = new Map(catalog.map((f) => [f.id, f]));
    const totalRaw = viewState.allocations.reduce(
      (s, a) => s + Math.max(0, Number(a.amount) || 0),
      0
    );
    const activeFilterBtn = filterBtns.find((fb) => fb.id === viewState.tableFilter);
    lastSnapshot = {
      allocations: viewState.allocations
        .map((a) => {
          const meta = catalogMap.get(a.fundId);
          if (!meta) return null;
          const sharePct =
            totalRaw > 0 ? (Math.max(0, Number(a.amount) || 0) / totalRaw) * 100 : 0;
          return {
            id: meta.id,
            ticker: meta.ticker,
            amount: Number(a.amount) || 0,
            sharePct,
          };
        })
        .filter(Boolean),
      pairwiseOverlaps: result.pairwiseOverlaps.map((p) => ({
        pair: `${p.fundA.ticker} × ${p.fundB.ticker}`,
        overlapPct: p.overlapPct,
        sharedCount: p.sharedCount,
      })),
      summary: {
        uniqueStockCount: summary.uniqueStockCount,
        overlapStockCount: summary.overlapStockCount,
        overlapWeightPct: summary.overlapWeightPct,
      },
      displayedCount: displayed.length,
      totalCount: holdings.length,
      tableFilterLabel: activeFilterBtn ? activeFilterBtn.label : 'All',
    };

    dom.tableCount.textContent = `${displayed.length} of ${holdings.length} stocks`;
    dom.tableHead.innerHTML = `
      <tr>
        <th>#</th>
        <th>Stock</th>
        <th>Sector</th>
        <th class="num">Combined %</th>
        <th class="num">Running %</th>
        ${isAmount ? '<th class="num">Est. Value</th>' : ''}
        <th class="num">Funds</th>
        <th>Breakdown by Stock / ETF / ADR</th>
      </tr>
    `;

    dom.tableBody.innerHTML = displayed
      .map((h, i) => {
        const chips = h.contributions
          .map(
            (c) => `
            <span class="overlap-contrib-chip" style="border-color:${escapeHtml(c.color)}40; background:${escapeHtml(c.color)}12;">
              <span class="compare-dot" style="background:${escapeHtml(c.color)}"></span>
              <strong>${escapeHtml(c.ticker)}</strong>
              <span class="tabular">${c.inFundWeightPct.toFixed(2)}% → ${c.portfolioWeightPct.toFixed(2)}%</span>
            </span>
          `
          )
          .join('');
        const rowClass = h.isResidualBucket
          ? 'is-residual-row'
          : `is-clickable ${h.isOverlapping ? 'is-overlap-row' : ''}`;
        return `
          <tr class="${rowClass}" ${h.isResidualBucket ? '' : `data-ov-sym="${escapeHtml(h.symbol)}"`}>
            <td class="tabular muted-cell">${i + 1}</td>
            <td>
              <div class="tbl-asset-top">
                <strong>${escapeHtml(h.symbol)}</strong>
                ${
                  h.isOverlapping
                    ? `<span class="overlap-count-pill">×${h.fundCount}</span>`
                    : ''
                }
              </div>
              <div class="picker-opt-name">${escapeHtml(h.name)}</div>
            </td>
            <td>${escapeHtml(h.sector)}</td>
            <td class="num tabular"><strong>${h.combinedWeightPct.toFixed(2)}%</strong></td>
            <td class="num tabular muted-cell">${h.runningTotalPct.toFixed(2)}%</td>
            ${isAmount ? `<td class="num tabular">${escapeHtml(formatMoney(h.dollarExposure))}</td>` : ''}
            <td class="num tabular">${h.fundCount}</td>
            <td><div class="overlap-contrib-chips">${chips}</div></td>
          </tr>
        `;
      })
      .join('');

    dom.tableBody.querySelectorAll('tr[data-ov-sym]').forEach((tr) => {
      tr.addEventListener('click', () => onSelectStock?.(tr.getAttribute('data-ov-sym')));
    });
  }

  function bindEvents() {
    if (bound) return;
    bound = true;

    dom.presets.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-ov-preset]');
      if (!btn) return;
      const preset = PORTFOLIO_PRESETS.find((p) => p.id === btn.getAttribute('data-ov-preset'));
      if (!preset) return;
      viewState.activePresetId = preset.id;
      const scale = viewState.inputMode === 'amount' ? 1000 : 1;
      viewState.allocations = preset.allocations.map((a) => ({
        fundId: a.fundId,
        amount: a.amount * scale,
      }));
      updateOutputs();
    });

    dom.inputModeSwitcher.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-ov-mode]');
      if (!btn) return;
      const next = btn.getAttribute('data-ov-mode');
      if (!next || next === viewState.inputMode) return;
      const total = viewState.allocations.reduce(
        (s, a) => s + Math.max(0, Number(a.amount) || 0),
        0
      );
      if (next === 'amount') {
        viewState.allocations = viewState.allocations.map((a) => ({
          ...a,
          amount: total > 0 ? Math.round((a.amount / total) * 100000) : 0,
        }));
      } else {
        viewState.allocations = viewState.allocations.map((a) => ({
          ...a,
          amount: total > 0 ? Number(((a.amount / total) * 100).toFixed(1)) : 0,
        }));
      }
      viewState.inputMode = next;
      updateOutputs();
    });

    dom.allocList.addEventListener('input', (ev) => {
      const input = ev.target.closest('[data-ov-fund]');
      if (!input) return;
      const id = input.getAttribute('data-ov-fund');
      const rawVal = input.value;
      const val = Math.max(0, Number(rawVal.replace(/,/g, '').trim()) || 0);
      const row = viewState.allocations.find((a) => a.fundId === id);
      if (row) {
        row.amount = val;
        viewState.activePresetId = null;
        // Update right-hand outputs and pairwise cards without losing input focus
        const focusId = id;
        const selStart = input.selectionStart;
        updateOutputs();
        const refocused = dom.allocList.querySelector(`[data-ov-fund="${focusId}"]`);
        if (refocused) {
          refocused.value = rawVal;
          refocused.focus();
          try {
            refocused.setSelectionRange(selStart, selStart);
          } catch {
            // ignore if selection range is unsupported
          }
        }
      }
    });

    dom.allocList.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-ov-remove]');
      if (!btn || viewState.allocations.length <= 1) return;
      const id = btn.getAttribute('data-ov-remove');
      viewState.allocations = viewState.allocations.filter((a) => a.fundId !== id);
      viewState.activePresetId = null;
      updateOutputs();
    });

    dom.addPills.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-ov-add]');
      if (!btn) return;
      const id = btn.getAttribute('data-ov-add');
      addInstrumentById(id);
    });

    if (dom.addInput && dom.addDropdown) {
      dom.addInput.addEventListener('focus', () => renderAddDropdown(dom.addInput.value));
      dom.addInput.addEventListener('input', () => renderAddDropdown(dom.addInput.value));
      dom.addInput.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape') {
          dom.addDropdown.hidden = true;
          return;
        }
        if (ev.key === 'Enter') {
          ev.preventDefault();
          const first = dom.addDropdown.querySelector('.picker-option');
          if (!first) return;
          const pickId = first.getAttribute('data-ov-pick');
          const customSym = first.getAttribute('data-ov-custom');
          if (pickId) addInstrumentById(pickId);
          else if (customSym) addInstrumentById(customSym, { isCustom: true, rawTicker: customSym });
        }
      });
      dom.addInput.addEventListener('blur', () => {
        setTimeout(() => {
          dom.addDropdown.hidden = true;
        }, 130);
      });
      dom.addDropdown.addEventListener('mousedown', (ev) => {
        // Prevent blur before click selection fires
        ev.preventDefault();
      });
      dom.addDropdown.addEventListener('click', (ev) => {
        const btn = ev.target.closest('.picker-option');
        if (!btn) return;
        const pickId = btn.getAttribute('data-ov-pick');
        const customSym = btn.getAttribute('data-ov-custom');
        if (pickId) addInstrumentById(pickId);
        else if (customSym) addInstrumentById(customSym, { isCustom: true, rawTicker: customSym });
      });
    }

    dom.chartFilter.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-ov-chart-filter]');
      if (!btn) return;
      const next = btn.getAttribute('data-ov-chart-filter');
      if (next && next !== viewState.chartFilter) {
        viewState.chartFilter = next;
        updateOutputs();
      }
    });

    dom.tableFilters.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-ov-table-filter]');
      if (!btn) return;
      const next = btn.getAttribute('data-ov-table-filter');
      if (next && next !== viewState.tableFilter) {
        viewState.tableFilter = next;
        updateOutputs();
      }
    });

    dom.tableSearch.addEventListener('input', () => {
      viewState.searchQuery = dom.tableSearch.value;
      updateOutputs();
    });
  }

  function getExportContext() {
    if (!lastSnapshot) {
      updateOutputs();
    }
    return {
      inputMode: viewState.inputMode,
      chartFilter: viewState.chartFilter,
      tableFilter: viewState.tableFilter,
      searchQuery: viewState.searchQuery,
      ...(lastSnapshot || {
        allocations: [],
        pairwiseOverlaps: [],
        summary: { uniqueStockCount: 0, overlapStockCount: 0, overlapWeightPct: 0 },
        displayedCount: 0,
        totalCount: 0,
        tableFilterLabel: 'All',
      }),
    };
  }

  bindEvents();

  return {
    render: updateOutputs,
    getState: () => ({ ...viewState }),
    getExportContext,
  };
}
