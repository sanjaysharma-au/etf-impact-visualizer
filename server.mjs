import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FX_YAHOO_SYMBOLS, MSCI_INDEX_MAP, getYahooSymbol } from './src/data/marketHistory.js';
import { alignMarketSeries, snapToMonthStart, snapToTradingWeekMonday } from './src/engine/performance.js';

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

async function fetchYahooSeries(yahooSymbol, { yRange, yInterval, isWeekly, isMonthly }, { useAdjClose = false } = {}) {
  const key = `${yahooSymbol}|${yRange}|${yInterval}|${useAdjClose ? 'adj' : 'raw'}`;
  const cached = yahooCache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?range=${yRange}&interval=${yInterval}`;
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
  const adjCloses = useAdjClose ? result.indicators?.adjclose?.[0]?.adjclose || [] : [];

  // Deduplicate identical calendar dates keeping the latest positive close
  const byDate = new Map();
  for (let i = 0; i < timestamps.length; i += 1) {
    const rawAdj = Number(adjCloses[i]);
    const rawClose = Number(closes[i]);
    const close = useAdjClose && Number.isFinite(rawAdj) && rawAdj > 0 ? rawAdj : rawClose;
    if (!Number.isFinite(close) || close <= 0) continue;
    let date = new Date((timestamps[i] + gmtoffset) * 1000).toISOString().slice(0, 10);
    if (isWeekly) {
      date = snapToTradingWeekMonday(date);
    } else if (isMonthly) {
      date = snapToMonthStart(date);
    }
    byDate.set(date, close);
  }

  const data = Array.from(byDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, price]) => ({ date, price }));

  if (!data.length) {
    throw new Error(`No valid close prices for ${yahooSymbol}`);
  }

  yahooCache.set(key, { ts: Date.now(), data });
  return data;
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
  const basis =
    (reqUrl.searchParams.get('basis') || 'total').toLowerCase() === 'price' ? 'price' : 'total';
  const useAdjClose = basis === 'total';
  const usedMsci = requested.some((id) => Boolean(MSCI_INDEX_MAP[id]));

  const assetPromises = requested.map((id) =>
    MSCI_INDEX_MAP[id]
      ? fetchMsciSeries(MSCI_INDEX_MAP[id], normalizedRange, cfg)
      : fetchYahooSeries(getYahooSymbol(id), cfg, { useAdjClose })
  );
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
  const missing = [];
  for (let i = 0; i < requested.length; i += 1) {
    const id = requested[i];
    const r = assetResults[i];
    if (r.status === 'fulfilled' && r.value.length > 0) {
      rawSeriesById[id] = r.value;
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
    fxInrSeries: fxInrResult.value,
    fxAudSeries: fxAudResult.value,
  });

  if (!aligned.dates.length) {
    sendJson(res, 502, {
      ok: false,
      error: 'Insufficient overlapping historical data for requested symbols.',
      missing,
    });
    return;
  }

  sendJson(res, 200, {
    ok: true,
    source: usedMsci ? 'yahoo+msci' : 'yahoo',
    basis,
    range: normalizedRange,
    interval: cfg.yInterval,
    dates: aligned.dates,
    fxSeries: aligned.fxSeries,
    series: aligned.pricesById,
    missing,
  });
}

const MACRO_TICKERS_BY_COUNTRY = {
  india: {
    NIFTY50: '^NSEI',
    BANKNIFTY: '^NSEBANK',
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
    entries.map(([, ySym]) => fetchYahooSeries(ySym, cfg))
  );

  const tickers = {};
  let okCount = 0;
  for (let i = 0; i < entries.length; i += 1) {
    const [tickerKey] = entries[i];
    const r = results[i];
    if (r.status === 'fulfilled' && r.value.length > 0) {
      const series = r.value;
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
