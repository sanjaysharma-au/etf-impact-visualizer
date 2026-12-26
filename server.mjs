import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ADR_PAIR_IDS,
  FITO_ELIGIBLE_IDS,
  FX_YAHOO_SYMBOLS,
  MSCI_INDEX_MAP,
  getYahooSymbol,
} from './src/data/marketHistory.js';
import { normalizeYahooHoldingSymbol } from './src/data/etfHoldings.js';
import {
  MIDCAP150_PRE2019_MONTHLY,
  MIDCAP150_PRE2019_WEEKLY,
} from './src/data/midcap150History.js';
import {
  alignMarketSeries,
  applyFitoOverlay,
  snapToMonthStart,
  snapToTradingWeekMonday,
  spliceBackfillSeries,
} from './src/engine/performance.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 4173);

const RANGE_MAP = {
  '1M': { yRange: '1mo', yInterval: '1d', isWeekly: false, isMonthly: false },
  '3M': { yRange: '3mo', yInterval: '1d', isWeekly: false, isMonthly: false },
  '6M': { yRange: '6mo', yInterval: '1d', isWeekly: false, isMonthly: false },
  YTD: { yRange: 'ytd', yInterval: '1d', isWeekly: false, isMonthly: false },
  '1Y': { yRange: '1y', yInterval: '1d', isWeekly: false, isMonthly: false },
  '3Y': { yRange: '3y', yInterval: '1wk', isWeekly: true, isMonthly: false },
  '5Y': { yRange: '5y', yInterval: '1wk', isWeekly: true, isMonthly: false },
  '7Y': { yRange: '7y', yInterval: '1wk', isWeekly: true, isMonthly: false },
  '10Y': { yRange: '10y', yInterval: '1wk', isWeekly: true, isMonthly: false },
  MAX: { yRange: 'max', yInterval: '1mo', isWeekly: false, isMonthly: true },
};

const CACHE_TTL_MS = 15 * 60 * 1000;
const yahooCache = new Map(); // key -> { ts, data }

const MSCI_RANGE_DAYS = {
  '1M': 45,
  '3M': 105,
  '6M': 195,
  '1Y': 380,
  '3Y': 1120,
  '5Y': 1850,
  '7Y': 2580,
  '10Y': 3680,
};

function toCompactDate(dateObj) {
  return dateObj.toISOString().slice(0, 10).replace(/-/g, '');
}

async function fetchMsciSeries(msciCfg, rangeKey, { isWeekly, isMonthly }) {
  const key = `MSCI|${msciCfg.code}|${msciCfg.currency}|${msciCfg.variant}|${rangeKey}`;
  const cached = yahooCache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  const now = new Date();
  const endDate = toCompactDate(now);
  let startDate = '20050101';
  if (rangeKey === 'YTD') {
    startDate = `${now.getUTCFullYear() - 1}1228`;
  } else if (MSCI_RANGE_DAYS[rangeKey]) {
    const startMs = now.getTime() - MSCI_RANGE_DAYS[rangeKey] * 86400 * 1000;
    startDate = toCompactDate(new Date(startMs));
  }

  const freq = isMonthly ? 'END_OF_MONTH' : 'DAILY';
  const url = `https://app2.msci.com/products/service/index/indexmaster/getLevelDataForGraph?currency_symbol=${encodeURIComponent(msciCfg.currency)}&index_variant=${encodeURIComponent(msciCfg.variant)}&start_date=${startDate}&end_date=${endDate}&data_frequency=${freq}&index_codes=${encodeURIComponent(msciCfg.code)}`;
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(8000),
  });
  if (!resp.ok) {
    throw new Error(`MSCI HTTP ${resp.status} for ${msciCfg.code}`);
  }
  const json = await resp.json();
  const levels = json?.indexes?.INDEX_LEVELS;
  if (!Array.isArray(levels) || !levels.length) {
    throw new Error(`No MSCI index levels for ${msciCfg.code}`);
  }

  const byDate = new Map();
  for (const row of levels) {
    const price = Number(row?.level_eod);
    const rawDate = String(row?.calc_date || '');
    if (!Number.isFinite(price) || price <= 0 || rawDate.length !== 8) continue;
    let date = `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}`;
    if (isWeekly) {
      date = snapToTradingWeekMonday(date);
    } else if (isMonthly) {
      // MSCI END_OF_MONTH dates (e.g. 2026-11-30) belong to that same month (2026-11-01)
      date = `${date.slice(0, 7)}-01`;
    }
    byDate.set(date, price);
  }

  const data = Array.from(byDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, price]) => ({ date, price }));

  if (!data.length) {
    throw new Error(`No valid MSCI prices for ${msciCfg.code}`);
  }

  yahooCache.set(key, { ts: Date.now(), data });
  return data;
}

const fitoCache = new Map(); // key -> { ts, data, fitoMeta }

async function fetchYahooSeries(
  yahooSymbol,
  { yRange, yInterval, isWeekly, isMonthly },
  { useAdjClose = false, fitoTaxRate = 0 } = {}
) {
  const isFito = fitoTaxRate > 0;
  const key = `${yahooSymbol}|${yRange}|${yInterval}|${
    isFito ? `fito${Math.round(fitoTaxRate * 100)}` : useAdjClose ? 'adj' : 'raw'
  }`;
  if (isFito) {
    const cached = fitoCache.get(key);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return { data: cached.data, rawData: cached.rawData, fitoMeta: cached.fitoMeta };
    }
  } else {
    const cached = yahooCache.get(key);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return { data: cached.data, rawData: cached.rawData || cached.data, fitoMeta: null };
    }
  }

  const eventsParam = isFito ? '&events=div' : '';
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?range=${yRange}&interval=${yInterval}${eventsParam}`;
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(8000),
  });
  if (!resp.ok) {
    throw new Error(`Yahoo HTTP ${resp.status} for ${yahooSymbol}`);
  }
  const json = await resp.json();
  const result = json?.chart?.result?.[0];
  if (!result) {
    throw new Error(`No chart result for ${yahooSymbol}`);
  }

  const gmtoffset = Number(result.meta?.gmtoffset) || 0;
  const timestamps = Array.isArray(result.timestamp) ? result.timestamp : [];
  const closes = result.indicators?.quote?.[0]?.close || [];
  const adjCloses = useAdjClose || isFito ? result.indicators?.adjclose?.[0]?.adjclose || [] : [];

  // Deduplicate identical calendar dates keeping the latest positive close
  const byDate = new Map();
  for (let i = 0; i < timestamps.length; i += 1) {
    const rawAdj = Number(adjCloses[i]);
    const rawClose = Number(closes[i]);
    const validClose = Number.isFinite(rawClose) && rawClose > 0 ? rawClose : rawAdj;
    if (!Number.isFinite(validClose) || validClose <= 0) continue;
    const validAdj =
      (useAdjClose || isFito) && Number.isFinite(rawAdj) && rawAdj > 0 ? rawAdj : validClose;
    let date = new Date((timestamps[i] + gmtoffset) * 1000).toISOString().slice(0, 10);
    if (isWeekly) {
      date = snapToTradingWeekMonday(date);
    } else if (isMonthly) {
      date = snapToMonthStart(date);
    }
    byDate.set(date, { close: validClose, adj: validAdj });
  }

  const points = Array.from(byDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, vals]) => ({ date, close: vals.close, adj: vals.adj }));

  if (!points.length) {
    throw new Error(`No valid close prices for ${yahooSymbol}`);
  }

  if (isFito) {
    const rawDivs = Object.values(result.events?.dividends || {});
    const dividends = rawDivs
      .map((d) => {
        const amt = Number(d?.amount);
        const ts = Number(d?.date);
        if (!Number.isFinite(amt) || amt <= 0 || !Number.isFinite(ts)) return null;
        let date = new Date((ts + gmtoffset) * 1000).toISOString().slice(0, 10);
        if (isWeekly) {
          date = snapToTradingWeekMonday(date);
        } else if (isMonthly) {
          date = snapToMonthStart(date);
        }
        return { date, amount: amt };
      })
      .filter(Boolean);

    const overlay = applyFitoOverlay({ points, dividends, fitoTaxRate });
    const data = points.map((p, i) => ({ date: p.date, price: overlay.prices[i] }));
    const rawData = points.map((p) => ({ date: p.date, price: p.close }));
    fitoCache.set(key, { ts: Date.now(), data, rawData, fitoMeta: overlay.meta });
    return { data, rawData, fitoMeta: overlay.meta };
  }

  const data = points.map((p) => ({ date: p.date, price: useAdjClose ? p.adj : p.close }));
  const rawData = points.map((p) => ({ date: p.date, price: p.close }));
  yahooCache.set(key, { ts: Date.now(), data, rawData });
  return { data, rawData, fitoMeta: null };
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
  });
  res.end(JSON.stringify(payload));
}

async function handleHistoryApi(reqUrl, res) {
  const rawSymbols = reqUrl.searchParams.get('symbols') || '';
  const requested = Array.from(
    new Set(
      rawSymbols
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean)
    )
  ).slice(0, 8);

  if (!requested.length) {
    sendJson(res, 400, { ok: false, error: 'Missing symbols query parameter.' });
    return;
  }

  const rangeKey = (reqUrl.searchParams.get('range') || '1Y').toUpperCase();
  const cfg = RANGE_MAP[rangeKey] || RANGE_MAP['1Y'];
  const normalizedRange = RANGE_MAP[rangeKey] ? rangeKey : '1Y';
  const rawBasis = (reqUrl.searchParams.get('basis') || 'total').toLowerCase();
  const basis = rawBasis === 'price' ? 'price' : rawBasis === 'fito' ? 'fito' : 'total';
  const rawFitoRate = Number(reqUrl.searchParams.get('fitoRate') ?? 15);
  const fitoRatePct =
    basis === 'fito'
      ? Math.min(45, Math.max(0, Number.isFinite(rawFitoRate) ? rawFitoRate : 15))
      : 0;
  const useAdjClose = basis !== 'price';
  const usedMsci = requested.some((id) => Boolean(MSCI_INDEX_MAP[id]));

  const assetPromises = requested.map((id) => {
    if (MSCI_INDEX_MAP[id]) {
      return fetchMsciSeries(MSCI_INDEX_MAP[id], normalizedRange, cfg).then((data) => ({
        data,
        fitoMeta: null,
      }));
    }
    const fitoTaxRate = basis === 'fito' && FITO_ELIGIBLE_IDS.has(id) ? fitoRatePct / 100 : 0;
    const basePromise = fetchYahooSeries(getYahooSymbol(id), cfg, { useAdjClose, fitoTaxRate });
    if (
      id === 'NIFTY_MIDCAP150' &&
      (normalizedRange === 'MAX' || normalizedRange === '10Y' || normalizedRange === '7Y')
    ) {
      return basePromise.then((res) => {
        if (normalizedRange === 'MAX') {
          return {
            ...res,
            data: spliceBackfillSeries(res.data, MIDCAP150_PRE2019_MONTHLY),
            rawData: spliceBackfillSeries(res.rawData, MIDCAP150_PRE2019_MONTHLY),
          };
        }
        const daysBack = normalizedRange === '10Y' ? 3660 : 2565;
        const minDate = new Date(Date.now() - daysBack * 86400 * 1000).toISOString().slice(0, 10);
        return {
          ...res,
          data: spliceBackfillSeries(res.data, MIDCAP150_PRE2019_WEEKLY, { minDate }),
          rawData: spliceBackfillSeries(res.rawData, MIDCAP150_PRE2019_WEEKLY, { minDate }),
        };
      });
    }
    return basePromise;
  });
  const [fxInrResult, fxAudResult, ...assetResults] = await Promise.allSettled([
    fetchYahooSeries(FX_YAHOO_SYMBOLS.usdInr, cfg, { useAdjClose: false }),
    fetchYahooSeries(FX_YAHOO_SYMBOLS.usdAud, cfg, { useAdjClose: false }),
    ...assetPromises,
  ]);

  if (fxInrResult.status !== 'fulfilled' || fxAudResult.status !== 'fulfilled') {
    sendJson(res, 502, {
      ok: false,
      error: 'Unable to fetch live FX rates from Yahoo Finance.',
    });
    return;
  }

  const rawSeriesById = {};
  const rawCloseInputById = {};
  const fitoMeta = {};
  const missing = [];
  for (let i = 0; i < requested.length; i += 1) {
    const id = requested[i];
    const r = assetResults[i];
    if (r.status === 'fulfilled' && r.value.data?.length > 0) {
      rawSeriesById[id] = r.value.data;
      if (ADR_PAIR_IDS.has(id) && r.value.rawData?.length > 0) {
        rawCloseInputById[id] = r.value.rawData;
      }
      if (r.value.fitoMeta) {
        fitoMeta[id] = r.value.fitoMeta;
      }
    } else {
      missing.push(id);
    }
  }

  if (Object.keys(rawSeriesById).length === 0) {
    sendJson(res, 502, {
      ok: false,
      error: 'Unable to fetch requested symbols from Yahoo Finance.',
      missing,
    });
    return;
  }

  const aligned = alignMarketSeries({
    rawSeriesById,
    fxInrSeries: fxInrResult.value.data,
    fxAudSeries: fxAudResult.value.data,
  });

  if (!aligned.dates.length) {
    sendJson(res, 502, {
      ok: false,
      error: 'Insufficient overlapping historical data for requested symbols.',
      missing,
    });
    return;
  }

  const rawCloseSeries = {};
  for (const [id, obs] of Object.entries(rawCloseInputById)) {
    const sorted = [...obs].sort((a, b) => a.date.localeCompare(b.date));
    let idx = 0;
    let lastPrice = sorted[0].price;
    rawCloseSeries[id] = aligned.dates.map((targetDate) => {
      while (idx < sorted.length && sorted[idx].date <= targetDate) {
        lastPrice = sorted[idx].price;
        idx += 1;
      }
      return lastPrice;
    });
  }

  sendJson(res, 200, {
    ok: true,
    source: usedMsci ? 'yahoo+msci' : 'yahoo',
    basis,
    fitoRatePct,
    fitoMeta,
    range: normalizedRange,
    interval: cfg.yInterval,
    dates: aligned.dates,
    fxSeries: aligned.fxSeries,
    series: aligned.pricesById,
    rawSeries: rawCloseSeries,
    missing,
  });
}

const MACRO_TICKERS_BY_COUNTRY = {
  india: {
    NIFTY50: '^NSEI',
    BANKNIFTY: '^NSEBANK',
    NIFTY_MIDCAP150: 'NIFTYMIDCAP150.NS',
    NIFTY_SMALLCAP250: 'NIFTYSMLCAP250.NS',
    MSCI_INDIA_SC: 'MSCI:MSCI_INDIA_SC',
    INDIAVIX: '^INDIAVIX',
    USDINR: 'INR=X',
    BRENT: 'BZ=F',
  },
  us: {
    SP500: '^GSPC',
    NASDAQ100: '^NDX',
    VIX: '^VIX',
    US10Y: '^TNX',
    DXY: 'DX-Y.NYB',
  },
  aus: {
    ASX200: '^AXJO',
    ASXFIN: '^AXFJ',
    ASXMAT: '^AXMJ',
    AUDUSD: 'AUDUSD=X',
    GOLD: 'GC=F',
  },
};

async function handleMacroApi(countryKey, res) {
  const key = String(countryKey || 'india').trim().toLowerCase();
  const tickerMap = MACRO_TICKERS_BY_COUNTRY[key];
  if (!tickerMap) {
    sendJson(res, 400, { ok: false, error: `Unsupported country "${key}". Use india, us, or aus.` });
    return;
  }

  const entries = Object.entries(tickerMap);
  const cfg = { yRange: '1mo', yInterval: '1d', isWeekly: false, isMonthly: false };
  const results = await Promise.allSettled(
    entries.map(([tickerKey, ySym]) =>
      MSCI_INDEX_MAP[tickerKey]
        ? fetchMsciSeries(MSCI_INDEX_MAP[tickerKey], '1M', cfg).then((data) => ({ data }))
        : fetchYahooSeries(ySym, cfg)
    )
  );

  const tickers = {};
  let okCount = 0;
  for (let i = 0; i < entries.length; i += 1) {
    const [tickerKey] = entries[i];
    const r = results[i];
    if (r.status === 'fulfilled' && r.value.data?.length > 0) {
      const series = r.value.data;
      const last = series[series.length - 1];
      const prev = series.length >= 2 ? series[series.length - 2] : last;
      const first = series[0];
      const dec = tickerKey === 'AUDUSD' ? 3 : 2;
      tickers[tickerKey] = {
        price: Number(last.price.toFixed(dec)),
        prevClose: Number(prev.price.toFixed(dec)),
        change1dPct: prev.price > 0 ? Number((((last.price / prev.price) - 1) * 100).toFixed(2)) : 0,
        change1mPct: first.price > 0 ? Number((((last.price / first.price) - 1) * 100).toFixed(2)) : 0,
        asOf: last.date,
      };
      okCount += 1;
    }
  }

  if (okCount === 0) {
    sendJson(res, 502, { ok: false, error: `Unable to fetch ${key} macro pulse from Yahoo Finance.` });
    return;
  }

  sendJson(res, 200, {
    ok: true,
    country: key,
    source: 'yahoo',
    tickers,
  });
}

const INSTRUMENT_CACHE_TTL_MS = 30 * 60 * 1000;
const instrumentCache = new Map(); // sym -> { ts, instrument }
let yahooCrumbState = { ts: 0, cookie: '', crumb: '' };

async function fetchYahooCrumb(forceRefresh = false) {
  if (
    !forceRefresh &&
    yahooCrumbState.crumb &&
    Date.now() - yahooCrumbState.ts < INSTRUMENT_CACHE_TTL_MS
  ) {
    return yahooCrumbState;
  }

  const r1 = await fetch('https://fc.yahoo.com', {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(8000),
  });
  const setCookies = r1.headers.getSetCookie
    ? r1.headers.getSetCookie()
    : [r1.headers.get('set-cookie')].filter(Boolean);
  const cookie = setCookies.map((c) => c.split(';')[0]).join('; ');

  const r2 = await fetch('https://query1.finance.yahoo.com/v1/test/getcrumb', {
    headers: { 'User-Agent': 'Mozilla/5.0', Cookie: cookie },
    signal: AbortSignal.timeout(8000),
  });
  if (!r2.ok) {
    throw new Error(`Yahoo crumb HTTP ${r2.status}`);
  }
  const crumb = (await r2.text()).trim();
  if (!crumb) {
    throw new Error('Empty Yahoo crumb');
  }
  yahooCrumbState = { ts: Date.now(), cookie, crumb };
  return yahooCrumbState;
}

async function fetchYahooQuoteSummary(symbol) {
  const attempt = async (forceRefresh) => {
    const { cookie, crumb } = await fetchYahooCrumb(forceRefresh);
    const url = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(symbol)}?modules=topHoldings,fundProfile,price,assetProfile&crumb=${encodeURIComponent(crumb)}`;
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0', Cookie: cookie },
      signal: AbortSignal.timeout(8000),
    });
    return resp;
  };

  let resp = await attempt(false);
  if (resp.status === 401 || resp.status === 403) {
    resp = await attempt(true);
  }
  if (!resp.ok) {
    return null;
  }
  const json = await resp.json();
  return json?.quoteSummary?.result?.[0] || null;
}

async function handleInstrumentApi(reqUrl, res) {
  const sym = String(reqUrl.searchParams.get('symbol') || '').trim().toUpperCase();
  if (!sym || !/^[A-Z0-9.\-&^]{1,20}$/.test(sym)) {
    sendJson(res, 400, { ok: false, error: 'Invalid symbol query parameter.' });
    return;
  }

  const cached = instrumentCache.get(sym);
  if (cached && Date.now() - cached.ts < INSTRUMENT_CACHE_TTL_MS) {
    sendJson(res, 200, { ok: true, instrument: cached.instrument, cached: true });
    return;
  }

  try {
    let resolvedSym = sym;
    let summary = await fetchYahooQuoteSummary(sym);
    if (!summary?.price && !sym.includes('.')) {
      const nseSym = `${sym}.NS`;
      const nseSummary = await fetchYahooQuoteSummary(nseSym);
      if (nseSummary?.price) {
        resolvedSym = nseSym;
        summary = nseSummary;
      }
    }

    if (!summary?.price) {
      sendJson(res, 404, { ok: false, error: `No Yahoo Finance quote found for ${sym}.` });
      return;
    }

    const price = summary.price;
    const quoteType = String(price.quoteType || '').toUpperCase();
    const name = price.longName || price.shortName || resolvedSym;
    const currency = price.currency || 'USD';
    const exchange = price.exchangeName || 'Market';
    const marketPrice = Number(price.regularMarketPrice?.raw);
    const unitPrice = Number.isFinite(marketPrice) && marketPrice > 0 ? marketPrice : 1;

    let instrument;
    if (quoteType === 'ETF' || quoteType === 'MUTUALFUND') {
      const rawMer = Number(summary.fundProfile?.feesExpensesInvestment?.annualReportExpenseRatio?.raw);
      const merPct = Number.isFinite(rawMer) && rawMer >= 0 ? Number((rawMer * 100).toFixed(2)) : 0;
      const rawHoldings = Array.isArray(summary.topHoldings?.holdings)
        ? summary.topHoldings.holdings
        : [];
      const merged = new Map();
      for (const h of rawHoldings) {
        const rawSym = String(h?.symbol || '').trim().toUpperCase();
        const holdingName = String(h?.holdingName || '').trim();
        const pct = Number(h?.holdingPercent?.raw) * 100;
        if (
          !rawSym ||
          rawSym === 'XTSLA' ||
          !Number.isFinite(pct) ||
          pct <= 0 ||
          /\bcash\b|treasury|money market|liquidity|margin/i.test(holdingName)
        ) {
          continue;
        }
        const normSym = normalizeYahooHoldingSymbol(rawSym);
        if (!normSym) continue;
        const prev = merged.get(normSym);
        if (prev) {
          prev.weight = Number((prev.weight + pct).toFixed(2));
        } else {
          merged.set(normSym, {
            symbol: normSym,
            name: holdingName || normSym,
            sector: 'ETF Holding',
            weight: Number(pct.toFixed(2)),
            price: 1,
          });
        }
      }

      const holdings = Array.from(merged.values()).sort((a, b) => b.weight - a.weight);
      const equityCount = holdings.length;
      const totalW = holdings.reduce((s, h) => s + h.weight, 0);
      let snapshotNote = 'ETF · holdings unavailable on Yahoo';

      if (equityCount > 0 && totalW < 99.9) {
        const cleanResidualId = sym.replace(/[^A-Z0-9]/g, '_');
        holdings.push({
          symbol: `OTHER_${cleanResidualId}`,
          name: `Other ${sym} holdings`,
          sector: 'Broad Market (Other)',
          weight: Number((100 - totalW).toFixed(2)),
          price: 1,
        });
        snapshotNote = `Live Yahoo look-through (top ${equityCount} + residual)`;
      } else if (equityCount > 0) {
        snapshotNote = `Live Yahoo look-through (top ${equityCount})`;
      } else {
        holdings.push({
          symbol: sym,
          name,
          sector: 'ETF (Holdings Unavailable)',
          weight: 100,
          price: unitPrice,
        });
      }

      instrument = {
        id: sym,
        ticker: resolvedSym,
        name,
        exchange,
        currency,
        merPct,
        kind: 'etf',
        snapshotNote,
        holdings,
      };
    } else {
      const normSym = normalizeYahooHoldingSymbol(resolvedSym);
      instrument = {
        id: sym,
        ticker: resolvedSym,
        name,
        exchange,
        currency,
        merPct: 0,
        kind: 'stock',
        snapshotNote: `Live Yahoo stock · ${exchange}`,
        holdings: [
          {
            symbol: normSym,
            name,
            sector: summary.assetProfile?.sector || 'Equities',
            weight: 100,
            price: unitPrice,
          },
        ],
      };
    }

    instrumentCache.set(sym, { ts: Date.now(), instrument });
    sendJson(res, 200, { ok: true, instrument });
  } catch (err) {
    sendJson(res, 502, { ok: false, error: err?.message || 'Yahoo Finance lookup failed.' });
  }
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.csv': 'text/csv; charset=utf-8',
};

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || '/', `http://${HOST}:${PORT}`);
    let pathname = decodeURIComponent(reqUrl.pathname);

    if (pathname === '/api/history') {
      await handleHistoryApi(reqUrl, res);
      return;
    }

    if (pathname === '/api/instrument') {
      await handleInstrumentApi(reqUrl, res);
      return;
    }

    if (pathname === '/api/india-macro') {
      await handleMacroApi('india', res);
      return;
    }

    if (pathname === '/api/macro') {
      await handleMacroApi(reqUrl.searchParams.get('country') || 'india', res);
      return;
    }

    if (pathname === '/') {
      pathname = '/index.html';
    }

    const resolved = path.resolve(__dirname, `.${pathname}`);
    if (!resolved.startsWith(__dirname + path.sep)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    const stat = await fs.stat(resolved).catch(() => null);
    if (!stat || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const body = await fs.readFile(resolved);

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
    });
    res.end(body);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Internal Server Error');
    console.error(err);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`ETF Impact Visualizer running at http://${HOST}:${PORT}`);
});
