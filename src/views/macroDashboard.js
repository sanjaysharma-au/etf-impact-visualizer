/**
 * Unified Multi-Country Macro & Market Indicators Dashboard Controller
 * Supports: India (#/india), United States (#/us), Australia (#/aus).
 */

import {
  DIRECT_TAX_DATA,
  EXPORTS_DATA,
  GST_DATA,
  HIGH_FREQUENCY_INDICATORS,
  INDIA_PEER_PE_CHARTS,
  MARKET_PULSE_FALLBACK,
  NIFTY_VALUATION,
  calcImpliedNiftyValuation,
} from '../data/indiaIndicators.js';
import { US_MACRO_CONFIG } from '../data/usIndicators.js';
import { AUS_MACRO_CONFIG } from '../data/ausIndicators.js';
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

const INDIA_MACRO_CONFIG = {
  id: 'india',
  name: 'India',
  shortName: 'India',
  pageTitle: 'India Macro & Market Indicators',
  pageSubtitle: 'GST · Direct Tax · Exports · NIFTY P/E & Earnings · 12 High-Frequency Indicators',
  benchmarkId: 'NIFTY50',
  benchmarkLabel: 'NIFTY 50',
  currencySymbol: '₹',
  currencyLocale: 'en-IN',
  pulseOrder: ['NIFTY50', 'BANKNIFTY', 'NIFTY_MIDCAP150', 'NIFTY_SMALLCAP250', 'MSCI_INDIA_SC', 'INDIAVIX', 'USDINR', 'BRENT'],
  pulseFallback: MARKET_PULSE_FALLBACK,
  valuationSection: {
    title: 'NIFTY 50 Valuation & Earnings',
    subtitle: 'Trailing consolidated P/E, P/B, Dividend Yield, and TTM EPS (updated with live index level)',
    peChartTitle: 'NIFTY 50 P/E Ratio (5Y History)',
    peChartSub: 'Shaded green band = 19×–24× historical fair range',
    epsChartTitle: 'NIFTY 50 Earnings (TTM EPS, ₹)',
    epsChartSub: 'Semi-annual / annual trailing EPS trajectory · hover for YoY %',
    data: NIFTY_VALUATION,
    peerPeTitle: 'India ETFs & Broad Market — P/E Ratio History (5Y)',
    peerPeSub: 'Trailing P/E vs 5-year historical average & fair-value band for MSCI India Small Cap, SMIN, Midcap 150, Smallcap 250 & INCO',
    peerPeCharts: INDIA_PEER_PE_CHARTS,
  },
  fiscalSection: {
    title: 'GST & Direct Tax Collections',
    subtitle: 'Monthly gross GST receipts (₹ Lakh Cr) and CBDT direct tax progress for FY27',
    kpis: [
      {
        label: `Gross GST (${GST_DATA.latestMonth})`,
        value: `₹${GST_DATA.latestGrossLCr.toFixed(2)}L Cr`,
        sub: `+${GST_DATA.latestYoYPct.toFixed(1)}% YoY · Net ₹${GST_DATA.latestNetLCr.toFixed(2)}L Cr`,
        tone: 'pos',
      },
      {
        label: 'FY27 Cumulative GST',
        value: `₹${GST_DATA.fy27CumulativeLCr.toFixed(2)}L Cr`,
        sub: `${GST_DATA.fy27Period} · Peak ₹${GST_DATA.recordGrossLCr.toFixed(2)}L Cr (${GST_DATA.recordMonth})`,
        tone: 'neutral',
      },
      {
        label: `Net Direct Tax (${DIRECT_TAX_DATA.fy})`,
        value: `₹${DIRECT_TAX_DATA.netLCr.toFixed(2)}L Cr`,
        sub: `+${DIRECT_TAX_DATA.netYoYPct.toFixed(2)}% YoY · vs ₹${DIRECT_TAX_DATA.prevYearNetLCr.toFixed(2)}L Cr`,
        tone: 'pos',
      },
      {
        label: `Advance Tax (${DIRECT_TAX_DATA.asOf})`,
        value: `₹${DIRECT_TAX_DATA.advanceTaxLCr.toFixed(2)}L Cr`,
        sub: `+${DIRECT_TAX_DATA.advanceTaxYoYPct.toFixed(2)}% YoY · Corp +${DIRECT_TAX_DATA.corpAdvanceYoYPct.toFixed(1)}%`,
        tone: 'pos',
      },
    ],
    monthlyChartTitle: 'Monthly Gross GST Collections',
    monthlyChartSub: 'Green bars = FY27 (Apr–Nov) · Dashed line = ₹2.0L Cr milestone',
    monthlyChartOpts: {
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
    },
    annualChartTitle: 'Annual Net Direct Tax (₹ Lakh Cr)',
    annualChartSub: 'FY22–FY26 full year vs FY27 YTD (as of Dec 17, 2026)',
    annualChartOpts: {
      points: DIRECT_TAX_DATA.annualNetHistory,
      valueKey: 'netLCr',
      unitPrefix: '₹',
      unitSuffix: 'L Cr',
      barColor: '#2563eb',
      highlightColor: '#7c3aed',
      highlightFlagKey: 'isYtd',
    },
    mixTitle: 'FY27 Direct Tax Composition & Refunds',
    mixSub: `Gross ₹${DIRECT_TAX_DATA.grossLCr.toFixed(2)}L Cr − Refunds ₹${DIRECT_TAX_DATA.refundsLCr.toFixed(2)}L Cr (+${DIRECT_TAX_DATA.refundsYoYPct.toFixed(1)}%) = Net ₹${DIRECT_TAX_DATA.netLCr.toFixed(2)}L Cr`,
    mixTotal: DIRECT_TAX_DATA.netLCr,
    mixUnitPrefix: '₹',
    mixUnitSuffix: 'L Cr',
    composition: DIRECT_TAX_DATA.composition.map((c) => ({
      label: c.label,
      value: c.valueLCr,
      color: c.color,
    })),
  },
  exportsSection: {
    title: 'India Exports & External Trade',
    subtitle: 'Merchandise and services exports in USD billions (Ministry of Commerce / PIB)',
    kpis: [
      {
        label: `Total Exports (${EXPORTS_DATA.fy27Ytd.period})`,
        value: `$${EXPORTS_DATA.fy27Ytd.totalB.toFixed(2)}B`,
        sub: `+${EXPORTS_DATA.fy27Ytd.totalYoYPct.toFixed(2)}% YoY`,
        tone: 'pos',
      },
      {
        label: `Merchandise (${EXPORTS_DATA.fy27Ytd.period})`,
        value: `$${EXPORTS_DATA.fy27Ytd.merchandiseB.toFixed(2)}B`,
        sub: `+${EXPORTS_DATA.fy27Ytd.merchandiseYoYPct.toFixed(2)}% YoY`,
        tone: 'pos',
      },
      {
        label: `Services (${EXPORTS_DATA.fy27Ytd.period})`,
        value: `$${EXPORTS_DATA.fy27Ytd.servicesB.toFixed(2)}B`,
        sub: `+${EXPORTS_DATA.fy27Ytd.servicesYoYPct.toFixed(2)}% YoY`,
        tone: 'pos',
      },
      {
        label: 'Full-Year FY26 Record',
        value: `$${EXPORTS_DATA.fy26.totalB.toFixed(2)}B`,
        sub: `Merch $${EXPORTS_DATA.fy26.merchandiseB.toFixed(0)}B · Svcs $${EXPORTS_DATA.fy26.servicesB.toFixed(0)}B`,
        tone: 'neutral',
      },
    ],
    monthlyChartTitle: 'Monthly Exports: Merchandise + Services',
    monthlyChartSub: 'Darker bars = FY27 (Apr–Nov 2026) · hover for split & YoY %',
    seriesKeys: ['merchandiseB', 'servicesB'],
    seriesLabels: ['Merchandise Exports', 'Services Exports'],
    unitPrefix: '$',
    unitSuffix: 'B',
    monthly: EXPORTS_DATA.monthly,
    driversTitle: 'Merchandise Export Drivers (Positive & Negative)',
    driversSub: 'FY27 YTD YoY growth & drag by key merchandise sectors',
    shareLabel: 'share of merchandise exports',
    topSectors: EXPORTS_DATA.topSectors,
    negativeSectors: EXPORTS_DATA.negativeSectors,
  },
  hfSection: {
    title: 'India High-Frequency Economic Indicators',
    subtitle: 'Macro, PMIs, UPI, inflation vs RBI repo, auto & EV sales, jewellery demand, power, air traffic & credit',
    indicators: HIGH_FREQUENCY_INDICATORS,
  },
  footerNote:
    'India Market Pulse (NIFTY 50, BANK NIFTY, India VIX, USD/INR, Brent) fetches live quotes from Yahoo Finance via /api/macro?country=india. Macro, fiscal & HFI series reflect December 2026 anchors from MoF / GSTN, CBDT, Commerce / PIB, MoSPI, RBI, NPCI, SIAM, FADA, WGC, GRID-INDIA, DGCA, and NSE; intermediate points are smoothly calibrated.',
};

export const MACRO_CONFIGS = {
  india: INDIA_MACRO_CONFIG,
  us: US_MACRO_CONFIG,
  aus: AUS_MACRO_CONFIG,
};

export const MACRO_COUNTRY_IDS = ['india', 'us', 'aus'];

const PULSE_TTL_MS = 5 * 60 * 1000;

export function createMacroDashboardController({
  rootEl,
  onBack,
  onSwitchCountry,
  onCompareBenchmark,
  onHoverTooltip,
}) {
  const viewState = {
    country: 'india',
    category: 'all', // 'all' | 'valuation' | 'fiscal' | 'exports' | 'hf'
    peHorizon: '10y', // '5y' | '10y'
    liveCache: {}, // country -> { tickers, fetchedAt, status }
  };

  let fetchSeq = 0;
  let bound = false;

  const dom = {
    backBtn: rootEl.querySelector('#macroBackBtn'),
    pageTitle: rootEl.querySelector('#macroPageTitle'),
    pageSub: rootEl.querySelector('#macroPageSub'),
    liveBadge: rootEl.querySelector('#macroLiveBadge'),
    compareBtn: rootEl.querySelector('#macroCompareBenchBtn'),
    countrySwitcher: rootEl.querySelector('#macroCountrySwitcher'),
    categoryTabs: rootEl.querySelector('#macroCategoryTabs'),
    pulseStrip: rootEl.querySelector('#macroPulseStrip'),

    valuationTitle: rootEl.querySelector('#macroValuationTitle'),
    valuationSub: rootEl.querySelector('#macroValuationSub'),
    peHorizonSwitcher: rootEl.querySelector('#macroPeHorizonSwitcher'),
    valuationKpis: rootEl.querySelector('#valuationKpiGrid'),
    peChartTitle: rootEl.querySelector('#macroPeChartTitle'),
    peChartSub: rootEl.querySelector('#macroPeChartSub'),
    peChart: rootEl.querySelector('#niftyPeChart'),
    peerPeWrap: rootEl.querySelector('#macroPeerPeWrap'),
    peerPeTitle: rootEl.querySelector('#macroPeerPeTitle'),
    peerPeSub: rootEl.querySelector('#macroPeerPeSub'),
    peerPeGrid: rootEl.querySelector('#macroPeerPeGrid'),

    fiscalTitle: rootEl.querySelector('#macroFiscalTitle'),
    fiscalSub: rootEl.querySelector('#macroFiscalSub'),
    fiscalKpis: rootEl.querySelector('#fiscalKpiGrid'),
    fiscalMonthlyTitle: rootEl.querySelector('#macroFiscalMonthlyTitle'),
    fiscalMonthlySub: rootEl.querySelector('#macroFiscalMonthlySub'),
    fiscalMonthlyChart: rootEl.querySelector('#gstMonthlyChart'),
    fiscalAnnualTitle: rootEl.querySelector('#macroFiscalAnnualTitle'),
    fiscalAnnualSub: rootEl.querySelector('#macroFiscalAnnualSub'),
    fiscalAnnualChart: rootEl.querySelector('#directTaxChart'),
    fiscalMix: rootEl.querySelector('#directTaxMix'),

    exportsTitle: rootEl.querySelector('#macroExportsTitle'),
    exportsSub: rootEl.querySelector('#macroExportsSub'),
    exportsKpis: rootEl.querySelector('#exportsKpiGrid'),
    exportsMonthlyTitle: rootEl.querySelector('#macroExportsMonthlyTitle'),
    exportsMonthlySub: rootEl.querySelector('#macroExportsMonthlySub'),
    exportsMonthlyChart: rootEl.querySelector('#exportsMonthlyChart'),
    driversTitle: rootEl.querySelector('#macroDriversTitle'),
    driversSub: rootEl.querySelector('#macroDriversSub'),
    exportDriversList: rootEl.querySelector('#exportDriversList'),

    hfTitle: rootEl.querySelector('#macroHfTitle'),
    hfSub: rootEl.querySelector('#macroHfSub'),
    hfSparklineGrid: rootEl.querySelector('#hfSparklineGrid'),
  };

  function getConfig() {
    return MACRO_CONFIGS[viewState.country] || MACRO_CONFIGS.india;
  }

  function getPulseEntry(countryId) {
    return (
      viewState.liveCache[countryId] || {
        tickers: null,
        fetchedAt: 0,
        status: 'loading',
      }
    );
  }

  function updateLiveBadge() {
    if (!dom.liveBadge) return;
    const entry = getPulseEntry(viewState.country);
    dom.liveBadge.classList.remove('is-live', 'is-loading', 'is-fallback');
    dom.liveBadge.classList.add(`is-${entry.status}`);
    if (entry.status === 'live') {
      dom.liveBadge.textContent = 'Live Market Pulse · Yahoo Finance';
    } else if (entry.status === 'loading') {
      dom.liveBadge.textContent = 'Loading live market pulse…';
    } else {
      dom.liveBadge.textContent = 'Snapshot Pulse (offline)';
    }
  }

  async function fetchLivePulse(countryId) {
    const existing = viewState.liveCache[countryId];
    if (existing?.tickers && Date.now() - existing.fetchedAt < PULSE_TTL_MS) {
      return;
    }

    const seq = ++fetchSeq;
    viewState.liveCache[countryId] = {
      tickers: existing?.tickers || null,
      fetchedAt: existing?.fetchedAt || 0,
      status: 'loading',
    };
    if (viewState.country === countryId) updateLiveBadge();

    try {
      const resp = await fetch(`/api/macro?country=${encodeURIComponent(countryId)}`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      if (!json?.ok || !json.tickers) throw new Error('Invalid macro pulse payload');
      viewState.liveCache[countryId] = {
        tickers: json.tickers,
        fetchedAt: Date.now(),
        status: 'live',
      };
      if (seq === fetchSeq && viewState.country === countryId) {
        renderPulse();
        renderValuationSection();
        updateLiveBadge();
      }
    } catch {
      viewState.liveCache[countryId] = {
        tickers: existing?.tickers || null,
        fetchedAt: existing?.fetchedAt || 0,
        status: 'fallback',
      };
      if (seq === fetchSeq && viewState.country === countryId) {
        updateLiveBadge();
      }
    }
  }

  function renderHeader() {
    const cfg = getConfig();
    dom.pageTitle.textContent = cfg.pageTitle;
    dom.pageSub.textContent = cfg.pageSubtitle;
    dom.compareBtn.textContent = `Compare ${cfg.benchmarkLabel} →`;

    dom.countrySwitcher.innerHTML = MACRO_COUNTRY_IDS.map((id) => {
      const c = MACRO_CONFIGS[id];
      const active = id === viewState.country;
      return `
        <button
          class="seg-btn ${active ? 'is-active' : ''}"
          data-switch-country="${id}"
          role="tab"
          aria-selected="${active}"
          type="button"
        >${escapeHtml(c.name)}</button>
      `;
    }).join('');
  }

  function renderPulse() {
    const cfg = getConfig();
    const liveTickers = getPulseEntry(cfg.id).tickers;
    dom.pulseStrip.dataset.count = String(cfg.pulseOrder.length);
    dom.pulseStrip.innerHTML = cfg.pulseOrder
      .map((key) => {
        const meta = cfg.pulseFallback[key];
        const live = liveTickers?.[key];
        const price = live?.price ?? meta.price;
        const chg1d = live?.change1dPct ?? 0;
        const chg1m = live?.change1mPct ?? 0;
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
    const cfg = getConfig();
    const vSec = cfg.valuationSection;
    const val = vSec.data;
    const livePrice = getPulseEntry(cfg.id).tickers?.[cfg.benchmarkId]?.price;
    const implied = calcImpliedNiftyValuation(livePrice, val);
    const zoneClass =
      implied.zoneLabel === 'Value Zone'
        ? 'is-value'
        : implied.zoneLabel === 'Elevated'
          ? 'is-elevated'
          : 'is-fair';

    const is10y = viewState.peHorizon === '10y';
    const horizonLabel = is10y ? '10Y' : '5Y';
    const avgLabel = `${horizonLabel} Avg`;
    const slicePoints = (hist) => (is10y ? hist : hist.slice(-24));
    const pickAvg = (obj) => (is10y ? obj.pe10yAvg ?? obj.pe5yAvg : obj.pe5yAvg);
    const primaryAvg = pickAvg(val);

    if (dom.peHorizonSwitcher) {
      dom.peHorizonSwitcher.querySelectorAll('[data-pe-horizon]').forEach((btn) => {
        const active = btn.getAttribute('data-pe-horizon') === viewState.peHorizon;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', String(active));
      });
    }

    dom.valuationTitle.textContent = vSec.title;
    dom.valuationSub.textContent = vSec.subtitle;
    dom.peChartTitle.textContent = `${cfg.benchmarkLabel} — P/E, Price & TTM EPS (${horizonLabel} History)`;
    dom.peChartSub.textContent = `${vSec.peChartSub} · Price & Implied TTM EPS indexed to Base 100 on right axis`;

    dom.valuationKpis.innerHTML = `
      <article class="kpi-card">
        <div class="kpi-label">${escapeHtml(cfg.benchmarkLabel)} Trailing P/E ${livePrice ? '(Live Implied)' : ''}</div>
        <div class="kpi-value tabular">${implied.pe.toFixed(2)}×</div>
        <div class="kpi-sub">
          <span class="zone-pill ${zoneClass}">${escapeHtml(implied.zoneLabel)}</span>
          <span class="tabular">${horizonLabel} avg ${primaryAvg.toFixed(1)}×</span>
        </div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">${escapeHtml(cfg.benchmarkLabel)} TTM EPS</div>
        <div class="kpi-value tabular">${escapeHtml(cfg.currencySymbol)}${val.eps.toLocaleString(cfg.currencyLocale, { maximumFractionDigits: 1 })}</div>
        <div class="kpi-sub tabular pos">+${val.epsYoYPct.toFixed(1)}% YoY earnings growth</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Price-to-Book (P/B)</div>
        <div class="kpi-value tabular">${val.pb.toFixed(2)}×</div>
        <div class="kpi-sub tabular">5Y avg ${val.pb5yAvg.toFixed(2)}×</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Dividend / Earnings Yield</div>
        <div class="kpi-value tabular">${val.divYield.toFixed(2)}%</div>
        <div class="kpi-sub tabular">Earnings yield: ${implied.earningsYieldPct.toFixed(2)}%</div>
      </article>
    `;

    renderBandLineChart(dom.peChart, {
      points: slicePoints(val.peHistory),
      valueKey: 'pe',
      avgValue: primaryAvg,
      avgLabel,
      bandLow: val.peBandLow,
      bandHigh: val.peBandHigh,
      unit: '×',
      color: '#2563eb',
      levelLabel: cfg.benchmarkLabel,
      levelPrefix: '',
      epsPrefix: cfg.currencySymbol,
      locale: cfg.currencyLocale,
      wide: true,
      onHoverTooltip,
    });

    const peerCharts = Array.isArray(vSec.peerPeCharts) ? vSec.peerPeCharts : [];
    if (dom.peerPeWrap && dom.peerPeGrid) {
      dom.peerPeWrap.hidden = peerCharts.length === 0;
      if (dom.peerPeTitle) {
        dom.peerPeTitle.textContent = (vSec.peerPeTitle || 'Indices & ETFs — P/E Ratio History (5Y)').replace(
          /\(5Y\)/,
          `(${horizonLabel})`
        );
      }
      if (dom.peerPeSub) {
        const baseSub = (vSec.peerPeSub || '').replace(/5-year/i, is10y ? '10-year' : '5-year');
        dom.peerPeSub.textContent = `${baseSub} · P/E (left) · Price & Implied TTM EPS Base 100 (right)`;
      }

      dom.peerPeGrid.innerHTML = peerCharts
        .map((chart) => {
          const zLabel =
            chart.pe < chart.peBandLow
              ? 'Value Zone'
              : chart.pe > chart.peBandHigh
                ? 'Elevated'
                : 'Fair Value';
          const zClass =
            zLabel === 'Value Zone'
              ? 'is-value'
              : zLabel === 'Elevated'
                ? 'is-elevated'
                : 'is-fair';
          const peerAvg = pickAvg(chart);
          const diffPct = ((chart.pe / peerAvg) - 1) * 100;
          const diffStr = `${diffPct >= 0 ? '+' : ''}${diffPct.toFixed(1)}% vs ${horizonLabel} avg`;
          return `
            <article class="panel chart-panel">
              <div class="panel-header">
                <div>
                  <h2>${escapeHtml(chart.title)}</h2>
                  <p class="panel-sub">${escapeHtml(chart.subtitle)}</p>
                </div>
                <div class="peer-pe-meta">
                  <span class="peer-pe-val tabular">${chart.pe.toFixed(1)}×</span>
                  <span class="zone-pill ${zClass}">${escapeHtml(zLabel)}</span>
                  <span class="peer-pe-diff tabular">${escapeHtml(diffStr)}</span>
                </div>
              </div>
              <div class="chart-container" data-peer-pe="${escapeHtml(chart.id)}"></div>
            </article>
          `;
        })
        .join('');

      for (const chart of peerCharts) {
        const box = dom.peerPeGrid.querySelector(`[data-peer-pe="${chart.id}"]`);
        if (!box) continue;
        renderBandLineChart(box, {
          points: slicePoints(chart.peHistory),
          valueKey: 'pe',
          avgValue: pickAvg(chart),
          avgLabel,
          bandLow: chart.peBandLow,
          bandHigh: chart.peBandHigh,
          unit: '×',
          color: chart.color,
          levelLabel: chart.ticker || chart.title,
          levelPrefix: chart.levelPrefix ?? '',
          epsPrefix: chart.epsPrefix ?? cfg.currencySymbol,
          locale: cfg.currencyLocale,
          wide: false,
          onHoverTooltip,
        });
      }
    }
  }

  function renderFiscalSection() {
    const fSec = getConfig().fiscalSection;
    dom.fiscalTitle.textContent = fSec.title;
    dom.fiscalSub.textContent = fSec.subtitle;
    dom.fiscalMonthlyTitle.textContent = fSec.monthlyChartTitle;
    dom.fiscalMonthlySub.textContent = fSec.monthlyChartSub;
    dom.fiscalAnnualTitle.textContent = fSec.annualChartTitle;
    dom.fiscalAnnualSub.textContent = fSec.annualChartSub;

    dom.fiscalKpis.innerHTML = fSec.kpis
      .map(
        (k) => `
        <article class="kpi-card">
          <div class="kpi-label">${escapeHtml(k.label)}</div>
          <div class="kpi-value tabular ${k.tone === 'neg' ? 'neg' : ''}">${escapeHtml(k.value)}</div>
          <div class="kpi-sub tabular ${k.tone === 'pos' ? 'pos' : k.tone === 'neg' ? 'neg' : ''}">${escapeHtml(k.sub)}</div>
        </article>
      `
      )
      .join('');

    renderBarChart(dom.fiscalMonthlyChart, { ...fSec.monthlyChartOpts, onHoverTooltip });
    renderBarChart(dom.fiscalAnnualChart, { ...fSec.annualChartOpts, onHoverTooltip });

    const total = fSec.mixTotal;
    dom.fiscalMix.innerHTML = `
      <div class="tax-mix-head">
        <span class="tax-mix-title">${escapeHtml(fSec.mixTitle)}</span>
        <span class="tax-mix-sub tabular">${escapeHtml(fSec.mixSub)}</span>
      </div>
      <div class="tax-mix-bar" role="img" aria-label="${escapeHtml(fSec.mixTitle)}">
        ${fSec.composition
          .map((c) => {
            const pct = (c.value / total) * 100;
            return `<span class="tax-mix-seg" style="width:${pct.toFixed(2)}%; background:${c.color}" title="${escapeHtml(c.label)}: ${escapeHtml(fSec.mixUnitPrefix)}${c.value.toFixed(2)}${escapeHtml(fSec.mixUnitSuffix)} (${pct.toFixed(1)}%)"></span>`;
          })
          .join('')}
      </div>
      <div class="tax-mix-legend">
        ${fSec.composition
          .map((c) => {
            const pct = (c.value / total) * 100;
            return `
              <span class="tax-mix-item tabular">
                <span class="legend-dot" style="background:${c.color}"></span>
                ${escapeHtml(c.label)}: <strong>${escapeHtml(fSec.mixUnitPrefix)}${c.value.toFixed(2)}${escapeHtml(fSec.mixUnitSuffix)}</strong> (${pct.toFixed(1)}%)
              </span>
            `;
          })
          .join('')}
      </div>
    `;
  }

  function renderExportsSection() {
    const eSec = getConfig().exportsSection;
    dom.exportsTitle.textContent = eSec.title;
    dom.exportsSub.textContent = eSec.subtitle;
    dom.exportsMonthlyTitle.textContent = eSec.monthlyChartTitle;
    dom.exportsMonthlySub.textContent = eSec.monthlyChartSub;
    dom.driversTitle.textContent = eSec.driversTitle;
    dom.driversSub.textContent = eSec.driversSub;

    dom.exportsKpis.innerHTML = eSec.kpis
      .map(
        (k) => `
        <article class="kpi-card">
          <div class="kpi-label">${escapeHtml(k.label)}</div>
          <div class="kpi-value tabular ${k.tone === 'neg' ? 'neg' : ''}">${escapeHtml(k.value)}</div>
          <div class="kpi-sub tabular ${k.tone === 'pos' ? 'pos' : k.tone === 'neg' ? 'neg' : ''}">${escapeHtml(k.sub)}</div>
        </article>
      `
      )
      .join('');

    renderStackedBarChart(dom.exportsMonthlyChart, {
      points: eSec.monthly,
      seriesKeys: eSec.seriesKeys,
      colors: ['#2563eb', '#059669'],
      labels: eSec.seriesLabels,
      unitPrefix: eSec.unitPrefix,
      unitSuffix: eSec.unitSuffix,
      onHoverTooltip,
    });

    const maxPos = Math.max(...eSec.topSectors.map((s) => s.yoyPct), 1);
    const maxNeg = Math.max(...eSec.negativeSectors.map((s) => Math.abs(s.yoyPct)), 1);

    const renderDriverRow = (s, maxAbs, isNeg) => {
      const w = (Math.abs(s.yoyPct) / maxAbs) * 100;
      const yoyText = isNeg
        ? `−${Math.abs(s.yoyPct).toFixed(1)}% YoY`
        : `+${s.yoyPct.toFixed(1)}% YoY`;
      return `
        <div class="export-driver-row">
          <div class="export-driver-top">
            <span class="export-driver-name">${escapeHtml(s.sector)}</span>
            <span class="tabular ${isNeg ? 'neg' : 'pos'} export-driver-yoy">${yoyText}</span>
          </div>
          <div class="rank-bar-track">
            <div class="rank-bar-fill" style="width:${w.toFixed(1)}%; background:${s.color}"></div>
          </div>
          <div class="export-driver-share tabular">${s.sharePct.toFixed(1)}% ${escapeHtml(eSec.shareLabel)}</div>
        </div>
      `;
    };

    dom.exportDriversList.innerHTML = `
      <div class="export-driver-group">
        <div class="export-group-heading pos">Top Positive Drivers</div>
        ${eSec.topSectors.map((s) => renderDriverRow(s, maxPos, false)).join('')}
      </div>
      <div class="export-driver-group">
        <div class="export-group-heading neg">Top Negative Drivers (Drags)</div>
        ${eSec.negativeSectors.map((s) => renderDriverRow(s, maxNeg, true)).join('')}
      </div>
    `;
  }

  function renderHighFrequencySection() {
    const hSec = getConfig().hfSection;
    dom.hfTitle.textContent = hSec.title;
    dom.hfSub.textContent = hSec.subtitle;

    dom.hfSparklineGrid.innerHTML = hSec.indicators
      .map(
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
      )
      .join('');

    for (const ind of hSec.indicators) {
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
    renderHeader();
    updateLiveBadge();
    applyCategoryFilter();
    renderPulse();
    renderValuationSection();
    renderFiscalSection();
    renderExportsSection();
    renderHighFrequencySection();
  }

  function open(countryId = 'india') {
    const clean = MACRO_CONFIGS[countryId] ? countryId : 'india';
    viewState.country = clean;
    render();
    fetchLivePulse(clean);
  }

  function bindEvents() {
    if (bound) return;
    bound = true;

    dom.backBtn.addEventListener('click', () => onBack?.());
    dom.compareBtn.addEventListener('click', () => onCompareBenchmark?.(getConfig().benchmarkId));

    dom.countrySwitcher.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-switch-country]');
      if (!btn) return;
      const next = btn.getAttribute('data-switch-country');
      if (next && next !== viewState.country) {
        onSwitchCountry?.(next);
      }
    });

    dom.categoryTabs.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-macro-cat]');
      if (!btn) return;
      viewState.category = btn.getAttribute('data-macro-cat');
      applyCategoryFilter();
    });

    if (dom.peHorizonSwitcher) {
      dom.peHorizonSwitcher.addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-pe-horizon]');
        if (!btn) return;
        const next = btn.getAttribute('data-pe-horizon');
        if (next && next !== viewState.peHorizon) {
          viewState.peHorizon = next;
          renderValuationSection();
        }
      });
    }
  }

  function getExportContext() {
    const cfg = getConfig();
    return {
      country: viewState.country,
      countryName: cfg.name,
      pageTitle: cfg.pageTitle,
      category: viewState.category,
      peHorizon: viewState.peHorizon,
    };
  }

  bindEvents();

  return {
    open,
    render,
    getFooterNote: () => getConfig().footerNote,
    getCountry: () => viewState.country,
    getExportContext,
  };
}
