/**
 * Pure performance & currency-conversion engine for cross-market stock and index comparisons.
 *
 * Supported currency display modes:
 * - 'RAW': Keep every asset in its native currency (no FX conversion).
 * - 'USD': Convert all asset prices date-by-date into US Dollars ($).
 * - 'AUD': Convert all asset prices date-by-date into Australian Dollars (A$).
 * - 'INR': Convert all asset prices date-by-date into Indian Rupees (₹).
 */

import { formatNumber, formatSigned } from './impact.js';

export const CURRENCIES = [
  { id: 'RAW', label: 'Raw', fullLabel: 'Raw (Native)', symbol: '', locale: 'en-US' },
  { id: 'USD', label: 'USD', fullLabel: 'USD ($)', symbol: '$', locale: 'en-US' },
  { id: 'AUD', label: 'AUD', fullLabel: 'AUD (A$)', symbol: 'A$', locale: 'en-AU' },
  { id: 'INR', label: 'INR', fullLabel: 'INR (₹)', symbol: '₹', locale: 'en-IN' },
];

export const CURRENCY_META = Object.fromEntries(CURRENCIES.map((c) => [c.id, c]));

export const TIMEFRAMES = [
  { id: '1M', label: '1M', days: 31 },
  { id: '3M', label: '3M', days: 92 },
  { id: '6M', label: '6M', days: 183 },
  { id: 'YTD', label: 'YTD', ytd: true },
  { id: '1Y', label: '1Y', days: 365 },
  { id: '3Y', label: '3Y', days: 365 * 3 },
  { id: '5Y', label: '5Y', days: 365 * 5 + 2 },
  { id: '7Y', label: '7Y', days: 365 * 7 + 2 },
  { id: '10Y', label: '10Y', days: 365 * 10 + 3 },
  { id: 'MAX', label: 'MAX', max: true },
];

/**
 * Computes the exchange rate multiplier to convert 1 unit of `fromCurrency`
 * into `toCurrency` using an FX snapshot `{ usdInr, usdAud }`.
 */
export function getFxRate(fromCurrency, toCurrency, fxPoint) {
  if (!toCurrency || toCurrency === 'RAW' || fromCurrency === toCurrency) {
    return 1;
  }
  const usdInr = Number(fxPoint?.usdInr);
  const usdAud = Number(fxPoint?.usdAud);
  if (!Number.isFinite(usdInr) || usdInr <= 0 || !Number.isFinite(usdAud) || usdAud <= 0) {
    return 1;
  }

  let inUsd;
  if (fromCurrency === 'USD') inUsd = 1;
  else if (fromCurrency === 'INR') inUsd = 1 / usdInr;
  else if (fromCurrency === 'AUD') inUsd = 1 / usdAud;
  else return 1;

  if (toCurrency === 'USD') return inUsd;
  if (toCurrency === 'INR') return inUsd * usdInr;
  if (toCurrency === 'AUD') return inUsd * usdAud;
  return 1;
}

/**
 * Converts a price series date-by-date from `nativeCurrency` into `targetCurrency`.
 * When `targetCurrency === 'RAW'`, prices remain unchanged in `nativeCurrency`.
 */
export function convertPriceSeries({ prices, nativeCurrency, targetCurrency, fxSeries }) {
  const safePrices = Array.isArray(prices) ? prices.map((p) => Number(p) || 0) : [];
  const isRaw = !targetCurrency || targetCurrency === 'RAW';
  const displayCurrency = isRaw ? nativeCurrency : targetCurrency;
  const isConverted = !isRaw && nativeCurrency !== targetCurrency;

  if (!isConverted) {
    return {
      nativeCurrency,
      displayCurrency,
      isConverted: false,
      prices: [...safePrices],
    };
  }

  const converted = safePrices.map((price, idx) => {
    const fx = fxSeries?.[idx] || fxSeries?.[fxSeries.length - 1];
    return price * getFxRate(nativeCurrency, targetCurrency, fx);
  });

  return {
    nativeCurrency,
    displayCurrency,
    isConverted: true,
    prices: converted,
  };
}

/**
 * Finds the start and end index for a timeframe on an ISO-date array (`YYYY-MM-DD`).
 */
export function sliceDateRange(dates, timeframeId) {
  if (!Array.isArray(dates) || dates.length === 0) {
    return { startIdx: 0, endIdx: 0, dates: [] };
  }
  const endIdx = dates.length - 1;
  const tf = TIMEFRAMES.find((t) => t.id === timeframeId) || TIMEFRAMES[4]; // default 1Y
  if (tf.max) {
    return {
      startIdx: 0,
      endIdx,
      dates: dates.slice(0, endIdx + 1),
    };
  }
  const endDate = new Date(`${dates[endIdx]}T00:00:00Z`);

  let cutoffMs;
  if (tf.ytd) {
    cutoffMs = Date.UTC(endDate.getUTCFullYear(), 0, 1);
  } else {
    cutoffMs = endDate.getTime() - tf.days * 86400 * 1000;
  }

  let startIdx = 0;
  for (let i = 0; i <= endIdx; i += 1) {
    const t = new Date(`${dates[i]}T00:00:00Z`).getTime();
    if (t >= cutoffMs) {
      startIdx = i;
      break;
    }
  }

  // Ensure at least 2 points for return calculation
  if (startIdx >= endIdx && endIdx > 0) {
    startIdx = endIdx - 1;
  }

  return {
    startIdx,
    endIdx,
    dates: dates.slice(startIdx, endIdx + 1),
  };
}

/**
 * Calculates full performance statistics for a single series over a sliced timeframe.
 */
export function calcSeriesMetrics({
  dates,
  nativePrices,
  displayPrices,
  nativeCurrency,
  displayCurrency,
  isConverted,
}) {
  const n = displayPrices.length;
  if (n < 2 || displayPrices[0] <= 0 || nativePrices[0] <= 0) {
    return {
      startPrice: displayPrices[0] || 0,
      endPrice: displayPrices[n - 1] || 0,
      nativeStartPrice: nativePrices[0] || 0,
      nativeEndPrice: nativePrices[n - 1] || 0,
      absChange: 0,
      totalReturnPct: 0,
      nativeReturnPct: 0,
      fxReturnPct: 0,
      fxImpactPct: 0,
      cagrPct: null,
      maxDrawdownPct: 0,
      volatilityPct: 0,
      highPrice: displayPrices[0] || 0,
      lowPrice: displayPrices[0] || 0,
      growthOf10k: 10000,
      returnSeries: displayPrices.map(() => 0),
      growthSeries: displayPrices.map(() => 10000),
      nativeCurrency,
      displayCurrency,
      isConverted,
    };
  }

  const startPrice = displayPrices[0];
  const endPrice = displayPrices[n - 1];
  const nativeStartPrice = nativePrices[0];
  const nativeEndPrice = nativePrices[n - 1];

  const absChange = endPrice - startPrice;
  const totalReturnPct = (endPrice / startPrice - 1) * 100;
  const nativeReturnPct = (nativeEndPrice / nativeStartPrice - 1) * 100;

  // Exact FX return factor: (1 + r_total) = (1 + r_native) * (1 + r_fx)
  const fxFactor = (endPrice / startPrice) / (nativeEndPrice / nativeStartPrice);
  const fxReturnPct = isConverted ? (fxFactor - 1) * 100 : 0;
  const fxImpactPct = isConverted ? totalReturnPct - nativeReturnPct : 0;

  // Time span in years for CAGR and volatility annualization
  const startMs = new Date(`${dates[0]}T00:00:00Z`).getTime();
  const endMs = new Date(`${dates[n - 1]}T00:00:00Z`).getTime();
  const years = Math.max((endMs - startMs) / (365.25 * 86400 * 1000), 1 / 52);

  const cagrPct =
    years >= 0.9 ? (Math.pow(endPrice / startPrice, 1 / years) - 1) * 100 : null;

  // Peak-to-trough max drawdown and period high/low
  let peak = displayPrices[0];
  let maxDrawdown = 0;
  let highPrice = displayPrices[0];
  let lowPrice = displayPrices[0];
  const periodReturns = [];

  for (let i = 0; i < n; i += 1) {
    const p = displayPrices[i];
    if (p > peak) peak = p;
    if (p > highPrice) highPrice = p;
    if (p < lowPrice) lowPrice = p;
    const dd = peak > 0 ? (p / peak - 1) * 100 : 0;
    if (dd < maxDrawdown) maxDrawdown = dd;
    if (i > 0 && displayPrices[i - 1] > 0) {
      periodReturns.push(p / displayPrices[i - 1] - 1);
    }
  }

  let volatilityPct = 0;
  if (periodReturns.length >= 2) {
    const mean = periodReturns.reduce((s, r) => s + r, 0) / periodReturns.length;
    const variance =
      periodReturns.reduce((s, r) => s + (r - mean) * (r - mean), 0) /
      (periodReturns.length - 1);
    const periodsPerYear = periodReturns.length / years;
    volatilityPct = Math.sqrt(variance * periodsPerYear) * 100;
  }

  const returnSeries = displayPrices.map((p) => (p / startPrice - 1) * 100);
  const growthSeries = displayPrices.map((p) => 10000 * (p / startPrice));

  return {
    startPrice,
    endPrice,
    nativeStartPrice,
    nativeEndPrice,
    absChange,
    totalReturnPct,
    nativeReturnPct,
    fxReturnPct,
    fxImpactPct,
    cagrPct,
    maxDrawdownPct: maxDrawdown,
    volatilityPct,
    highPrice,
    lowPrice,
    growthOf10k: 10000 * (endPrice / startPrice),
    returnSeries,
    growthSeries,
    nativeCurrency,
    displayCurrency,
    isConverted,
  };
}

/**
 * Formats a price or index level in the given currency.
 * For indexes in RAW mode (`isIndex && currencyMode === 'RAW'`), omits the currency prefix
 * so raw index points render naturally (e.g. `6,845.50` for S&P 500, `25,660.25` for NIFTY 50).
 * When converted to USD/AUD/INR, prefixes the target currency symbol (`$`, `A$`, `₹`).
 */
export function formatAssetPrice(value, currency, { isIndex = false, isRawMode = false, decimals } = {}) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  const meta = CURRENCY_META[currency] || CURRENCY_META.USD;
  const d = decimals !== undefined ? decimals : Math.abs(num) >= 10000 ? 0 : 2;
  const formatted = formatNumber(num, d, meta.locale);
  if (isIndex && isRawMode) {
    return formatted;
  }
  return `${meta.symbol}${formatted}`;
}

export function formatMoneyCompact(value, currency) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  const meta = CURRENCY_META[currency] || CURRENCY_META.USD;
  const abs = Math.abs(num);
  const sign = num < 0 ? '−' : '';
  if (abs >= 1e6) return `${sign}${meta.symbol}${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e4) return `${sign}${meta.symbol}${(abs / 1e3).toFixed(1)}k`;
  return `${sign}${meta.symbol}${formatNumber(abs, abs >= 100 ? 0 : 2, meta.locale)}`;
}

export function formatPctReturn(value, decimals = 2) {
  return formatSigned(value, decimals, '%', 'en-US');
}

export function formatDateShort(isoDate, includeYear = true) {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(includeYear ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  });
}

export function formatDateAxis(isoDate, spanDays) {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  if (spanDays <= 190) {
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  }
  return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
}

/**
 * Snaps a weekly bar's ISO calendar date (`YYYY-MM-DD`) to its trading week's Monday.
 * - Sunday (0) -> next day (+1 day, Monday)
 * - Monday (1) -> unchanged
 * - Tue..Sat (2..6) -> subtract (day - 1) days
 */
export function snapToTradingWeekMonday(isoDate) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  const day = d.getUTCDay();
  const delta = day === 0 ? 1 : -(day - 1);
  if (delta !== 0) {
    d.setUTCDate(d.getUTCDate() + delta);
  }
  return d.toISOString().slice(0, 10);
}

/**
 * Snaps a monthly bar's ISO calendar date (`YYYY-MM-DD`) to the 1st of its month.
 * Dates on day 28 or later are treated as DST-shifted end-of-previous-month Yahoo
 * timestamps (e.g. `2026-10-31` -> `2026-11-01`).
 */
export function snapToMonthStart(isoDate) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth();
  const targetMonth = d.getUTCDate() >= 28 ? month + 1 : month;
  return new Date(Date.UTC(year, targetMonth, 1)).toISOString().slice(0, 10);
}

/**
 * Aligns multiple asynchronous international price series and FX series onto a
 * unified sorted date timeline using carry-forward of the latest known close.
 *
 * Clips to `commonStartDate` = latest first-available date across all non-empty
 * asset series and both FX series so every series starts from a real observation.
 */
export function alignMarketSeries({ rawSeriesById, fxInrSeries, fxAudSeries }) {
  const cleanList = (arr) =>
    (Array.isArray(arr) ? arr : [])
      .filter((pt) => pt && typeof pt.date === 'string' && Number.isFinite(Number(pt.price)) && Number(pt.price) > 0)
      .map((pt) => ({ date: pt.date, price: Number(pt.price) }))
      .sort((a, b) => a.date.localeCompare(b.date));

  const fxInr = cleanList(fxInrSeries);
  const fxAud = cleanList(fxAudSeries);

  const cleanedAssets = {};
  const assetIds = [];
  for (const [id, arr] of Object.entries(rawSeriesById || {})) {
    const cleaned = cleanList(arr);
    if (cleaned.length > 0) {
      cleanedAssets[id] = cleaned;
      assetIds.push(id);
    }
  }

  if (!assetIds.length || !fxInr.length || !fxAud.length) {
    return { dates: [], fxSeries: [], pricesById: {} };
  }

  // Latest first date across all assets + both FX series
  let commonStartDate = fxInr[0].date > fxAud[0].date ? fxInr[0].date : fxAud[0].date;
  for (const id of assetIds) {
    const first = cleanedAssets[id][0].date;
    if (first > commonStartDate) commonStartDate = first;
  }

  // Sorted unique union of dates >= commonStartDate across all asset series
  const dateSet = new Set();
  for (const id of assetIds) {
    for (const pt of cleanedAssets[id]) {
      if (pt.date >= commonStartDate) {
        dateSet.add(pt.date);
      }
    }
  }
  const dates = Array.from(dateSet).sort((a, b) => a.localeCompare(b));
  if (!dates.length) {
    return { dates: [], fxSeries: [], pricesById: {} };
  }

  const carryForward = (obs) => {
    const out = new Array(dates.length);
    let idx = 0;
    let lastPrice = obs[0].price;
    for (let i = 0; i < dates.length; i += 1) {
      const targetDate = dates[i];
      while (idx < obs.length && obs[idx].date <= targetDate) {
        lastPrice = obs[idx].price;
        idx += 1;
      }
      out[i] = lastPrice;
    }
    return out;
  };

  const inrAligned = carryForward(fxInr);
  const audAligned = carryForward(fxAud);
  const fxSeries = dates.map((date, i) => ({
    date,
    usdInr: Number(inrAligned[i].toFixed(4)),
    usdAud: Number(audAligned[i].toFixed(4)),
  }));

  const pricesById = {};
  for (const id of assetIds) {
    pricesById[id] = carryForward(cleanedAssets[id]);
  }

  return { dates, fxSeries, pricesById };
}

/**
 * Deduplicates obvious Yahoo Finance duplicate dividend entries occurring
 * within 2 calendar days with nearly identical amounts (< 8% difference).
 */
export function dedupeDividends(dividends) {
  const cleaned = (Array.isArray(dividends) ? dividends : [])
    .filter(
      (d) =>
        d &&
        typeof d.date === 'string' &&
        d.date.length >= 10 &&
        Number.isFinite(Number(d.amount)) &&
        Number(d.amount) > 0
    )
    .map((d) => ({ date: d.date.slice(0, 10), amount: Number(d.amount) }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const out = [];
  for (const d of cleaned) {
    const prev = out[out.length - 1];
    if (prev) {
      const gapDays =
        Math.abs(
          new Date(`${d.date}T00:00:00Z`).getTime() - new Date(`${prev.date}T00:00:00Z`).getTime()
        ) /
        (86400 * 1000);
      const relDiff = Math.abs(d.amount - prev.amount) / Math.max(prev.amount, 1e-6);
      if (gapDays <= 2 && relDiff < 0.08) {
        continue;
      }
    }
    out.push(d);
  }
  return out;
}

/**
 * Overlays claimable Foreign Income Tax Offset (FITO) gross-up credits onto
 * a total-return (`adjclose`) price series for realized cash distributions.
 *
 * For each cash payout D after the start date at assumed effective foreign
 * withholding rate r, the grossed-up FITO credit is D * r / (1 - r).
 * The series is scaled backward so the latest price stays pinned to real NAV/price.
 */
export function applyFitoOverlay({ points, dividends, fitoTaxRate = 0.15 }) {
  const safePoints = Array.isArray(points) ? points : [];
  const rate = Math.min(0.45, Math.max(0, Number(fitoTaxRate) || 0));
  if (!safePoints.length || rate <= 0) {
    return {
      prices: safePoints.map((p) => p.adj),
      meta: {
        divCount: 0,
        totalCashDiv: 0,
        totalFitoPerUnit: 0,
        fitoTaxRatePct: 0,
        fitoBoostPct: 0,
      },
    };
  }

  const startDate = safePoints[0].date;
  const activeDivs = dedupeDividends(dividends).filter((d) => d.date > startDate);

  let mult = 1;
  let divIdx = 0;
  let divCount = 0;
  let totalCashDiv = 0;
  let totalFitoPerUnit = 0;
  const rawFito = new Array(safePoints.length);

  for (let i = 0; i < safePoints.length; i += 1) {
    const pt = safePoints[i];
    while (divIdx < activeDivs.length && activeDivs[divIdx].date <= pt.date) {
      const dAmt = activeDivs[divIdx].amount;
      const fitoAmt = dAmt * (rate / (1 - rate));
      mult *= 1 + fitoAmt / (pt.close + dAmt);
      divCount += 1;
      totalCashDiv += dAmt;
      totalFitoPerUnit += fitoAmt;
      divIdx += 1;
    }
    rawFito[i] = pt.adj * mult;
  }

  const endMult = mult || 1;
  const prices = rawFito.map((v) => v / endMult);
  const firstAdj = safePoints[0].adj;
  const lastAdj = safePoints[safePoints.length - 1].adj;
  const baseReturnPct = firstAdj > 0 ? (lastAdj / firstAdj - 1) * 100 : 0;
  const fitoReturnPct = prices[0] > 0 ? (prices[prices.length - 1] / prices[0] - 1) * 100 : 0;

  return {
    prices,
    meta: {
      divCount,
      totalCashDiv: Number(totalCashDiv.toFixed(4)),
      totalFitoPerUnit: Number(totalFitoPerUnit.toFixed(4)),
      fitoTaxRatePct: Number((rate * 100).toFixed(1)),
      fitoBoostPct: Number((fitoReturnPct - baseReturnPct).toFixed(4)),
    },
  };
}

/**
 * Computes ADR premium / discount (%) relative to implied NSE parity in USD:
 *   impliedParityUsd = (shareRatio * nsePriceInr) / usdInr
 *   premiumPct = (adrPriceUsd / impliedParityUsd - 1) * 100
 */
export function calcAdrPremiumMetrics({ adrPricesUsd, nsePricesInr, fxSeries, shareRatio }) {
  const ratio = Number(shareRatio);
  if (
    !Array.isArray(adrPricesUsd) ||
    !Array.isArray(nsePricesInr) ||
    !Array.isArray(fxSeries) ||
    !(ratio > 0) ||
    adrPricesUsd.length === 0 ||
    adrPricesUsd.length !== nsePricesInr.length ||
    adrPricesUsd.length !== fxSeries.length
  ) {
    return null;
  }

  const premiumSeries = [];
  let minPremiumPct = Infinity;
  let maxPremiumPct = -Infinity;
  let sumPremiumPct = 0;
  let startParityUsd = 0;
  let endParityUsd = 0;
  let startAdrUsd = 0;
  let endAdrUsd = 0;
  let startPremiumPct = 0;
  let endPremiumPct = 0;
  let validCount = 0;

  for (let i = 0; i < adrPricesUsd.length; i += 1) {
    const adr = Number(adrPricesUsd[i]);
    const nse = Number(nsePricesInr[i]);
    const usdInr = Number(fxSeries[i]?.usdInr);
    if (!(adr > 0) || !(nse > 0) || !(usdInr > 0)) {
      premiumSeries.push(null);
      continue;
    }
    const parityUsd = (ratio * nse) / usdInr;
    const prem = (adr / parityUsd - 1) * 100;
    premiumSeries.push(prem);
    if (prem < minPremiumPct) minPremiumPct = prem;
    if (prem > maxPremiumPct) maxPremiumPct = prem;
    sumPremiumPct += prem;
    if (validCount === 0) {
      startParityUsd = parityUsd;
      startAdrUsd = adr;
      startPremiumPct = prem;
    }
    endParityUsd = parityUsd;
    endAdrUsd = adr;
    endPremiumPct = prem;
    validCount += 1;
  }

  if (validCount === 0) return null;

  const avgPremiumPct = sumPremiumPct / validCount;
  const premiumChangePts = endPremiumPct - startPremiumPct;
  const compressionImpactPct =
    ((1 + endPremiumPct / 100) / (1 + startPremiumPct / 100) - 1) * 100;

  return {
    shareRatio: ratio,
    startParityUsd,
    endParityUsd,
    startAdrUsd,
    endAdrUsd,
    startPremiumPct,
    endPremiumPct,
    premiumChangePts,
    compressionImpactPct,
    minPremiumPct,
    maxPremiumPct,
    avgPremiumPct,
    premiumSeries,
  };
}

/**
 * Prepends historical backfill observations strictly before the first live point,
 * honoring an optional inclusive `minDate` bound. Live points always win on or after
 * their earliest date.
 */
export function spliceBackfillSeries(livePoints, backfillPoints, { minDate = null } = {}) {
  const clean = (arr) =>
    (Array.isArray(arr) ? arr : [])
      .filter(
        (pt) =>
          pt &&
          typeof pt.date === 'string' &&
          Number.isFinite(Number(pt.price)) &&
          Number(pt.price) > 0
      )
      .map((pt) => ({ date: pt.date, price: Number(pt.price) }))
      .sort((a, b) => a.date.localeCompare(b.date));

  const live = clean(livePoints);
  const cutoffBefore = live.length > 0 ? live[0].date : null;
  const backfill = clean(backfillPoints).filter(
    (pt) =>
      (!cutoffBefore || pt.date < cutoffBefore) &&
      (!minDate || pt.date >= minDate)
  );

  return [...backfill, ...live];
}
