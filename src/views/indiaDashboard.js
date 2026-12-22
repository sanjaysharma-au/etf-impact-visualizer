/**
 * India Macro, Fiscal, Trade & Valuation Indicators Dashboard controller.
 */

import {
  DIRECT_TAX_DATA,
  EXPORTS_DATA,
  GST_DATA,
  HIGH_FREQUENCY_INDICATORS,
  MARKET_PULSE_FALLBACK,
  NIFTY_VALUATION,
  calcImpliedNiftyValuation,
} from '../data/indiaIndicators.js';
import {
  renderBandLineChart,
  renderBarChart,
  renderSparklineChart,
  renderStackedBarChart,
} from '../charts/macroCharts.js';
import { formatSigned } from '../engine/impact.js';

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toneClass(val) {
  if (val > 0.001) return 'pos';
  if (val < -0.001) return 'neg';
  return '';
}

const PULSE_TTL_MS = 5 * 60 * 1000;

export function createIndiaDashboardController({
  rootEl,
  onBack,
  onCompareNifty,
  onHoverTooltip,
}) {
  const viewState = {
    category: 'all', // 'all' | 'hf' | 'fiscal' | 'exports' | 'valuation'
    liveTickers: null,
    liveFetchedAt: 0,
    liveStatus: 'loading', // 'loading' | 'live' | 'fallback'
  };

  let bound = false;

  const dom = {
    backBtn: rootEl.querySelector('#indiaBackBtn'),
    liveBadge: rootEl.querySelector('#indiaLiveBadge'),
    compareNiftyBtn: rootEl.querySelector('#indiaCompareNiftyBtn'),
    categoryTabs: rootEl.querySelector('#indiaCategoryTabs'),
    pulseStrip: rootEl.querySelector('#indiaPulseStrip'),

    valuationKpis: rootEl.querySelector('#valuationKpiGrid'),
    niftyPeChart: rootEl.querySelector('#niftyPeChart'),
    niftyEpsChart: rootEl.querySelector('#niftyEpsChart'),

    fiscalKpis: rootEl.querySelector('#fiscalKpiGrid'),
    gstMonthlyChart: rootEl.querySelector('#gstMonthlyChart'),
    directTaxChart: rootEl.querySelector('#directTaxChart'),
    directTaxMix: rootEl.querySelector('#directTaxMix'),

    exportsKpis: rootEl.querySelector('#exportsKpiGrid'),
    exportsMonthlyChart: rootEl.querySelector('#exportsMonthlyChart'),
    exportDriversList: rootEl.querySelector('#exportDriversList'),

    hfSparklineGrid: rootEl.querySelector('#hfSparklineGrid'),
  };

  function updateLiveBadge() {
    if (!dom.liveBadge) return;
    dom.liveBadge.classList.remove('is-live', 'is-loading', 'is-fallback');
    dom.liveBadge.classList.add(`is-${viewState.liveStatus}`);
    if (viewState.liveStatus === 'live') {
      dom.liveBadge.textContent = 'Live Market Pulse · Yahoo Finance';
    } else if (viewState.liveStatus === 'loading') {
      dom.liveBadge.textContent = 'Loading live market pulse…';
    } else {
      dom.liveBadge.textContent = 'Snapshot Pulse (offline)';
    }
  }

  async function fetchLivePulse() {
    if (viewState.liveTickers && Date.now() - viewState.liveFetchedAt < PULSE_TTL_MS) {
      return;
    }
    viewState.liveStatus = 'loading';
    updateLiveBadge();
    try {
      const resp = await fetch('/api/india-macro');
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      if (!json?.ok || !json.tickers) throw new Error('Invalid macro pulse payload');
      viewState.liveTickers = json.tickers;
      viewState.liveFetchedAt = Date.now();
      viewState.liveStatus = 'live';
      renderPulse();
      renderValuationSection();
      updateLiveBadge();
    } catch {
      viewState.liveStatus = 'fallback';
      updateLiveBadge();
    }
  }

  function renderPulse() {
    const order = ['NIFTY50', 'BANKNIFTY', 'INDIAVIX', 'USDINR', 'BRENT'];
    dom.pulseStrip.innerHTML = order
      .map((key) => {
        const meta = MARKET_PULSE_FALLBACK[key];
        const live = viewState.liveTickers?.[key];
        const price = live?.price ?? meta.price;
        const chg1d = live?.change1dPct ?? 0;
        const chg1m = live?.change1mPct ?? 0;
        // For VIX, USD/INR, and Brent, lower isn't always "good" in red/green sense, so keep simple directional coloring
        const priceFormatted = `${meta.prefix}${price.toLocaleString('en-US', {
          minimumFractionDigits: meta.decimals,
          maximumFractionDigits: meta.decimals,
        })}${meta.suffix}`;
        return `
          <article class="pulse-card">
            <div class="pulse-label">${escapeHtml(meta.label)}</div>
            <div class="pulse-price tabular">${escapeHtml(priceFormatted)}</div>
            <div class="pulse-deltas tabular">
              ${
                live
                  ? `<span class="${toneClass(chg1d)}">1D ${escapeHtml(formatSigned(chg1d, 2, '%', 'en-US'))}</span>
                     <span class="pulse-sep">·</span>
                     <span class="pulse-1m ${toneClass(chg1m)}">1M ${escapeHtml(formatSigned(chg1m, 1, '%', 'en-US'))}</span>`
                  : `<span class="pulse-1m">Reference close</span>`
              }
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderValuationSection() {
    const liveNifty = viewState.liveTickers?.NIFTY50?.price;
    const implied = calcImpliedNiftyValuation(liveNifty, NIFTY_VALUATION);
    const zoneClass =
      implied.zoneLabel === 'Value Zone'
        ? 'is-value'
        : implied.zoneLabel === 'Elevated'
          ? 'is-elevated'
          : 'is-fair';

    dom.valuationKpis.innerHTML = `
      <article class="kpi-card">
        <div class="kpi-label">NIFTY 50 Trailing P/E ${liveNifty ? '(Live Implied)' : ''}</div>
        <div class="kpi-value tabular">${implied.pe.toFixed(2)}×</div>
        <div class="kpi-sub">
          <span class="zone-pill ${zoneClass}">${escapeHtml(implied.zoneLabel)}</span>
          <span class="tabular">5Y avg ${NIFTY_VALUATION.pe5yAvg.toFixed(1)}×</span>
        </div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">NIFTY 50 TTM EPS</div>
        <div class="kpi-value tabular">₹${NIFTY_VALUATION.eps.toLocaleString('en-IN', { maximumFractionDigits: 1 })}</div>
        <div class="kpi-sub tabular pos">+${NIFTY_VALUATION.epsYoYPct.toFixed(1)}% YoY earnings growth</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Price-to-Book (P/B)</div>
        <div class="kpi-value tabular">${NIFTY_VALUATION.pb.toFixed(2)}×</div>
        <div class="kpi-sub tabular">5Y avg ${NIFTY_VALUATION.pb5yAvg.toFixed(2)}× · below peak</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Dividend / Earnings Yield</div>
        <div class="kpi-value tabular">${NIFTY_VALUATION.divYield.toFixed(2)}%</div>
        <div class="kpi-sub tabular">Earnings yield: ${implied.earningsYieldPct.toFixed(2)}%</div>
      </article>
    `;

    renderBandLineChart(dom.niftyPeChart, {
      points: NIFTY_VALUATION.peHistory,
      valueKey: 'pe',
      avgValue: NIFTY_VALUATION.pe5yAvg,
      bandLow: NIFTY_VALUATION.peBandLow,
      bandHigh: NIFTY_VALUATION.peBandHigh,
      unit: '×',
      color: '#2563eb',
      onHoverTooltip,
    });

    renderBarChart(dom.niftyEpsChart, {
      points: NIFTY_VALUATION.epsHistory,
      valueKey: 'eps',
      subValueKey: 'yoyPct',
      unitPrefix: '₹',
      unitSuffix: '',
      barColor: '#2563eb',
      highlightColor: '#059669',
      onHoverTooltip,
    });
  }

  function renderFiscalSection() {
    dom.fiscalKpis.innerHTML = `
      <article class="kpi-card">
        <div class="kpi-label">Gross GST (${escapeHtml(GST_DATA.latestMonth)})</div>
        <div class="kpi-value tabular">₹${GST_DATA.latestGrossLCr.toFixed(2)}L Cr</div>
        <div class="kpi-sub tabular pos">+${GST_DATA.latestYoYPct.toFixed(1)}% YoY · Net ₹${GST_DATA.latestNetLCr.toFixed(2)}L Cr</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">FY27 Cumulative GST</div>
        <div class="kpi-value tabular">₹${GST_DATA.fy27CumulativeLCr.toFixed(2)}L Cr</div>
        <div class="kpi-sub">${escapeHtml(GST_DATA.fy27Period)} · Peak ₹${GST_DATA.recordGrossLCr.toFixed(2)}L Cr (${escapeHtml(GST_DATA.recordMonth)})</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Net Direct Tax (${escapeHtml(DIRECT_TAX_DATA.fy)})</div>
        <div class="kpi-value tabular">₹${DIRECT_TAX_DATA.netLCr.toFixed(2)}L Cr</div>
        <div class="kpi-sub tabular pos">+${DIRECT_TAX_DATA.netYoYPct.toFixed(2)}% YoY · vs ₹${DIRECT_TAX_DATA.prevYearNetLCr.toFixed(2)}L Cr</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Advance Tax (${escapeHtml(DIRECT_TAX_DATA.asOf)})</div>
        <div class="kpi-value tabular">₹${DIRECT_TAX_DATA.advanceTaxLCr.toFixed(2)}L Cr</div>
        <div class="kpi-sub tabular pos">+${DIRECT_TAX_DATA.advanceTaxYoYPct.toFixed(2)}% YoY · Corp +${DIRECT_TAX_DATA.corpAdvanceYoYPct.toFixed(1)}%</div>
      </article>
    `;

    renderBarChart(dom.gstMonthlyChart, {
      points: GST_DATA.monthly,
      valueKey: 'gross',
      subValueKey: 'yoyPct',
      unitPrefix: '₹',
      unitSuffix: 'L Cr',
      benchmarkLine: GST_DATA.benchmarkLCr,
      benchmarkLabel: '₹2.0L Cr mark',
      barColor: '#64748b',
      highlightColor: '#059669',
      highlightFlagKey: 'isFy27',
      onHoverTooltip,
    });

    renderBarChart(dom.directTaxChart, {
      points: DIRECT_TAX_DATA.annualNetHistory,
      valueKey: 'netLCr',
      unitPrefix: '₹',
      unitSuffix: 'L Cr',
      barColor: '#2563eb',
      highlightColor: '#7c3aed',
      highlightFlagKey: 'isYtd',
      onHoverTooltip,
    });

    const totalNet = DIRECT_TAX_DATA.netLCr;
    dom.directTaxMix.innerHTML = `
      <div class="tax-mix-head">
        <span class="tax-mix-title">FY27 Direct Tax Composition &amp; Refunds</span>
        <span class="tax-mix-sub tabular">Gross ₹${DIRECT_TAX_DATA.grossLCr.toFixed(2)}L Cr − Refunds ₹${DIRECT_TAX_DATA.refundsLCr.toFixed(2)}L Cr (+${DIRECT_TAX_DATA.refundsYoYPct.toFixed(1)}%) = <strong>Net ₹${totalNet.toFixed(2)}L Cr</strong></span>
      </div>
      <div class="tax-mix-bar" role="img" aria-label="FY27 Direct Tax composition">
        ${DIRECT_TAX_DATA.composition
          .map((c) => {
            const pct = (c.valueLCr / totalNet) * 100;
            return `<span class="tax-mix-seg" style="width:${pct.toFixed(2)}%; background:${c.color}" title="${escapeHtml(c.label)}: ₹${c.valueLCr.toFixed(2)}L Cr (${pct.toFixed(1)}%)"></span>`;
          })
          .join('')}
      </div>
      <div class="tax-mix-legend">
        ${DIRECT_TAX_DATA.composition
          .map((c) => {
            const pct = (c.valueLCr / totalNet) * 100;
            return `
              <span class="tax-mix-item tabular">
                <span class="legend-dot" style="background:${c.color}"></span>
                ${escapeHtml(c.label)}: <strong>₹${c.valueLCr.toFixed(2)}L Cr</strong> (${pct.toFixed(1)}%)
              </span>
            `;
          })
          .join('')}
      </div>
    `;
  }

  function renderExportsSection() {
    const ytd = EXPORTS_DATA.fy27Ytd;
    const fy26 = EXPORTS_DATA.fy26;
    dom.exportsKpis.innerHTML = `
      <article class="kpi-card">
        <div class="kpi-label">Total Exports (${escapeHtml(ytd.period)})</div>
        <div class="kpi-value tabular">$${ytd.totalB.toFixed(2)}B</div>
        <div class="kpi-sub tabular pos">+${ytd.totalYoYPct.toFixed(2)}% YoY</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Merchandise (${escapeHtml(ytd.period)})</div>
        <div class="kpi-value tabular">$${ytd.merchandiseB.toFixed(2)}B</div>
        <div class="kpi-sub tabular pos">+${ytd.merchandiseYoYPct.toFixed(2)}% YoY</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Services (${escapeHtml(ytd.period)})</div>
        <div class="kpi-value tabular">$${ytd.servicesB.toFixed(2)}B</div>
        <div class="kpi-sub tabular pos">+${ytd.servicesYoYPct.toFixed(2)}% YoY</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Full-Year FY26 Record</div>
        <div class="kpi-value tabular">$${fy26.totalB.toFixed(2)}B</div>
        <div class="kpi-sub tabular">Merch $${fy26.merchandiseB.toFixed(0)}B · Svcs $${fy26.servicesB.toFixed(0)}B</div>
      </article>
    `;

    renderStackedBarChart(dom.exportsMonthlyChart, {
      points: EXPORTS_DATA.monthly,
      seriesKeys: ['merchandiseB', 'servicesB'],
      colors: ['#2563eb', '#059669'],
      labels: ['Merchandise Exports', 'Services Exports'],
      unitPrefix: '$',
      unitSuffix: 'B',
      onHoverTooltip,
    });

    const maxYoy = Math.max(...EXPORTS_DATA.topSectors.map((s) => s.yoyPct), 1);
    dom.exportDriversList.innerHTML = EXPORTS_DATA.topSectors
      .map((s) => {
        const w = (s.yoyPct / maxYoy) * 100;
        return `
          <div class="export-driver-row">
            <div class="export-driver-top">
              <span class="export-driver-name">${escapeHtml(s.sector)}</span>
              <span class="tabular pos export-driver-yoy">+${s.yoyPct.toFixed(1)}% YoY</span>
            </div>
            <div class="rank-bar-track">
              <div class="rank-bar-fill" style="width:${w.toFixed(1)}%; background:${s.color}"></div>
            </div>
            <div class="export-driver-share tabular">${s.sharePct.toFixed(1)}% share of merchandise exports</div>
          </div>
        `;
      })
      .join('');
  }

  function renderHighFrequencySection() {
    dom.hfSparklineGrid.innerHTML = HIGH_FREQUENCY_INDICATORS.map(
      (ind) => `
        <article class="panel hf-card">
          <div class="hf-head">
            <div>
              <div class="hf-title">${escapeHtml(ind.title)}</div>
              <div class="hf-meta">${escapeHtml(ind.period)} · ${escapeHtml(ind.source)}</div>
            </div>
            <span class="hf-status is-${escapeHtml(ind.tone)}">${escapeHtml(ind.statusTag)}</span>
          </div>
          <div class="hf-value-row">
            <span class="hf-value tabular">${escapeHtml(ind.latest)}</span>
            <span class="hf-delta ${ind.tone === 'neg' ? 'neg' : ind.tone === 'pos' ? 'pos' : ''}">${escapeHtml(ind.deltaText)}</span>
          </div>
          ${
            ind.secondarySeries
              ? `<div class="hf-legend">
                  <span><span class="legend-dot" style="background:${ind.primaryColor}"></span>${escapeHtml(ind.primaryLabel)}</span>
                  <span><span class="legend-dot" style="background:${ind.secondaryColor}"></span>${escapeHtml(ind.secondaryLabel)}</span>
                </div>`
              : ''
          }
          <div class="hf-spark" data-hf-id="${escapeHtml(ind.id)}"></div>
        </article>
      `
    ).join('');

    for (const ind of HIGH_FREQUENCY_INDICATORS) {
      const box = dom.hfSparklineGrid.querySelector(`[data-hf-id="${ind.id}"]`);
      if (!box) continue;
      renderSparklineChart(box, {
        series: ind.series,
        secondarySeries: ind.secondarySeries,
        primaryColor: ind.primaryColor,
        secondaryColor: ind.secondaryColor,
        threshold: ind.threshold,
        thresholdLabel: ind.thresholdLabel,
        unitSuffix: ind.unitSuffix,
        primaryLabel: ind.primaryLabel,
        secondaryLabel: ind.secondaryLabel,
        onHoverTooltip,
      });
    }
  }

  function applyCategoryFilter() {
    dom.categoryTabs.querySelectorAll('[data-macro-cat]').forEach((btn) => {
      const active = btn.getAttribute('data-macro-cat') === viewState.category;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    rootEl.querySelectorAll('[data-macro-section]').forEach((sec) => {
      const secKey = sec.getAttribute('data-macro-section');
      sec.hidden = viewState.category !== 'all' && viewState.category !== secKey;
    });
  }

  function render() {
    updateLiveBadge();
    applyCategoryFilter();
    renderPulse();
    renderValuationSection();
    renderFiscalSection();
    renderExportsSection();
    renderHighFrequencySection();
  }

  function open() {
    render();
    fetchLivePulse();
  }

  function bindEvents() {
    if (bound) return;
    bound = true;

    dom.backBtn.addEventListener('click', () => onBack?.());
    dom.compareNiftyBtn.addEventListener('click', () => onCompareNifty?.());

    dom.categoryTabs.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-macro-cat]');
      if (!btn) return;
      viewState.category = btn.getAttribute('data-macro-cat');
      applyCategoryFilter();
    });
  }

  bindEvents();

  return { open, render };
}
