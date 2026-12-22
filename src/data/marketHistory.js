/**
 * Deterministic weekly historical price & FX series (Dec 17, 2021 -> Dec 17, 2026)
 * for stock-to-stock and stock-to-index cross-currency performance comparison.
 *
 * Every constituent stock's series is anchored so its latest close matches the
 * live reference price in the app (including any user edits via Edit Data / CSV).
 */

import { DEFAULT_INDEX_LEVEL as NIFTY_LEVEL, DEFAULT_STOCKS as NIFTY_STOCKS } from './nifty50.js';
import { DEFAULT_INDEX_LEVEL as INCO_LEVEL, DEFAULT_STOCKS as INCO_STOCKS } from './inco.js';

const END_DATE_ISO = '2026-12-17';
const WEEKS_COUNT = 261; // 262 weekly points (~5 years: Dec 16, 2021 .. Dec 17, 2026)

function buildWeeklyDates() {
  const endMs = Date.UTC(2026, 11, 17); // Dec 17, 2026
  const weekMs = 7 * 86400 * 1000;
  const dates = [];
  for (let i = WEEKS_COUNT; i >= 0; i -= 1) {
    const d = new Date(endMs - i * weekMs);
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

export const HISTORY_DATES = buildWeeklyDates();
const NUM_POINTS = HISTORY_DATES.length;

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a realistic weekly series passing smoothly through semi-annual
 * milestone levels (`anchors`, 11 values covering t = 0..1) with deterministic
 * weekly market fluctuations, ending at the exact final anchor value.
 */
function buildAnchoredSeries(seedKey, anchors, weeklyVol = 0.015) {
  const rand = mulberry32(hashString(seedKey));
  const segCount = anchors.length - 1;
  const raw = new Array(NUM_POINTS);

  // Build Brownian bridge noise that equals 0 at start and end of each segment
  const bridge = new Array(NUM_POINTS).fill(0);
  let walk = 0;
  for (let i = 1; i < NUM_POINTS; i += 1) {
    // Box-Muller approximate normal from 3 uniforms
    const z = (rand() + rand() + rand() - 1.5) * 1.15;
    walk += z * weeklyVol;
    bridge[i] = walk;
  }

  for (let s = 0; s < segCount; s += 1) {
    const i0 = Math.round((s / segCount) * (NUM_POINTS - 1));
    const i1 = Math.round(((s + 1) / segCount) * (NUM_POINTS - 1));
    const b0 = bridge[i0];
    const b1 = bridge[i1];
    const logA0 = Math.log(anchors[s]);
    const logA1 = Math.log(anchors[s + 1]);

    for (let i = i0; i <= i1; i += 1) {
      const frac = i1 === i0 ? 0 : (i - i0) / (i1 - i0);
      const baseLog = logA0 + (logA1 - logA0) * frac;
      const noise = bridge[i] - (b0 + (b1 - b0) * frac);
      raw[i] = Math.exp(baseLog + noise);
    }
  }

  // Pin exact final point
  raw[NUM_POINTS - 1] = anchors[anchors.length - 1];
  return raw;
}

/**
 * Historical FX rates (weekly, Dec 2021 -> Dec 2026):
 * - usdInr: INR per 1 USD (~75.80 in Dec 2021 -> 86.40 in Dec 2026)
 * - usdAud: AUD per 1 USD (~1.39 in Dec 2021 -> 1.54 in Dec 2026)
 */
const USD_INR_ANCHORS = [75.8, 78.4, 82.65, 82.1, 83.2, 83.5, 84.9, 85.4, 85.85, 86.1, 86.4];
const USD_AUD_ANCHORS = [1.39, 1.44, 1.48, 1.5, 1.47, 1.5, 1.58, 1.55, 1.56, 1.52, 1.54];

const usdInrSeries = buildAnchoredSeries('FX:USDINR', USD_INR_ANCHORS, 0.0035);
const usdAudSeries = buildAnchoredSeries('FX:USDAUD', USD_AUD_ANCHORS, 0.0075);

export const FX_SERIES = HISTORY_DATES.map((date, i) => ({
  date,
  usdInr: Number(usdInrSeries[i].toFixed(4)),
  usdAud: Number(usdAudSeries[i].toFixed(4)),
}));

export const LATEST_FX = FX_SERIES[FX_SERIES.length - 1];

/**
 * Benchmarks & Global Reference Stocks.
 * Semi-annual anchors: Dec21, Jun22, Dec22, Jun23, Dec23, Jun24, Dec24, Jun25, Dec25, Jun26, Dec26
 */
const BENCHMARK_DEFS = [
  {
    id: 'SP500',
    symbol: 'SP500',
    displaySymbol: 'S&P 500',
    name: 'S&P 500 Index',
    category: 'index',
    exchange: 'US',
    sector: 'Broad Market Index',
    nativeCurrency: 'USD',
    anchors: [4660, 3820, 3840, 4420, 4740, 5460, 5940, 6120, 6420, 6610, 6845.5],
    weeklyVol: 0.014,
  },
  {
    id: 'NIFTY50',
    symbol: 'NIFTY50',
    displaySymbol: 'NIFTY 50',
    name: 'NIFTY 50 Index',
    category: 'index',
    exchange: 'NSE',
    sector: 'India Large-Cap Index',
    nativeCurrency: 'INR',
    fundId: 'nifty50',
    anchors: [17250, 15780, 18260, 18820, 21450, 23500, 24180, 24650, 25020, 25290, NIFTY_LEVEL],
    weeklyVol: 0.0135,
  },
  {
    id: 'NASDAQ100',
    symbol: 'NASDAQ100',
    displaySymbol: 'NASDAQ 100',
    name: 'NASDAQ-100 Index',
    category: 'index',
    exchange: 'US',
    sector: 'US Tech & Growth Index',
    nativeCurrency: 'USD',
    anchors: [15850, 11520, 11050, 15020, 16780, 19750, 21420, 21950, 22890, 23450, 24180.0],
    weeklyVol: 0.019,
  },
  {
    id: 'ASX200',
    symbol: 'ASX200',
    displaySymbol: 'ASX 200',
    name: 'S&P/ASX 200 Index',
    category: 'index',
    exchange: 'ASX',
    sector: 'Australia Large-Cap Index',
    nativeCurrency: 'AUD',
    anchors: [7340, 6580, 7140, 7200, 7560, 7780, 8280, 8340, 8450, 8510, 8620.4],
    weeklyVol: 0.0125,
  },
  {
    id: 'INCO',
    symbol: 'INCO',
    displaySymbol: 'INCO',
    name: 'Columbia India Consumer ETF',
    category: 'etf',
    exchange: 'NYSE Arca',
    sector: 'India Consumer ETF',
    nativeCurrency: 'USD',
    fundId: 'inco',
    anchors: [53.2, 46.8, 51.4, 55.6, 62.5, 69.8, 66.2, 62.9, 63.8, 64.1, INCO_LEVEL],
    weeklyVol: 0.016,
  },
  {
    id: 'INDA',
    symbol: 'INDA',
    displaySymbol: 'INDA',
    name: 'iShares MSCI India ETF',
    category: 'etf',
    exchange: 'NYSE Arca',
    sector: 'India Broad Equity ETF',
    nativeCurrency: 'USD',
    anchors: [46.2, 39.8, 42.1, 43.9, 49.4, 54.8, 53.6, 54.1, 54.8, 55.6, 56.4],
    weeklyVol: 0.0155,
  },
  {
    id: 'EPI',
    symbol: 'EPI',
    displaySymbol: 'EPI',
    name: 'WisdomTree India Earnings Fund',
    category: 'etf',
    exchange: 'NYSE Arca',
    sector: 'India Earnings ETF',
    nativeCurrency: 'USD',
    anchors: [35.4, 31.8, 33.9, 36.2, 41.5, 46.8, 46.2, 47.0, 48.1, 48.9, 49.8],
    weeklyVol: 0.016,
  },
  {
    id: 'SPY',
    symbol: 'SPY',
    displaySymbol: 'SPY',
    name: 'SPDR S&P 500 ETF Trust',
    category: 'etf',
    exchange: 'NYSE Arca',
    sector: 'US Large-Cap ETF',
    nativeCurrency: 'USD',
    anchors: [465.2, 381.4, 383.2, 441.2, 473.1, 545.0, 592.8, 610.8, 640.7, 659.8, 683.2],
    weeklyVol: 0.014,
  },
  {
    id: 'QQQ',
    symbol: 'QQQ',
    displaySymbol: 'QQQ',
    name: 'Invesco QQQ Trust',
    category: 'etf',
    exchange: 'NASDAQ',
    sector: 'US Tech & Growth ETF',
    nativeCurrency: 'USD',
    anchors: [388.0, 282.1, 270.6, 367.8, 411.0, 483.8, 524.8, 537.9, 560.8, 574.5, 592.4],
    weeklyVol: 0.019,
  },
  {
    id: 'VAS',
    symbol: 'VAS',
    displaySymbol: 'VAS',
    name: 'Vanguard Australian Shares Index ETF',
    category: 'etf',
    exchange: 'ASX',
    sector: 'Australia Broad ETF',
    nativeCurrency: 'AUD',
    anchors: [90.6, 81.2, 88.1, 88.9, 93.4, 96.1, 102.3, 103.0, 104.4, 105.1, 106.5],
    weeklyVol: 0.0125,
  },
  {
    id: 'IIND',
    symbol: 'IIND',
    displaySymbol: 'IIND',
    name: 'Betashares India Quality ETF',
    category: 'etf',
    exchange: 'ASX',
    sector: 'India Quality ETF',
    nativeCurrency: 'AUD',
    anchors: [9.45, 8.62, 9.65, 10.02, 10.95, 12.18, 12.64, 12.82, 13.05, 13.24, 13.45],
    weeklyVol: 0.0165,
  },
  {
    id: 'NDQ',
    symbol: 'NDQ',
    displaySymbol: 'NDQ',
    name: 'Betashares NASDAQ 100 ETF',
    category: 'etf',
    exchange: 'ASX',
    sector: 'US Tech ETF (AUD)',
    nativeCurrency: 'AUD',
    anchors: [32.4, 24.4, 24.0, 33.1, 36.4, 43.8, 49.9, 50.2, 52.6, 52.5, 54.8],
    weeklyVol: 0.0195,
  },
  {
    id: 'NIFTYBEES',
    symbol: 'NIFTYBEES',
    displaySymbol: 'NIFTYBEES',
    name: 'Nippon India ETF Nifty 50 BeES',
    category: 'etf',
    exchange: 'NSE',
    sector: 'India Nifty 50 ETF',
    nativeCurrency: 'INR',
    anchors: [194.5, 177.9, 205.9, 212.2, 241.9, 265.0, 272.7, 278.0, 282.2, 285.2, 289.4],
    weeklyVol: 0.0135,
  },
];

const GLOBAL_STOCK_DEFS = [
  {
    id: 'AAPL',
    symbol: 'AAPL',
    displaySymbol: 'AAPL',
    name: 'Apple Inc.',
    category: 'global_stock',
    exchange: 'NASDAQ',
    sector: 'Information Technology',
    nativeCurrency: 'USD',
    anchors: [172, 137, 134, 185, 196, 212, 248, 224, 236, 241, 248.5],
    weeklyVol: 0.021,
  },
  {
    id: 'MSFT',
    symbol: 'MSFT',
    displaySymbol: 'MSFT',
    name: 'Microsoft Corp.',
    category: 'global_stock',
    exchange: 'NASDAQ',
    sector: 'Information Technology',
    nativeCurrency: 'USD',
    anchors: [324, 256, 245, 338, 374, 444, 438, 448, 452, 456, 462.0],
    weeklyVol: 0.02,
  },
  {
    id: 'NVDA',
    symbol: 'NVDA',
    displaySymbol: 'NVDA',
    name: 'NVIDIA Corp.',
    category: 'global_stock',
    exchange: 'NASDAQ',
    sector: 'Information Technology',
    nativeCurrency: 'USD',
    anchors: [28.4, 16.5, 16.9, 42.3, 48.9, 126.0, 136.5, 139.0, 148.2, 153.4, 158.4],
    weeklyVol: 0.036,
  },
  {
    id: 'JPM',
    symbol: 'JPM',
    displaySymbol: 'JPM',
    name: 'JPMorgan Chase & Co.',
    category: 'global_stock',
    exchange: 'NYSE',
    sector: 'Financial Services',
    nativeCurrency: 'USD',
    anchors: [158, 116, 133, 143, 168, 198, 241, 246, 252, 258, 264.2],
    weeklyVol: 0.02,
  },
  {
    id: 'CBA',
    symbol: 'CBA',
    displaySymbol: 'CBA',
    name: 'Commonwealth Bank of Australia',
    category: 'global_stock',
    exchange: 'ASX',
    sector: 'Financial Services',
    nativeCurrency: 'AUD',
    anchors: [99.5, 92.4, 104.2, 100.8, 111.5, 126.4, 154.0, 158.5, 156.2, 159.8, 162.8],
    weeklyVol: 0.017,
  },
  {
    id: 'BHP',
    symbol: 'BHP',
    displaySymbol: 'BHP',
    name: 'BHP Group Ltd.',
    category: 'global_stock',
    exchange: 'ASX',
    sector: 'Metals & Mining',
    nativeCurrency: 'AUD',
    anchors: [41.2, 42.8, 45.6, 44.5, 49.8, 43.2, 40.4, 41.8, 42.6, 43.4, 44.2],
    weeklyVol: 0.023,
  },
];

// Calibrated 5-year relative multipliers (ending at 1.00 on Dec 17, 2026) for key stocks & sectors.
// Each array has 11 semi-annual points (Dec 21 -> Dec 26), normalized so final point = 1.00.
const STOCK_PROFILES = {
  HDFCBANK: { curve: [0.83, 0.76, 0.91, 0.94, 0.95, 0.92, 0.99, 0.97, 0.96, 0.98, 1.0], vol: 0.017 },
  ICICIBANK: { curve: [0.54, 0.52, 0.66, 0.69, 0.74, 0.85, 0.95, 0.94, 0.96, 0.98, 1.0], vol: 0.019 },
  RELIANCE: { curve: [0.87, 0.94, 0.95, 0.92, 0.96, 1.11, 0.96, 0.98, 0.97, 0.99, 1.0], vol: 0.019 },
  BHARTIARTL: { curve: [0.4, 0.4, 0.48, 0.51, 0.6, 0.83, 0.94, 0.95, 0.97, 0.98, 1.0], vol: 0.02 },
  LT: { curve: [0.5, 0.43, 0.56, 0.65, 0.93, 0.96, 0.97, 0.94, 0.96, 0.98, 1.0], vol: 0.022 },
  SBIN: { curve: [0.53, 0.52, 0.68, 0.64, 0.72, 0.94, 0.93, 0.91, 0.95, 0.98, 1.0], vol: 0.023 },
  INFY: { curve: [0.99, 0.78, 0.82, 0.71, 0.84, 0.83, 1.05, 0.96, 0.94, 0.97, 1.0], vol: 0.022 },
  TCS: { curve: [0.94, 0.84, 0.85, 0.84, 0.99, 1.01, 1.12, 1.02, 0.98, 0.99, 1.0], vol: 0.019 },
  'M&M': { curve: [0.27, 0.33, 0.39, 0.45, 0.54, 0.9, 0.95, 0.92, 0.96, 0.98, 1.0], vol: 0.025 },
  ITC: { curve: [0.47, 0.57, 0.71, 0.94, 0.97, 0.92, 0.99, 0.95, 0.97, 0.98, 1.0], vol: 0.016 },
  TITAN: { curve: [0.66, 0.57, 0.72, 0.84, 1.03, 0.96, 0.95, 0.93, 0.96, 0.98, 1.0], vol: 0.021 },
  ETERNAL: { curve: [0.51, 0.24, 0.23, 0.28, 0.45, 0.71, 1.02, 0.92, 0.96, 0.98, 1.0], vol: 0.035 },
  TRENT: { curve: [0.19, 0.2, 0.24, 0.31, 0.54, 0.94, 1.24, 1.04, 0.98, 0.99, 1.0], vol: 0.03 },
  MARUTI: { curve: [0.55, 0.62, 0.63, 0.72, 0.77, 0.91, 0.84, 0.91, 0.95, 0.98, 1.0], vol: 0.02 },
  SUNPHARMA: { curve: [0.43, 0.46, 0.55, 0.56, 0.69, 0.83, 0.99, 0.96, 0.97, 0.98, 1.0], vol: 0.019 },
  BAJFINANCE: { curve: [0.74, 0.59, 0.68, 0.75, 0.76, 0.74, 0.74, 0.88, 0.93, 0.97, 1.0], vol: 0.024 },
  BEL: { curve: [0.2, 0.23, 0.29, 0.36, 0.53, 0.89, 0.87, 0.92, 0.95, 0.98, 1.0], vol: 0.028 },
  TVSMOTOR: { curve: [0.16, 0.19, 0.25, 0.31, 0.47, 0.56, 0.59, 0.74, 0.86, 0.94, 1.0], vol: 0.026 },
  EICHERMOT: { curve: [0.47, 0.52, 0.61, 0.66, 0.75, 0.88, 0.91, 0.93, 0.96, 0.98, 1.0], vol: 0.022 },
};

const SECTOR_BASE_CURVES = {
  'Financial Services': [0.64, 0.58, 0.72, 0.76, 0.83, 0.89, 0.95, 0.95, 0.97, 0.98, 1.0],
  'Oil, Gas & Fuels': [0.68, 0.72, 0.76, 0.75, 0.84, 0.98, 0.93, 0.94, 0.96, 0.98, 1.0],
  'Information Technology': [0.92, 0.76, 0.79, 0.76, 0.88, 0.89, 1.04, 0.96, 0.95, 0.98, 1.0],
  'Telecommunication': [0.45, 0.44, 0.52, 0.55, 0.64, 0.85, 0.94, 0.95, 0.97, 0.99, 1.0],
  'Automobile': [0.42, 0.44, 0.52, 0.6, 0.72, 0.91, 0.89, 0.91, 0.95, 0.98, 1.0],
  'FMCG': [0.76, 0.73, 0.82, 0.88, 0.93, 0.95, 0.92, 0.94, 0.96, 0.98, 1.0],
  'Construction': [0.54, 0.48, 0.6, 0.68, 0.89, 0.95, 0.96, 0.94, 0.96, 0.98, 1.0],
  'Healthcare': [0.56, 0.54, 0.62, 0.66, 0.78, 0.88, 0.97, 0.95, 0.97, 0.99, 1.0],
  'Metals & Mining': [0.66, 0.54, 0.64, 0.68, 0.81, 0.96, 0.9, 0.92, 0.95, 0.98, 1.0],
  'Consumer & Retail': [0.58, 0.51, 0.6, 0.67, 0.79, 0.92, 0.97, 0.93, 0.96, 0.98, 1.0],
  'Power & Utilities': [0.45, 0.49, 0.55, 0.62, 0.83, 0.97, 0.95, 0.94, 0.96, 0.98, 1.0],
  'Capital Goods': [0.32, 0.34, 0.42, 0.5, 0.68, 0.91, 0.9, 0.93, 0.96, 0.98, 1.0],
  'Services & Infra': [0.48, 0.44, 0.52, 0.61, 0.75, 0.91, 0.92, 0.94, 0.96, 0.98, 1.0],
  'Materials': [0.64, 0.56, 0.65, 0.73, 0.85, 0.94, 0.95, 0.94, 0.96, 0.98, 1.0],
  'Auto Components': [0.52, 0.48, 0.56, 0.65, 0.77, 0.93, 0.91, 0.92, 0.95, 0.98, 1.0],
  'Beverages': [0.46, 0.52, 0.64, 0.76, 0.88, 0.96, 0.95, 0.93, 0.96, 0.98, 1.0],
  'E-Commerce & Tech': [0.62, 0.36, 0.35, 0.42, 0.58, 0.79, 0.99, 0.93, 0.96, 0.98, 1.0],
  'Hospitality': [0.34, 0.38, 0.48, 0.57, 0.68, 0.84, 0.96, 0.94, 0.96, 0.98, 1.0],
};

// Precompute normalized relative series (ending at 1.0) for each stock and benchmark
const benchmarkSeriesCache = new Map();
const globalStockSeriesCache = new Map();
const normalizedStockCache = new Map();

for (const def of BENCHMARK_DEFS) {
  benchmarkSeriesCache.set(def.id, buildAnchoredSeries(`BENCH:${def.id}`, def.anchors, def.weeklyVol));
}

for (const def of GLOBAL_STOCK_DEFS) {
  globalStockSeriesCache.set(
    def.id,
    buildAnchoredSeries(`GLOBAL:${def.id}`, def.anchors, def.weeklyVol)
  );
}

function getNormalizedStockCurve(symbol, sector) {
  if (normalizedStockCache.has(symbol)) {
    return normalizedStockCache.get(symbol);
  }
  const profile = STOCK_PROFILES[symbol];
  let anchors;
  let vol;
  if (profile) {
    anchors = profile.curve;
    vol = profile.vol;
  } else {
    const baseCurve = SECTOR_BASE_CURVES[sector] || SECTOR_BASE_CURVES['Financial Services'];
    const rand = mulberry32(hashString(`PROFILE:${symbol}`));
    // Mild stock-specific drift & curvature variation so peers aren't identical
    const startTilt = 0.82 + rand() * 0.38; // 0.82..1.20
    const midBump = 0.9 + rand() * 0.2;
    anchors = baseCurve.map((v, idx) => {
      if (idx === baseCurve.length - 1) return 1.0;
      const t = idx / (baseCurve.length - 1);
      const tilt = startTilt + (1 - startTilt) * t;
      const arch = 1 + (midBump - 1) * Math.sin(Math.PI * t);
      return Math.max(0.12, v * tilt * arch);
    });
    vol = 0.017 + rand() * 0.011;
  }

  const series = buildAnchoredSeries(`STOCK:${symbol}`, anchors, vol);
  normalizedStockCache.set(symbol, series);
  return series;
}

/**
 * Builds a unified catalog of all comparable assets (fund stocks + benchmarks + global stocks)
 * synced to the user's current fundStates (so edited prices/levels are reflected immediately).
 */
export function buildAssetCatalog(fundStates) {
  const assets = new Map();

  // 1. Collect all constituent stocks across NIFTY 50 and INCO (preserving fund memberships)
  const memberships = new Map(); // symbol -> [{ fundId, ticker, weight }]
  const stockMeta = new Map();

  const niftyStocks = fundStates?.nifty50?.stocks || NIFTY_STOCKS;
  const incoStocks = fundStates?.inco?.stocks || INCO_STOCKS;

  for (const s of niftyStocks) {
    stockMeta.set(s.symbol, { ...s });
    memberships.set(s.symbol, [{ fundId: 'nifty50', ticker: 'NIFTY 50', weight: s.weight }]);
  }

  for (const s of incoStocks) {
    if (!stockMeta.has(s.symbol)) {
      stockMeta.set(s.symbol, { ...s });
      memberships.set(s.symbol, []);
    }
    memberships.get(s.symbol).push({ fundId: 'inco', ticker: 'INCO', weight: s.weight });
  }

  for (const [symbol, s] of stockMeta.entries()) {
    const rel = getNormalizedStockCurve(symbol, s.sector);
    const livePrice = Number(s.price) > 0 ? Number(s.price) : 100;
    assets.set(symbol, {
      id: symbol,
      symbol,
      displaySymbol: symbol,
      name: s.name,
      category: 'constituent',
      exchange: 'NSE',
      sector: s.sector,
      nativeCurrency: 'INR',
      isIndex: false,
      memberships: memberships.get(symbol) || [],
      latestPrice: livePrice,
      prices: rel.map((r) => r * livePrice),
    });
  }

  // 2. Benchmarks (indexes & ETFs), scaling NIFTY50 & INCO to live edited baseline levels
  for (const def of BENCHMARK_DEFS) {
    const baseSeries = benchmarkSeriesCache.get(def.id);
    const baseEnd = baseSeries[baseSeries.length - 1];
    let liveEnd = baseEnd;
    if (def.fundId && fundStates?.[def.fundId]?.indexLevel > 0) {
      liveEnd = Number(fundStates[def.fundId].indexLevel);
    }
    const scale = baseEnd > 0 ? liveEnd / baseEnd : 1;
    assets.set(def.id, {
      id: def.id,
      symbol: def.symbol,
      displaySymbol: def.displaySymbol,
      name: def.name,
      category: def.category,
      exchange: def.exchange,
      sector: def.sector,
      nativeCurrency: def.nativeCurrency,
      isIndex: def.category === 'index',
      memberships: [],
      latestPrice: liveEnd,
      prices: scale === 1 ? baseSeries : baseSeries.map((p) => p * scale),
    });
  }

  // 3. Global comparison stocks (USD & AUD)
  for (const def of GLOBAL_STOCK_DEFS) {
    const series = globalStockSeriesCache.get(def.id);
    assets.set(def.id, {
      id: def.id,
      symbol: def.symbol,
      displaySymbol: def.displaySymbol,
      name: def.name,
      category: 'global_stock',
      exchange: def.exchange,
      sector: def.sector,
      nativeCurrency: def.nativeCurrency,
      isIndex: false,
      memberships: [],
      latestPrice: series[series.length - 1],
      prices: series,
    });
  }

  return assets;
}

export const QUICK_BENCHMARK_IDS = ['SP500', 'NIFTY50', 'NASDAQ100', 'ASX200', 'INCO'];
export const QUICK_INDEX_IDS = ['SP500', 'NIFTY50', 'NASDAQ100', 'ASX200'];
export const QUICK_ETF_IDS = [
  'INCO',
  'INDA',
  'EPI',
  'SPY',
  'QQQ',
  'VAS',
  'IIND',
  'NDQ',
  'NIFTYBEES',
];

export const HISTORY_META = {
  endDate: END_DATE_ISO,
  startDate: HISTORY_DATES[0],
  pointCount: NUM_POINTS,
};

export const FX_YAHOO_SYMBOLS = {
  usdInr: 'INR=X',
  usdAud: 'AUD=X',
};

const YAHOO_SYMBOL_MAP = {
  SP500: '^GSPC',
  NIFTY50: '^NSEI',
  NASDAQ100: '^NDX',
  ASX200: '^AXJO',
  INCO: 'INCO',
  INDA: 'INDA',
  EPI: 'EPI',
  SPY: 'SPY',
  QQQ: 'QQQ',
  VAS: 'VAS.AX',
  IIND: 'IIND.AX',
  NDQ: 'NDQ.AX',
  NIFTYBEES: 'NIFTYBEES.NS',
  AAPL: 'AAPL',
  MSFT: 'MSFT',
  NVDA: 'NVDA',
  JPM: 'JPM',
  CBA: 'CBA.AX',
  BHP: 'BHP.AX',
  TATAMOTORS: 'TMPV.NS', // Tata Motors demerged to TMPV on NSE
};

/**
 * Returns the Yahoo Finance ticker symbol for any asset ID in the catalog.
 */
export function getYahooSymbol(assetId) {
  const id = String(assetId || '').trim().toUpperCase();
  if (!id) return '';
  if (Object.prototype.hasOwnProperty.call(YAHOO_SYMBOL_MAP, id)) {
    return YAHOO_SYMBOL_MAP[id];
  }
  return `${id}.NS`;
}
