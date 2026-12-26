/**
 * Stock Detail & Cross-Currency Performance Comparison view controller.
 */

import {
  FX_SERIES,
  HISTORY_DATES,
  QUICK_ADR_IDS,
  QUICK_ETF_IDS,
  QUICK_INDEX_IDS,
  buildAssetCatalog,
} from '../data/marketHistory.js';
import {
  CURRENCIES,
  CURRENCY_META,
  TIMEFRAMES,
  calcAdrPremiumMetrics,
  calcSeriesMetrics,
  convertPriceSeries,
  formatAssetPrice,
  formatDateShort,
  formatPctReturn,
  getFxRate,
  sliceDateRange,
} from '../engine/performance.js';
import { SERIES_PALETTE, renderPerformanceChart } from '../charts/performanceChart.js';

const MAX_SERIES = 6;

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toneClass(val) {
  if (val > 1e-6) return 'pos';
  if (val < -1e-6) return 'neg';
  return '';
}

export function createStockDetailController({
  rootEl,
  getFundStates,
  getActiveFund,
  onBack,
  onSimulateInFund,
  onSelectPrimaryStock,
  onHoverTooltip,
}) {
  const viewState = {
    symbol: null,
    compareIds: ['SP500', 'NIFTY50'],
    currencyMode: 'RAW', // 'RAW' | 'USD' | 'AUD' | 'INR' — raw numbers first!
    timeframe: '1Y',
    scaleMode: 'return', // 'return' | 'growth' | 'price'
    returnBasis: 'total', // 'total' (adjclose) | 'fito' (adjclose + FITO) | 'price' (close)
    fitoRatePct: 15,
  };

  let catalog = null;
  let bound = false;
  const liveCache = new Map(); // cacheKey -> payload
  let fetchSeq = 0;
  let dataStatus = { mode: 'loading', message: 'Loading live market data…' };

  const dom = {
    backBtn: rootEl.querySelector('#stockBackBtn'),
    breadcrumbFund: rootEl.querySelector('#stockBreadcrumbFund'),
    breadcrumbSym: rootEl.querySelector('#stockBreadcrumbSym'),
    heroSymbol: rootEl.querySelector('#stockHeroSymbol'),
    heroName: rootEl.querySelector('#stockHeroName'),
    heroBadges: rootEl.querySelector('#stockHeroBadges'),
    heroPrice: rootEl.querySelector('#stockHeroPrice'),
    heroReturn: rootEl.querySelector('#stockHeroReturn'),
    heroSubPrice: rootEl.querySelector('#stockHeroSubPrice'),
    simulateBtn: rootEl.querySelector('#stockSimulateBtn'),
    jumpInput: rootEl.querySelector('#stockJumpInput'),
    jumpDropdown: rootEl.querySelector('#stockJumpDropdown'),

    currencySwitcher: rootEl.querySelector('#currencySwitcher'),
    currencyNote: rootEl.querySelector('#currencyStatusNote'),
    timeframeSwitcher: rootEl.querySelector('#timeframeSwitcher'),
    scaleSwitcher: rootEl.querySelector('#scaleSwitcher'),
    basisSwitcher: rootEl.querySelector('#basisSwitcher'),

    activeChips: rootEl.querySelector('#compareActiveChips'),
    quickEtfs: rootEl.querySelector('#quickEtfPills'),
    quickBenchmarks: rootEl.querySelector('#quickBenchmarkPills'),
    quickAdrs: rootEl.querySelector('#quickAdrPills'),
    addCompareInput: rootEl.querySelector('#compareAddInput'),
    addCompareDropdown: rootEl.querySelector('#compareAddDropdown'),

    chartTitle: rootEl.querySelector('#perfChartTitle'),
    chartSubtitle: rootEl.querySelector('#perfChartSubtitle'),
    dataSourceBadge: rootEl.querySelector('#dataSourceBadge'),
    chartContainer: rootEl.querySelector('#perfChartContainer'),

    kpiGrid: rootEl.querySelector('#stockKpiGrid'),
    fxSummaryStrip: rootEl.querySelector('#fxSummaryStrip'),
    comparisonTableBody: rootEl.querySelector('#comparisonTableBody'),
    tableCurrencyBadge: rootEl.querySelector('#tableCurrencyBadge'),
  };

  function refreshCatalog() {
    catalog = buildAssetCatalog(getFundStates());
    return catalog;
  }

  function getDefaultComparisons(asset, activeFundId) {
    if (asset.category === 'adr' && asset.underlyingId) {
      return [asset.underlyingId, 'SP500', 'NIFTY50'];
    }
    if (asset.category === 'etf' && asset.trackedIndexId) {
      const peers = asset.trackedByEtfIds || [];
      const siblingEtfs =
        asset.id === 'INDY'
          ? ['NDIA']
          : asset.id === 'NDIA'
            ? ['INDY']
            : asset.id === 'SMIN'
              ? ['INDA']
              : asset.id === 'IIND'
                ? ['NDIA']
                : peers;
      return [asset.trackedIndexId, ...siblingEtfs].filter(
        (id, idx, arr) => id && id !== asset.id && arr.indexOf(id) === idx
      );
    }
    if (asset.category === 'etf') {
      return ['INCO', 'INDA', 'SPY', 'IIND'].filter((id) => id !== asset.id).slice(0, 3);
    }
    if (asset.category === 'index') {
      if (asset.id === 'SOL_INDIA_QUAL') {
        return ['IIND', 'NIFTY50'];
      }
      if (asset.id === 'MSCI_INDIA_SC') {
        return ['SMIN', 'NIFTY50'];
      }
      if (asset.id === 'NIFTY_MIDCAP150') {
        return ['NIFTY50', 'NIFTY_SMALLCAP250', 'MSCI_INDIA_SC'];
      }
      if (asset.id === 'NIFTY_SMALLCAP250') {
        return ['MSCI_INDIA_SC', 'NIFTY_MIDCAP150', 'NIFTY50'];
      }
      return ['SP500', 'NIFTY50', 'ASX200', 'INCO'].filter((id) => id !== asset.id).slice(0, 3);
    }
    const parentBench =
      activeFundId === 'inco'
        ? 'INCO'
        : activeFundId === 'msci_india_sc'
          ? 'MSCI_INDIA_SC'
          : activeFundId === 'nifty_midcap150'
            ? 'NIFTY_MIDCAP150'
            : activeFundId === 'nifty_smallcap250'
              ? 'NIFTY_SMALLCAP250'
              : 'NIFTY50';
    if (asset.adrId) {
      return [asset.adrId, 'SP500', parentBench].filter(
        (id, idx, arr) => id !== asset.id && arr.indexOf(id) === idx
      );
    }
    const defaults = ['SP500'];
    if (parentBench !== asset.id) {
      defaults.push(parentBench);
    }
    return defaults;
  }

  function open(symbol, { resetCurrency = true } = {}) {
    const cat = refreshCatalog();
    const upper = String(symbol || '').toUpperCase();
    const asset = cat.get(upper) || cat.get('HDFCBANK');
    const isNewStock = viewState.symbol !== asset.id;

    viewState.symbol = asset.id;
    if (resetCurrency) {
      // Always start with raw numbers first when opening a stock or ETF
      viewState.currencyMode = 'RAW';
    }
    if (isNewStock || viewState.compareIds.length === 0) {
      viewState.compareIds = getDefaultComparisons(asset, getActiveFund().id);
    } else {
      viewState.compareIds = viewState.compareIds.filter((id) => id !== asset.id && cat.has(id));
    }

    render();
  }

  function getOrderedIds(cat) {
    const primary = cat.get(viewState.symbol) || cat.get('HDFCBANK');
    return [
      primary.id,
      ...viewState.compareIds.filter((id) => id !== primary.id && cat.has(id)),
    ].slice(0, MAX_SERIES);
  }

  function getBasisLabel(basis = viewState.returnBasis) {
    if (basis === 'fito') return `Total + FITO (${viewState.fitoRatePct}%)`;
    if (basis === 'price') return 'Price Only';
    return 'Total Return';
  }

  function makeLiveCacheKey(
    orderedIds,
    timeframe,
    basis = viewState.returnBasis,
    fitoRatePct = viewState.fitoRatePct
  ) {
    const ratePart = basis === 'fito' ? `@${fitoRatePct}` : '';
    return `${timeframe}|${basis}${ratePart}|${[...orderedIds].sort().join(',')}`;
  }

  function updateDataSourceBadge() {
    if (!dom.dataSourceBadge) return;
    dom.dataSourceBadge.classList.remove('is-live', 'is-loading', 'is-fallback');
    dom.dataSourceBadge.classList.add(`is-${dataStatus.mode}`);
    dom.dataSourceBadge.textContent = dataStatus.message;
  }

  async function fetchLiveHistory(orderedIds, timeframe) {
    const basis = viewState.returnBasis;
    const fitoRatePct = viewState.fitoRatePct;
    const cacheKey = makeLiveCacheKey(orderedIds, timeframe, basis, fitoRatePct);
    const seq = ++fetchSeq;
    dataStatus = { mode: 'loading', message: 'Loading live market data…' };
    updateDataSourceBadge();

    try {
      const params = new URLSearchParams({
        symbols: orderedIds.join(','),
        range: timeframe,
        basis,
      });
      if (basis === 'fito') {
        params.set('fitoRate', String(fitoRatePct));
      }
      const resp = await fetch(`/api/history?${params.toString()}`);
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const payload = await resp.json();
      if (!payload?.ok || !Array.isArray(payload.dates) || payload.dates.length < 2) {
        throw new Error(payload?.error || 'Incomplete live payload');
      }
      liveCache.set(cacheKey, payload);
      if (seq === fetchSeq) {
        const srcName = payload.source === 'yahoo+msci' ? 'Yahoo Finance & MSCI' : 'Yahoo Finance';
        const basisName = getBasisLabel(basis);
        dataStatus =
          payload.missing && payload.missing.length > 0
            ? {
                mode: 'live',
                message: `Live · ${srcName} (${basisName}; fallback for ${payload.missing.join(', ')})`,
              }
            : { mode: 'live', message: `Live · ${srcName} (${basisName})` };
        render();
      }
    } catch {
      if (seq === fetchSeq) {
        dataStatus = {
          mode: 'fallback',
          message: 'Modeled Fallback (offline / Yahoo unavailable)',
        };
        updateDataSourceBadge();
      }
    }
  }

  function computeComparisonData() {
    const cat = refreshCatalog();
    const primary = cat.get(viewState.symbol) || cat.get('HDFCBANK');
    const orderedIds = getOrderedIds(cat);
    const cacheKey = makeLiveCacheKey(orderedIds, viewState.timeframe);
    const livePayload = liveCache.get(cacheKey);

    let dates;
    let fxSlice;
    let seriesList;

    if (livePayload && Array.isArray(livePayload.dates) && livePayload.dates.length >= 2) {
      dates = livePayload.dates;
      fxSlice = livePayload.fxSeries;
      const missingSet = new Set(livePayload.missing || []);
      const srcName = livePayload.source === 'yahoo+msci' ? 'Yahoo Finance & MSCI' : 'Yahoo Finance';
      const basisName = getBasisLabel(viewState.returnBasis);
      if (missingSet.size > 0) {
        dataStatus = {
          mode: 'live',
          message: `Live · ${srcName} (${basisName}; fallback for ${Array.from(missingSet).join(', ')})`,
        };
      } else {
        dataStatus = { mode: 'live', message: `Live · ${srcName} (${basisName})` };
      }

      const fallbackRange = sliceDateRange(HISTORY_DATES, viewState.timeframe);
      seriesList = orderedIds.map((id, idx) => {
        const asset = cat.get(id);
        const liveArr = livePayload.series?.[id];
        let nativeSlice;
        if (Array.isArray(liveArr) && liveArr.length === dates.length) {
          nativeSlice = liveArr;
        } else {
          // Resample fallback series to match live date count if a single symbol was unavailable
          const rawFallback = asset.prices.slice(fallbackRange.startIdx, fallbackRange.endIdx + 1);
          nativeSlice = dates.map((_, i) => {
            const pos = Math.round((i / Math.max(1, dates.length - 1)) * Math.max(0, rawFallback.length - 1));
            return rawFallback[pos];
          });
        }

        const converted = convertPriceSeries({
          prices: nativeSlice,
          nativeCurrency: asset.nativeCurrency,
          targetCurrency: viewState.currencyMode,
          fxSeries: fxSlice,
        });

        const metrics = calcSeriesMetrics({
          dates,
          nativePrices: nativeSlice,
          displayPrices: converted.prices,
          nativeCurrency: asset.nativeCurrency,
          displayCurrency: converted.displayCurrency,
          isConverted: converted.isConverted,
        });

        const rawArr = livePayload.rawSeries?.[id];
        const rawNativePrices =
          Array.isArray(rawArr) && rawArr.length === dates.length ? rawArr : nativeSlice;

        return {
          ...asset,
          color: SERIES_PALETTE[idx % SERIES_PALETTE.length],
          isPrimary: idx === 0,
          fitoMeta: livePayload.fitoMeta?.[id] || null,
          nativePrices: nativeSlice,
          rawNativePrices,
          displayPrices: converted.prices,
          displayCurrency: converted.displayCurrency,
          isConverted: converted.isConverted,
          metrics,
        };
      });

      const adrItem = seriesList.find(
        (s) => s.category === 'adr' && seriesList.some((u) => u.id === s.underlyingId)
      );
      const nseItem = adrItem ? seriesList.find((u) => u.id === adrItem.underlyingId) : null;
      const adrPremium =
        adrItem && nseItem
          ? calcAdrPremiumMetrics({
              adrPricesUsd: adrItem.rawNativePrices,
              nsePricesInr: nseItem.rawNativePrices,
              fxSeries: fxSlice,
              shareRatio: adrItem.adrShareRatio,
            })
          : null;
      const adrPairInfo = adrPremium
        ? { ...adrPremium, adrDisplay: adrItem.displaySymbol, nseDisplay: nseItem.displaySymbol }
        : null;

      return {
        primary,
        range: { startIdx: 0, endIdx: dates.length - 1, dates },
        fxSlice,
        seriesList,
        adrPairInfo,
        cat,
        needsFetch: false,
        orderedIds,
      };
    }

    // Immediate fallback view while live data loads
    const range = sliceDateRange(HISTORY_DATES, viewState.timeframe);
    dates = range.dates;
    fxSlice = FX_SERIES.slice(range.startIdx, range.endIdx + 1);

    seriesList = orderedIds.map((id, idx) => {
      const asset = cat.get(id);
      const nativeSlice = asset.prices.slice(range.startIdx, range.endIdx + 1);
      const converted = convertPriceSeries({
        prices: nativeSlice,
        nativeCurrency: asset.nativeCurrency,
        targetCurrency: viewState.currencyMode,
        fxSeries: fxSlice,
      });

      const metrics = calcSeriesMetrics({
        dates,
        nativePrices: nativeSlice,
        displayPrices: converted.prices,
        nativeCurrency: asset.nativeCurrency,
        displayCurrency: converted.displayCurrency,
        isConverted: converted.isConverted,
      });

      return {
        ...asset,
        color: SERIES_PALETTE[idx % SERIES_PALETTE.length],
        isPrimary: idx === 0,
        nativePrices: nativeSlice,
        rawNativePrices: nativeSlice,
        displayPrices: converted.prices,
        displayCurrency: converted.displayCurrency,
        isConverted: converted.isConverted,
        metrics,
      };
    });

    const adrItem = seriesList.find(
      (s) => s.category === 'adr' && seriesList.some((u) => u.id === s.underlyingId)
    );
    const nseItem = adrItem ? seriesList.find((u) => u.id === adrItem.underlyingId) : null;
    const adrPremium =
      adrItem && nseItem
        ? calcAdrPremiumMetrics({
            adrPricesUsd: adrItem.rawNativePrices,
            nsePricesInr: nseItem.rawNativePrices,
            fxSeries: fxSlice,
            shareRatio: adrItem.adrShareRatio,
          })
        : null;
    const adrPairInfo = adrPremium
      ? { ...adrPremium, adrDisplay: adrItem.displaySymbol, nseDisplay: nseItem.displaySymbol }
      : null;

    return { primary, range, fxSlice, seriesList, adrPairInfo, cat, needsFetch: true, orderedIds };
  }

  function renderCurrencyControls(fxSlice) {
    dom.currencySwitcher.innerHTML = CURRENCIES.map((cur) => {
      const active = viewState.currencyMode === cur.id;
      return `
        <button
          class="seg-btn currency-btn ${active ? 'is-active' : ''}"
          data-currency="${cur.id}"
          role="tab"
          aria-selected="${active}"
          type="button"
        >
          ${escapeHtml(cur.fullLabel)}
        </button>
      `;
    }).join('');

    const fxStart = fxSlice[0];
    const fxEnd = fxSlice[fxSlice.length - 1];
    if (viewState.currencyMode === 'RAW') {
      dom.currencyNote.innerHTML = `
        <span class="fx-pill is-raw">Raw native currencies</span>
        <span class="fx-note-text">No FX conversion applied — click <strong>USD</strong>, <strong>AUD</strong>, or <strong>INR</strong> to convert all prices into one currency</span>
      `;
    } else {
      const target = viewState.currencyMode;
      const meta = CURRENCY_META[target];
      const pairNotes = [];
      if (target === 'USD' && fxStart && fxEnd) {
        const chg = (fxEnd.usdInr / fxStart.usdInr - 1) * 100;
        pairNotes.push(
          `USD/INR: ₹${fxStart.usdInr.toFixed(2)} → ₹${fxEnd.usdInr.toFixed(2)} (${formatPctReturn(chg, 1)})`
        );
      } else if (target === 'INR' && fxStart && fxEnd) {
        const chg = (fxEnd.usdInr / fxStart.usdInr - 1) * 100;
        pairNotes.push(
          `USD/INR: ₹${fxStart.usdInr.toFixed(2)} → ₹${fxEnd.usdInr.toFixed(2)} (${formatPctReturn(chg, 1)})`
        );
      } else if (target === 'AUD' && fxStart && fxEnd) {
        const audInrStart = getFxRate('AUD', 'INR', fxStart);
        const audInrEnd = getFxRate('AUD', 'INR', fxEnd);
        const chgUsd = (fxEnd.usdAud / fxStart.usdAud - 1) * 100;
        pairNotes.push(
          `USD/AUD: A$${fxStart.usdAud.toFixed(2)} → A$${fxEnd.usdAud.toFixed(2)} (${formatPctReturn(chgUsd, 1)})`
        );
        pairNotes.push(`AUD/INR: ₹${audInrStart.toFixed(2)} → ₹${audInrEnd.toFixed(2)}`);
      }
      dom.currencyNote.innerHTML = `
        <span class="fx-pill is-converted">Converted to ${escapeHtml(meta.fullLabel)}</span>
        <span class="fx-note-text tabular">${escapeHtml(pairNotes.join(' · '))}</span>
      `;
    }

    if (viewState.returnBasis === 'fito') {
      const rateButtons = [10, 15, 20, 25]
        .map(
          (r) => `
          <button
            class="mini-tab ${viewState.fitoRatePct === r ? 'is-active' : ''}"
            data-fito-rate="${r}"
            type="button"
            aria-pressed="${viewState.fitoRatePct === r}"
          >${r}%</button>
        `
        )
        .join('');
      dom.currencyNote.innerHTML += `
        <div class="fito-rate-bar">
          <span class="fito-rate-label">Assumed Foreign Tax (FITO):</span>
          <div class="fito-rate-pills">${rateButtons}</div>
          <span class="fx-note-text">Est. claimable FITO on realized distributions (personal / 15% Super accum.; non-refundable in 0% pension phase; excludes unrealized deferred Indian CGT in NAV).</span>
        </div>
      `;
    }
  }

  function renderTimeframeAndScale() {
    dom.timeframeSwitcher.innerHTML = TIMEFRAMES.map(
      (tf) => `
        <button
          class="mini-tab ${viewState.timeframe === tf.id ? 'is-active' : ''}"
          data-tf="${tf.id}"
          type="button"
          aria-pressed="${viewState.timeframe === tf.id}"
        >${tf.label}</button>
      `
    ).join('');

    const scales = [
      { id: 'return', label: '% Return' },
      { id: 'growth', label: '10k Growth' },
      { id: 'price', label: 'Price' },
    ];
    dom.scaleSwitcher.innerHTML = scales
      .map(
        (sc) => `
          <button
            class="mini-tab ${viewState.scaleMode === sc.id ? 'is-active' : ''}"
            data-scale="${sc.id}"
            type="button"
            aria-pressed="${viewState.scaleMode === sc.id}"
          >${sc.label}</button>
        `
      )
      .join('');

    if (dom.basisSwitcher) {
      const bases = [
        { id: 'total', label: 'Total Return' },
        { id: 'fito', label: 'Total + FITO' },
        { id: 'price', label: 'Price Only' },
      ];
      dom.basisSwitcher.innerHTML = bases
        .map(
          (b) => `
            <button
              class="mini-tab ${viewState.returnBasis === b.id ? 'is-active' : ''}"
              data-basis="${b.id}"
              type="button"
              aria-pressed="${viewState.returnBasis === b.id}"
            >${b.label}</button>
          `
        )
        .join('');
    }
  }

  function renderHero(primarySeries, adrPairInfo = null) {
    const activeFund = getActiveFund();
    const isRaw = viewState.currencyMode === 'RAW';
    const m = primarySeries.metrics;

    dom.breadcrumbFund.textContent = activeFund.ticker;
    dom.breadcrumbSym.textContent = primarySeries.displaySymbol;
    dom.backBtn.textContent = `← Back to ${activeFund.ticker}`;

    dom.heroSymbol.textContent = primarySeries.displaySymbol;
    dom.heroName.textContent = primarySeries.name;

    const membershipBadges = primarySeries.memberships
      .map(
        (mem) => `
          <button
            class="fund-weight-pill"
            data-sim-fund="${escapeHtml(mem.fundId)}"
            type="button"
            title="Simulate ${escapeHtml(primarySeries.symbol)} in ${escapeHtml(mem.ticker)}"
          >
            ${escapeHtml(mem.ticker)}: <strong class="tabular">${mem.weight.toFixed(2)}%</strong>
          </button>
        `
      )
      .join('');

    const pairId =
      primarySeries.underlyingId ||
      primarySeries.adrId ||
      primarySeries.trackedIndexId ||
      (primarySeries.category === 'index' && primarySeries.trackedByEtfIds?.[0]) ||
      null;
    const pairLabel = primarySeries.underlyingId
      ? `Underlying: ${primarySeries.underlyingId} (NSE) →`
      : primarySeries.adrId
        ? `NYSE ADR: ${catalog?.get(pairId)?.displaySymbol || pairId} →`
        : primarySeries.trackedIndexId
          ? `Tracks: ${catalog?.get(pairId)?.displaySymbol || pairId} →`
          : `ETF: ${catalog?.get(pairId)?.displaySymbol || pairId} →`;
    const pairBadge = pairId
      ? `<button
            class="fund-weight-pill"
            data-switch-pair="${escapeHtml(pairId)}"
            type="button"
            title="Switch primary view to ${escapeHtml(pairId)}"
          >
            ${escapeHtml(pairLabel)}
          </button>`
      : '';

    const adrPremBadge = adrPairInfo
      ? `<span class="adr-prem-pill ${
          adrPairInfo.endPremiumPct > 4
            ? 'is-high'
            : adrPairInfo.endPremiumPct < -0.5
              ? 'is-disc'
              : 'is-fair'
        }" title="Based on unadjusted closing prices vs implied parity (${adrPairInfo.shareRatio}× ${escapeHtml(adrPairInfo.nseDisplay)} / USD-INR)">
          ${adrPairInfo.endPremiumPct >= 0 ? 'ADR Premium' : 'ADR Discount'}: <strong class="tabular">${escapeHtml(formatPctReturn(adrPairInfo.endPremiumPct, 2))}</strong>
        </span>`
      : '';

    dom.heroBadges.innerHTML = `
      <span class="sector-pill">${escapeHtml(primarySeries.sector)}</span>
      <span class="currency-tag">${escapeHtml(primarySeries.exchange)} · ${escapeHtml(primarySeries.nativeCurrency)}</span>
      ${primarySeries.expenseRatioPct != null ? `<span class="currency-tag">MER ${primarySeries.expenseRatioPct.toFixed(2)}%</span>` : ''}
      ${primarySeries.adrRatio ? `<span class="currency-tag">${escapeHtml(primarySeries.adrRatio)}</span>` : ''}
      ${adrPremBadge}
      ${pairBadge}
      ${membershipBadges}
    `;

    dom.heroBadges.querySelectorAll('[data-sim-fund]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onSimulateInFund?.(btn.getAttribute('data-sim-fund'), primarySeries.symbol);
      });
    });

    dom.heroBadges.querySelectorAll('[data-switch-pair]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onSelectPrimaryStock?.(btn.getAttribute('data-switch-pair'));
      });
    });

    const fundStates = getFundStates?.() || {};
    const simMemberships = primarySeries.memberships.filter((mem) => Boolean(fundStates[mem.fundId]));
    const isFundConstituent = simMemberships.length > 0;
    const SIMULATED_FUND_MAP = {
      NIFTY50: 'nifty50',
      INCO: 'inco',
      MSCI_INDIA_SC: 'msci_india_sc',
      NIFTY_MIDCAP150: 'nifty_midcap150',
      NIFTY_SMALLCAP250: 'nifty_smallcap250',
    };
    const isSimulatedFund = Object.prototype.hasOwnProperty.call(SIMULATED_FUND_MAP, primarySeries.id);
    dom.simulateBtn.hidden = !(isFundConstituent || isSimulatedFund);
    if (isFundConstituent) {
      const targetMem =
        simMemberships.find((mem) => mem.fundId === activeFund.id) || simMemberships[0];
      dom.simulateBtn.textContent = `Simulate in ${targetMem.ticker} →`;
      dom.simulateBtn.dataset.fundId = targetMem.fundId;
    } else if (isSimulatedFund) {
      dom.simulateBtn.textContent = `Simulate ${primarySeries.displaySymbol} →`;
      dom.simulateBtn.dataset.fundId = SIMULATED_FUND_MAP[primarySeries.id];
    }

    // Price & period return in currently selected currency
    const priceText = formatAssetPrice(m.endPrice, primarySeries.displayCurrency, {
      isIndex: primarySeries.isIndex,
      isRawMode: isRaw,
    });
    dom.heroPrice.textContent = priceText;
    dom.heroReturn.textContent = `${formatPctReturn(m.totalReturnPct, 2)} (${viewState.timeframe})`;
    dom.heroReturn.className = `stock-hero-ret tabular ${toneClass(m.totalReturnPct)}`;

    if (primarySeries.isConverted) {
      const nativePriceText = formatAssetPrice(m.nativeEndPrice, primarySeries.nativeCurrency, {
        isIndex: primarySeries.isIndex,
        isRawMode: true,
      });
      dom.heroSubPrice.textContent = `Native: ${nativePriceText} (${primarySeries.nativeCurrency}) · Native ${viewState.timeframe}: ${formatPctReturn(m.nativeReturnPct, 2)} · FX: ${formatPctReturn(m.fxImpactPct, 2)}`;
    } else {
      const startPriceText = formatAssetPrice(m.startPrice, primarySeries.displayCurrency, {
        isIndex: primarySeries.isIndex,
        isRawMode: isRaw,
      });
      dom.heroSubPrice.textContent = `${viewState.timeframe} start: ${startPriceText} · Native ${primarySeries.nativeCurrency}`;
    }

    if (document.activeElement !== dom.jumpInput) {
      dom.jumpInput.value = '';
    }
  }

  function renderComparisonBar(seriesList, cat) {
    // Active chips
    dom.activeChips.innerHTML = seriesList
      .map((s) => {
        const retText = formatPctReturn(s.metrics.totalReturnPct, 1);
        const curLabel =
          viewState.currencyMode === 'RAW'
            ? s.nativeCurrency
            : s.isConverted
              ? `${s.nativeCurrency}→${s.displayCurrency}`
              : s.displayCurrency;
        return `
          <span class="compare-chip ${s.isPrimary ? 'is-primary' : ''}">
            <span class="compare-dot" style="background:${s.color}"></span>
            <span class="compare-sym">${escapeHtml(s.displaySymbol)}</span>
            <span class="compare-cur">${escapeHtml(curLabel)}</span>
            <span class="compare-ret tabular ${toneClass(s.metrics.totalReturnPct)}">${escapeHtml(retText)}</span>
            ${
              s.isPrimary
                ? ''
                : `<button class="compare-remove" data-remove-id="${escapeHtml(s.id)}" type="button" aria-label="Remove ${escapeHtml(s.displaySymbol)}">×</button>`
            }
          </span>
        `;
      })
      .join('');

    // Quick ETF & index toggles
    const activeSet = new Set(seriesList.map((s) => s.id));
    const renderTogglePills = (ids) =>
      ids
        .filter((id) => id !== viewState.symbol)
        .map((id) => {
          const asset = cat.get(id);
          if (!asset) return '';
          const isActive = activeSet.has(id);
          const disabled = !isActive && seriesList.length >= MAX_SERIES;
          return `
            <button
              class="bench-pill ${isActive ? 'is-active' : ''}"
              data-toggle-bench="${escapeHtml(id)}"
              type="button"
              ${disabled ? 'disabled' : ''}
            >
              <span>${isActive ? '✓ ' : '+ '}${escapeHtml(asset.displaySymbol)}</span>
              <span class="bench-cur">${escapeHtml(asset.nativeCurrency)}</span>
            </button>
          `;
        })
        .join('');

    dom.quickEtfs.innerHTML = renderTogglePills(QUICK_ETF_IDS);
    dom.quickBenchmarks.innerHTML = renderTogglePills(QUICK_INDEX_IDS);
    if (dom.quickAdrs) {
      const primaryUnderlying = seriesList[0]?.underlyingId;
      const adrPillIds = primaryUnderlying
        ? [primaryUnderlying, ...QUICK_ADR_IDS.filter((id) => id !== primaryUnderlying)]
        : QUICK_ADR_IDS;
      dom.quickAdrs.innerHTML = renderTogglePills(adrPillIds);
    }
  }

  function renderKpis(seriesList, fxSlice) {
    const primary = seriesList[0];
    const compare = seriesList[1] || null;
    const isRaw = viewState.currencyMode === 'RAW';
    const pm = primary.metrics;

    // Card 1: Primary return
    const fitoCard1Extra =
      viewState.returnBasis === 'fito' && primary.fitoMeta?.fitoBoostPct > 0.01
        ? ` · incl. +${primary.fitoMeta.fitoBoostPct.toFixed(2)}% FITO (${formatAssetPrice(primary.fitoMeta.totalFitoPerUnit, primary.nativeCurrency)}/u)`
        : '';
    const card1Sub = (primary.isConverted
      ? `Native: ${formatPctReturn(pm.nativeReturnPct, 2)} · FX: ${formatPctReturn(pm.fxImpactPct, 2)}`
      : `In native ${primary.nativeCurrency} (raw)`) + fitoCard1Extra;

    // Card 2: Spread vs first comparison
    let card2Title = 'Add a Benchmark';
    let card2Val = '—';
    let card2Tone = '';
    let card2Sub = 'Select S&P 500, NIFTY 50, or another stock';
    if (compare) {
      const spread = pm.totalReturnPct - compare.metrics.totalReturnPct;
      const isTrackedPair = Boolean(primary.trackedIndexId && compare.id === primary.trackedIndexId);
      card2Title = isTrackedPair
        ? `Tracking Drag vs ${compare.displaySymbol}`
        : `Spread vs ${compare.displaySymbol}`;
      card2Val = formatPctReturn(spread, 2);
      card2Tone = toneClass(spread);
      if (isTrackedPair) {
        const parts = [];
        if (pm.cagrPct !== null && compare.metrics.cagrPct !== null) {
          parts.push(`${formatPctReturn(pm.cagrPct - compare.metrics.cagrPct, 2)}/yr`);
        }
        if (primary.expenseRatioPct != null) {
          parts.push(`MER ${primary.expenseRatioPct.toFixed(2)}%`);
        }
        if (isRaw && primary.nativeCurrency !== compare.nativeCurrency) {
          parts.push(`Switch to ${primary.nativeCurrency} for same-currency drag`);
        } else {
          parts.push(getBasisLabel(viewState.returnBasis));
          if (viewState.returnBasis === 'fito' && primary.fitoMeta?.fitoBoostPct > 0.01) {
            parts.push(`+${primary.fitoMeta.fitoBoostPct.toFixed(1)}% FITO`);
          }
        }
        card2Sub = parts.join(' · ');
      } else {
        card2Sub = `${primary.displaySymbol} ${formatPctReturn(pm.totalReturnPct, 1)} vs ${compare.displaySymbol} ${formatPctReturn(compare.metrics.totalReturnPct, 1)}`;
      }
    }

    // Card 3: Price Range in active currency
    const lowStr = formatAssetPrice(pm.lowPrice, primary.displayCurrency, {
      isIndex: primary.isIndex,
      isRawMode: isRaw,
    });
    const highStr = formatAssetPrice(pm.highPrice, primary.displayCurrency, {
      isIndex: primary.isIndex,
      isRawMode: isRaw,
    });
    const endStr = formatAssetPrice(pm.endPrice, primary.displayCurrency, {
      isIndex: primary.isIndex,
      isRawMode: isRaw,
    });

    // Card 4: Currency / FX summary
    const fxStart = fxSlice[0];
    const fxEnd = fxSlice[fxSlice.length - 1];
    let card4Title = 'Currency Mode';
    let card4Val = 'Raw Numbers';
    let card4Tone = '';
    let card4Sub = 'Click USD, AUD, or INR above to convert';
    if (!isRaw && fxStart && fxEnd) {
      const target = viewState.currencyMode;
      const fxRateStart = getFxRate(primary.nativeCurrency, target, fxStart);
      const fxRateEnd = getFxRate(primary.nativeCurrency, target, fxEnd);
      const fxMovePct = fxRateStart > 0 ? (fxRateEnd / fxRateStart - 1) * 100 : 0;
      card4Title =
        primary.nativeCurrency === target
          ? `Converted Benchmark Currency`
          : `${primary.nativeCurrency} → ${target} FX Move`;
      if (primary.nativeCurrency === target) {
        // Show USD->target move for comparison reference
        const refFrom = target === 'INR' ? 'USD' : 'INR';
        const r0 = getFxRate(refFrom, target, fxStart);
        const r1 = getFxRate(refFrom, target, fxEnd);
        const rChg = r0 > 0 ? (r1 / r0 - 1) * 100 : 0;
        card4Title = `${refFrom} → ${target} FX (${viewState.timeframe})`;
        card4Val = formatPctReturn(rChg, 2);
        card4Tone = toneClass(rChg);
        card4Sub = `${primary.displaySymbol} stays in ${target}; foreign assets converted`;
      } else {
        card4Val = formatPctReturn(fxMovePct, 2);
        card4Tone = toneClass(fxMovePct);
        card4Sub = `${primary.displaySymbol} return impact: ${formatPctReturn(pm.fxImpactPct, 2)}`;
      }
    }

    dom.kpiGrid.innerHTML = `
      <article class="kpi-card">
        <div class="kpi-label">${escapeHtml(primary.displaySymbol)} Return (${escapeHtml(viewState.timeframe)})</div>
        <div class="kpi-value tabular ${toneClass(pm.totalReturnPct)}">${escapeHtml(formatPctReturn(pm.totalReturnPct, 2))}</div>
        <div class="kpi-sub tabular">${escapeHtml(card1Sub)}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">${escapeHtml(card2Title)}</div>
        <div class="kpi-value tabular ${card2Tone}">${escapeHtml(card2Val)}</div>
        <div class="kpi-sub tabular">${escapeHtml(card2Sub)}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">${escapeHtml(viewState.timeframe)} Range (${escapeHtml(primary.displayCurrency)})</div>
        <div class="kpi-value tabular">${escapeHtml(endStr)}</div>
        <div class="kpi-sub tabular">L: ${escapeHtml(lowStr)} · H: ${escapeHtml(highStr)}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">${escapeHtml(card4Title)}</div>
        <div class="kpi-value tabular ${card4Tone}">${escapeHtml(card4Val)}</div>
        <div class="kpi-sub tabular">${escapeHtml(card4Sub)}</div>
      </article>
    `;
  }

  function renderFxStrip(range, fxSlice, adrPairInfo = null) {
    const start = fxSlice[0];
    const end = fxSlice[fxSlice.length - 1];
    if (!start || !end) {
      dom.fxSummaryStrip.hidden = true;
      return;
    }
    dom.fxSummaryStrip.hidden = false;
    const usdInrChg = (end.usdInr / start.usdInr - 1) * 100;
    const usdAudChg = (end.usdAud / start.usdAud - 1) * 100;
    const audInrStart = getFxRate('AUD', 'INR', start);
    const audInrEnd = getFxRate('AUD', 'INR', end);
    const audInrChg = (audInrEnd / audInrStart - 1) * 100;

    dom.fxSummaryStrip.innerHTML = `
      <div class="fx-strip-head">
        <span class="fx-strip-title">Historical FX Rates (${escapeHtml(formatDateShort(range.dates[0]))} → ${escapeHtml(formatDateShort(range.dates[range.dates.length - 1]))})</span>
        <span class="fx-strip-mode">${
          viewState.currencyMode === 'RAW'
            ? 'Reference only in Raw mode'
            : `Applied date-by-date for ${escapeHtml(viewState.currencyMode)} conversion`
        }</span>
      </div>
      <div class="fx-pairs">
        <div class="fx-pair-item">
          <span class="fx-pair-name">USD / INR</span>
          <strong class="tabular">₹${start.usdInr.toFixed(2)} → ₹${end.usdInr.toFixed(2)}</strong>
          <span class="tabular ${toneClass(usdInrChg)}">${escapeHtml(formatPctReturn(usdInrChg, 2))}</span>
        </div>
        <div class="fx-pair-item">
          <span class="fx-pair-name">USD / AUD</span>
          <strong class="tabular">A$${start.usdAud.toFixed(2)} → A$${end.usdAud.toFixed(2)}</strong>
          <span class="tabular ${toneClass(usdAudChg)}">${escapeHtml(formatPctReturn(usdAudChg, 2))}</span>
        </div>
        <div class="fx-pair-item">
          <span class="fx-pair-name">AUD / INR</span>
          <strong class="tabular">₹${audInrStart.toFixed(2)} → ₹${audInrEnd.toFixed(2)}</strong>
          <span class="tabular ${toneClass(audInrChg)}">${escapeHtml(formatPctReturn(audInrChg, 2))}</span>
        </div>
      </div>
      ${
        adrPairInfo
          ? `<div class="adr-premium-strip">
              <div class="fx-strip-head">
                <span class="fx-strip-title">Live ADR Parity &amp; Premium (${escapeHtml(adrPairInfo.adrDisplay)} vs ${escapeHtml(adrPairInfo.shareRatio)}× ${escapeHtml(adrPairInfo.nseDisplay)} / USD-INR)</span>
                <span class="fx-strip-mode">Calculated from unadjusted closing prices</span>
              </div>
              <div class="fx-pairs">
                <div class="fx-pair-item">
                  <span class="fx-pair-name">${adrPairInfo.endPremiumPct >= 0 ? 'Current Premium' : 'Current Discount'}</span>
                  <strong class="tabular ${adrPairInfo.endPremiumPct > 4 ? 'neg' : adrPairInfo.endPremiumPct < -0.5 ? 'pos' : ''}">${escapeHtml(formatPctReturn(adrPairInfo.endPremiumPct, 2))}</strong>
                  <span class="fx-strip-mode tabular">$${adrPairInfo.endAdrUsd.toFixed(2)} vs $${adrPairInfo.endParityUsd.toFixed(2)} parity</span>
                </div>
                <div class="fx-pair-item">
                  <span class="fx-pair-name">${escapeHtml(viewState.timeframe)} Shift</span>
                  <strong class="tabular">${escapeHtml(formatPctReturn(adrPairInfo.startPremiumPct, 2))} → ${escapeHtml(formatPctReturn(adrPairInfo.endPremiumPct, 2))}</strong>
                  <span class="tabular ${toneClass(adrPairInfo.compressionImpactPct)}">Impact: ${escapeHtml(formatPctReturn(adrPairInfo.compressionImpactPct, 2))}</span>
                </div>
                <div class="fx-pair-item">
                  <span class="fx-pair-name">${escapeHtml(viewState.timeframe)} Range</span>
                  <strong class="tabular">Avg ${escapeHtml(formatPctReturn(adrPairInfo.avgPremiumPct, 1))}</strong>
                  <span class="fx-strip-mode tabular">L ${escapeHtml(formatPctReturn(adrPairInfo.minPremiumPct, 1))} · H ${escapeHtml(formatPctReturn(adrPairInfo.maxPremiumPct, 1))}</span>
                </div>
              </div>
            </div>`
          : ''
      }
    `;
  }

  function renderComparisonTable(seriesList) {
    const isRaw = viewState.currencyMode === 'RAW';
    dom.tableCurrencyBadge.textContent = isRaw
      ? 'Raw (Native Currencies)'
      : `All Converted to ${CURRENCY_META[viewState.currencyMode]?.fullLabel}`;

    dom.comparisonTableBody.innerHTML = seriesList
      .map((s) => {
        const m = s.metrics;
        const startText = formatAssetPrice(m.startPrice, s.displayCurrency, {
          isIndex: s.isIndex,
          isRawMode: isRaw,
        });
        const endText = formatAssetPrice(m.endPrice, s.displayCurrency, {
          isIndex: s.isIndex,
          isRawMode: isRaw,
        });
        const growthText = formatAssetPrice(m.growthOf10k, s.displayCurrency, {
          isIndex: false,
          isRawMode: false,
          decimals: 0,
        });

        const fxCell = isRaw
          ? '<span class="muted-cell">Raw</span>'
          : s.isConverted
            ? `<span class="${toneClass(m.fxImpactPct)}">${escapeHtml(formatPctReturn(m.fxImpactPct, 2))}</span>`
            : '<span class="muted-cell">0.00% (same)</span>';

        const cagrText = m.cagrPct === null ? '—' : formatPctReturn(m.cagrPct, 2);
        const canFocus = !s.isPrimary;

        return `
          <tr class="${s.isPrimary ? 'is-selected' : ''} ${canFocus ? 'is-clickable' : ''}" ${
            canFocus ? `data-focus-stock="${escapeHtml(s.id)}"` : ''
          }>
            <td>
              <div class="tbl-asset-cell">
                <span class="compare-dot" style="background:${s.color}"></span>
                <div>
                  <div class="tbl-asset-top">
                    <strong>${escapeHtml(s.displaySymbol)}</strong>
                    ${s.isPrimary ? '<span class="primary-pill">Primary</span>' : ''}
                    <span class="cur-mini-badge">${escapeHtml(s.nativeCurrency)}</span>
                    ${
                      viewState.returnBasis === 'fito' && s.fitoMeta?.fitoBoostPct > 0.01
                        ? `<span class="fito-pill" title="Est. ${escapeHtml(formatAssetPrice(s.fitoMeta.totalFitoPerUnit, s.nativeCurrency))}/unit across ${escapeHtml(s.fitoMeta.divCount)} distribution(s) at ${escapeHtml(s.fitoMeta.fitoTaxRatePct)}% foreign tax">+${escapeHtml(s.fitoMeta.fitoBoostPct.toFixed(1))}% FITO</span>`
                        : ''
                    }
                  </div>
                  <div class="picker-opt-name">${escapeHtml(s.name)}</div>
                </div>
              </div>
            </td>
            <td class="num tabular">${escapeHtml(startText)}${isRaw && s.isIndex ? ` <span class="muted-unit">${s.nativeCurrency}</span>` : ''}</td>
            <td class="num tabular"><strong>${escapeHtml(endText)}</strong>${isRaw && s.isIndex ? ` <span class="muted-unit">${s.nativeCurrency}</span>` : ''}</td>
            <td class="num tabular"><strong class="${toneClass(m.totalReturnPct)}">${escapeHtml(formatPctReturn(m.totalReturnPct, 2))}</strong></td>
            <td class="num tabular ${toneClass(m.nativeReturnPct)}">${escapeHtml(formatPctReturn(m.nativeReturnPct, 2))}</td>
            <td class="num tabular">${fxCell}</td>
            <td class="num tabular ${m.cagrPct === null ? '' : toneClass(m.cagrPct)}">${escapeHtml(cagrText)}</td>
            <td class="num tabular">${m.volatilityPct.toFixed(1)}%</td>
            <td class="num tabular neg">${m.maxDrawdownPct.toFixed(1)}%</td>
            <td class="num tabular"><strong>${escapeHtml(growthText)}</strong></td>
          </tr>
        `;
      })
      .join('');

    dom.comparisonTableBody.querySelectorAll('tr[data-focus-stock]').forEach((tr) => {
      tr.addEventListener('click', () => {
        const nextSym = tr.getAttribute('data-focus-stock');
        onSelectPrimaryStock?.(nextSym);
      });
    });
  }

  function renderDropdownOptions(dropdownEl, query, { excludeSet, onPick, allowBenchmarks }) {
    const cat = refreshCatalog();
    const q = query.trim().toLowerCase();
    const all = Array.from(cat.values()).filter((a) => {
      if (excludeSet && excludeSet.has(a.id)) return false;
      if (!allowBenchmarks && (a.category === 'index' || a.category === 'etf')) return false;
      if (!q) return true;
      return (
        a.symbol.toLowerCase().includes(q) ||
        a.displaySymbol.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.sector.toLowerCase().includes(q) ||
        a.nativeCurrency.toLowerCase().includes(q) ||
        (a.underlyingId || '').toLowerCase().includes(q) ||
        (a.adrId || '').toLowerCase().includes(q) ||
        (a.trackedIndexId || '').toLowerCase().includes(q) ||
        (a.exchange === 'ASX' && `${a.id}.asx`.toLowerCase().includes(q)) ||
        (a.category === 'adr' && 'adr'.includes(q))
      );
    });

    if (!all.length) {
      dropdownEl.innerHTML = `<div class="picker-option"><span class="picker-opt-name">No matching stocks or indexes</span></div>`;
      dropdownEl.hidden = false;
      return;
    }

    const primaryAsset = cat.get(viewState.symbol);
    const groups = [
      {
        title: 'ETFs (USD / AUD / INR)',
        items: all.filter((a) => a.category === 'etf'),
      },
      {
        title: 'Indexes',
        items: all.filter((a) => a.category === 'index'),
      },
      {
        title: 'India ADRs (NYSE · USD)',
        items: all.filter((a) => a.category === 'adr'),
      },
      {
        title: 'Global Stocks (USD / AUD)',
        items: all.filter((a) => a.category === 'global_stock'),
      },
      {
        title: primaryAsset ? `Same Sector (${primaryAsset.sector})` : 'Same Sector',
        items: all.filter(
          (a) => a.category === 'constituent' && primaryAsset && a.sector === primaryAsset.sector
        ),
      },
      {
        title: 'NIFTY 50 & INCO Stocks (INR)',
        items: all.filter(
          (a) => a.category === 'constituent' && (!primaryAsset || a.sector !== primaryAsset.sector)
        ),
      },
    ];

    let html = '';
    for (const g of groups) {
      if (!g.items.length) continue;
      const sliced = q ? g.items.slice(0, 12) : g.items.slice(0, 8);
      html += `<div class="picker-group-label">${escapeHtml(g.title)}</div>`;
      html += sliced
        .map(
          (a) => `
          <div class="picker-option" data-asset-id="${escapeHtml(a.id)}" role="option">
            <div class="picker-opt-main">
              <div class="picker-opt-sym">${escapeHtml(a.displaySymbol)} <span class="cur-mini-badge">${escapeHtml(a.nativeCurrency)}</span></div>
              <div class="picker-opt-name">${escapeHtml(a.name)}</div>
            </div>
            <span class="picker-opt-w tabular">${escapeHtml(
              formatAssetPrice(a.latestPrice, a.nativeCurrency, {
                isIndex: a.isIndex,
                isRawMode: true,
                decimals: a.latestPrice >= 1000 ? 0 : 2,
              })
            )}</span>
          </div>
        `
        )
        .join('');
    }

    dropdownEl.innerHTML = html;
    dropdownEl.querySelectorAll('.picker-option[data-asset-id]').forEach((opt) => {
      opt.addEventListener('mousedown', (ev) => {
        ev.preventDefault();
        onPick(opt.getAttribute('data-asset-id'));
        dropdownEl.hidden = true;
      });
    });
    dropdownEl.hidden = false;
  }

  function render() {
    if (!viewState.symbol) return;
    const { primary, range, fxSlice, seriesList, adrPairInfo, cat, needsFetch, orderedIds } =
      computeComparisonData();

    updateDataSourceBadge();
    renderHero(seriesList[0], adrPairInfo);
    renderCurrencyControls(fxSlice);
    renderTimeframeAndScale();
    renderComparisonBar(seriesList, cat);

    const others = seriesList.slice(1).map((s) => s.displaySymbol);
    const modeDesc =
      viewState.currencyMode === 'RAW'
        ? 'Raw Native Numbers'
        : `All Converted to ${CURRENCY_META[viewState.currencyMode]?.fullLabel}`;

    dom.chartTitle.textContent = others.length
      ? `${primary.displaySymbol} vs ${others.join(', ')}`
      : `${primary.displaySymbol} Performance`;
    dom.chartSubtitle.textContent = `${modeDesc} · ${formatDateShort(range.dates[0])} – ${formatDateShort(range.dates[range.dates.length - 1])}`;

    renderPerformanceChart(dom.chartContainer, {
      dates: range.dates,
      fxSlice,
      seriesList,
      currencyMode: viewState.currencyMode,
      scaleMode: viewState.scaleMode,
      onHoverTooltip,
    });

    renderKpis(seriesList, fxSlice);
    renderFxStrip(range, fxSlice, adrPairInfo);
    renderComparisonTable(seriesList);

    if (needsFetch) {
      fetchLiveHistory(orderedIds, viewState.timeframe);
    }
  }

  function bindEvents() {
    if (bound) return;
    bound = true;

    dom.backBtn.addEventListener('click', () => onBack?.());

    dom.simulateBtn.addEventListener('click', () => {
      const targetFund = dom.simulateBtn.dataset.fundId || getActiveFund().id;
      onSimulateInFund?.(targetFund, viewState.symbol);
    });

    // Currency switcher (Raw / USD / AUD / INR)
    dom.currencySwitcher.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-currency]');
      if (!btn) return;
      const next = btn.getAttribute('data-currency');
      if (next && next !== viewState.currencyMode) {
        viewState.currencyMode = next;
        render();
      }
    });

    // Timeframe switcher
    dom.timeframeSwitcher.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-tf]');
      if (!btn) return;
      const next = btn.getAttribute('data-tf');
      if (next && next !== viewState.timeframe) {
        viewState.timeframe = next;
        render();
      }
    });

    // Scale switcher (% Return / 10k Growth / Price)
    dom.scaleSwitcher.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-scale]');
      if (!btn) return;
      const next = btn.getAttribute('data-scale');
      if (next && next !== viewState.scaleMode) {
        viewState.scaleMode = next;
        render();
      }
    });

    // Return basis switcher (Total Return adjclose / Total + FITO / Price Only close)
    dom.basisSwitcher?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-basis]');
      if (!btn) return;
      const next = btn.getAttribute('data-basis');
      if (next && next !== viewState.returnBasis) {
        viewState.returnBasis = next;
        render();
      }
    });

    // FITO assumed foreign tax rate selector (10% / 15% / 20% / 25%)
    dom.currencyNote?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-fito-rate]');
      if (!btn) return;
      const nextRate = Number(btn.getAttribute('data-fito-rate'));
      if (Number.isFinite(nextRate) && nextRate !== viewState.fitoRatePct) {
        viewState.fitoRatePct = nextRate;
        render();
      }
    });

    // Remove comparison chip
    dom.activeChips.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-remove-id]');
      if (!btn) return;
      const id = btn.getAttribute('data-remove-id');
      viewState.compareIds = viewState.compareIds.filter((c) => c !== id);
      render();
    });

    // Quick ETF & index toggle pills
    const handleToggleBench = (ev) => {
      const btn = ev.target.closest('[data-toggle-bench]');
      if (!btn) return;
      const id = btn.getAttribute('data-toggle-bench');
      if (!id || id === viewState.symbol) return;
      if (viewState.compareIds.includes(id)) {
        viewState.compareIds = viewState.compareIds.filter((c) => c !== id);
      } else if (viewState.compareIds.length + 1 < MAX_SERIES) {
        viewState.compareIds = [...viewState.compareIds, id];
      }
      render();
    };
    dom.quickEtfs.addEventListener('click', handleToggleBench);
    dom.quickBenchmarks.addEventListener('click', handleToggleBench);
    dom.quickAdrs?.addEventListener('click', handleToggleBench);

    // Add comparison picker
    const addCompare = (id) => {
      if (!id || id === viewState.symbol) return;
      if (!viewState.compareIds.includes(id) && viewState.compareIds.length + 1 < MAX_SERIES) {
        viewState.compareIds = [...viewState.compareIds, id];
      }
      dom.addCompareInput.value = '';
      render();
    };

    const showAddDropdown = () => {
      const exclude = new Set([viewState.symbol, ...viewState.compareIds]);
      renderDropdownOptions(dom.addCompareDropdown, dom.addCompareInput.value, {
        excludeSet: exclude,
        onPick: addCompare,
        allowBenchmarks: true,
      });
    };

    dom.addCompareInput.addEventListener('focus', showAddDropdown);
    dom.addCompareInput.addEventListener('input', showAddDropdown);
    dom.addCompareInput.addEventListener('blur', () => {
      setTimeout(() => {
        dom.addCompareDropdown.hidden = true;
      }, 130);
    });

    // Quick jump to another primary stock, ETF, or index
    const showJumpDropdown = () => {
      renderDropdownOptions(dom.jumpDropdown, dom.jumpInput.value, {
        excludeSet: new Set([viewState.symbol]),
        onPick: (id) => {
          dom.jumpInput.value = '';
          onSelectPrimaryStock?.(id);
        },
        allowBenchmarks: true,
      });
    };

    dom.jumpInput.addEventListener('focus', showJumpDropdown);
    dom.jumpInput.addEventListener('input', showJumpDropdown);
    dom.jumpInput.addEventListener('blur', () => {
      setTimeout(() => {
        dom.jumpDropdown.hidden = true;
      }, 130);
    });
  }

  function getExportContext() {
    const cat = catalog || refreshCatalog();
    const pAsset = cat?.get(viewState.symbol);
    const primary = pAsset
      ? {
          id: pAsset.id,
          displaySymbol: pAsset.displaySymbol,
          name: pAsset.name,
          nativeCurrency: pAsset.nativeCurrency,
        }
      : {
          id: viewState.symbol || '',
          displaySymbol: viewState.symbol || '',
          name: '',
          nativeCurrency: '',
        };
    const compared = viewState.compareIds
      .map((id) => cat?.get(id))
      .filter(Boolean)
      .map((a) => ({
        id: a.id,
        displaySymbol: a.displaySymbol,
        name: a.name,
        nativeCurrency: a.nativeCurrency,
      }));
    return {
      primary,
      compared,
      currencyMode: viewState.currencyMode,
      timeframe: viewState.timeframe,
      scaleMode: viewState.scaleMode,
      returnBasis: viewState.returnBasis,
      fitoRatePct: viewState.fitoRatePct,
      dataSource: dataStatus.message || '',
    };
  }

  bindEvents();

  return {
    open,
    render,
    getState: () => ({ ...viewState }),
    getExportContext,
  };
}
