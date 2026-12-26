/**
 * Deterministic weekly historical price & FX series (Dec 17, 2021 -> Dec 17, 2026)
 * for stock-to-stock and stock-to-index cross-currency performance comparison.
 *
 * Every constituent stock's series is anchored so its latest close matches the
 * live reference price in the app (including any user edits via Edit Data / CSV).
 */

import { DEFAULT_INDEX_LEVEL as NIFTY_LEVEL, DEFAULT_STOCKS as NIFTY_STOCKS } from './nifty50.js';
import { DEFAULT_INDEX_LEVEL as INCO_LEVEL, DEFAULT_STOCKS as INCO_STOCKS } from './inco.js';
import {
  IIND_STOCKS,
  INDA_STOCKS,
  NIFTY_MIDCAP150_STOCKS,
  NIFTY_NEXT50_STOCKS,
  NIFTY_SMALLCAP250_STOCKS,
  SMIN_STOCKS,
} from './etfHoldings.js';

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
export const FITO_ELIGIBLE_IDS = new Set([
  'NDIA',
  'IIND',
  'INDY',
  'SMIN',
  'INCO',
  'INDA',
  'EPI',
  'SPY',
  'QQQ',
  'NDQ',
  'HDB',
  'IBN',
  'RDY',
  'INFY_ADR',
]);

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
    id: 'NIFTY_MIDCAP150',
    symbol: 'NIFTYMIDCAP150',
    displaySymbol: 'NIFTY Midcap 150',
    name: 'NIFTY Midcap 150 Index',
    category: 'index',
    exchange: 'NSE',
    sector: 'India Mid-Cap Index',
    nativeCurrency: 'INR',
    fundId: 'nifty_midcap150',
    anchors: [11413.65, 11194.7, 11596.65, 14140.0, 17884.7, 21860.95, 19850.95, 21361.3, 21490.9, 23138.45, 22295.55],
    weeklyVol: 0.0175,
  },
  {
    id: 'NIFTY_SMALLCAP250',
    symbol: 'NIFTYSMLCAP250',
    displaySymbol: 'NIFTY Smallcap 250',
    name: 'NIFTY Smallcap 250 Index',
    category: 'index',
    exchange: 'NSE',
    sector: 'India Small-Cap Index',
    nativeCurrency: 'INR',
    fundId: 'nifty_smallcap250',
    anchors: [9813.1, 8790.55, 9261.7, 11355.0, 15063.5, 17948.0, 15851.05, 17144.25, 15763.45, 17919.9, 17874.45],
    weeklyVol: 0.0205,
  },
  {
    id: 'MSCI_INDIA_SC',
    symbol: 'MSCI_INDIA_SC',
    displaySymbol: 'MSCI India Small Cap',
    name: 'MSCI India Small Cap Index (Net TR)',
    category: 'index',
    exchange: 'MSCI',
    sector: 'India Small-Cap Index (NTR)',
    nativeCurrency: 'USD',
    fundId: 'msci_india_sc',
    anchors: [2400.83, 2035.35, 2304.33, 2546.23, 3116.61, 3828.91, 3955.33, 3743.6, 3641.55, 3670.51, 3779.54],
    weeklyVol: 0.019,
  },
  {
    id: 'SOL_INDIA_QUAL',
    symbol: 'SOLINQSN',
    displaySymbol: 'Solactive India Quality',
    name: 'Solactive India Quality Select Index (NTR)',
    category: 'index',
    exchange: 'Solactive',
    sector: 'India Quality Index (NTR)',
    nativeCurrency: 'AUD',
    anchors: [4618.92, 4089.35, 4492.56, 4920.62, 5442.13, 6140.28, 6411.85, 6439.99, 6209.03, 5360.74, 6162.58],
    weeklyVol: 0.017,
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
    id: 'INDY',
    symbol: 'INDY',
    displaySymbol: 'INDY',
    name: 'iShares India 50 ETF',
    category: 'etf',
    exchange: 'NASDAQ',
    sector: 'India Nifty 50 ETF',
    nativeCurrency: 'USD',
    trackedIndexId: 'NIFTY50',
    expenseRatioPct: 0.65,
    anchors: [38.71, 34.65, 36.15, 38.95, 42.69, 46.55, 44.6, 47.55, 46.55, 41.18, 44.29],
    weeklyVol: 0.0155,
  },
  {
    id: 'NDIA',
    symbol: 'NDIA.AX',
    displaySymbol: 'NDIA.AX',
    name: 'Global X India Nifty 50 ETF',
    category: 'etf',
    exchange: 'ASX',
    sector: 'India Nifty 50 ETF',
    nativeCurrency: 'AUD',
    trackedIndexId: 'NIFTY50',
    expenseRatioPct: 0.69,
    anchors: [53.26, 49.76, 55.14, 59.63, 63.69, 72.02, 74.58, 74.04, 70.15, 62.09, 69.81],
    weeklyVol: 0.0155,
  },
  {
    id: 'SMIN',
    symbol: 'SMIN',
    displaySymbol: 'SMIN',
    name: 'iShares MSCI India Small-Cap ETF',
    category: 'etf',
    exchange: 'Cboe BZX',
    sector: 'India Small-Cap ETF',
    nativeCurrency: 'USD',
    trackedIndexId: 'MSCI_INDIA_SC',
    expenseRatioPct: 0.74,
    anchors: [53.54, 44.81, 45.24, 52.81, 63.65, 73.76, 74.28, 74.74, 69.46, 70.26, 71.61],
    weeklyVol: 0.019,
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
    trackedIndexId: 'SP500',
    expenseRatioPct: 0.09,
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
    trackedIndexId: 'NASDAQ100',
    expenseRatioPct: 0.2,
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
    trackedIndexId: 'ASX200',
    expenseRatioPct: 0.07,
    anchors: [90.6, 81.2, 88.1, 88.9, 93.4, 96.1, 102.3, 103.0, 104.4, 105.1, 106.5],
    weeklyVol: 0.0125,
  },
  {
    id: 'IIND',
    symbol: 'IIND.AX',
    displaySymbol: 'IIND.AX',
    name: 'Betashares India Quality ETF',
    category: 'etf',
    exchange: 'ASX',
    sector: 'India Quality ETF',
    nativeCurrency: 'AUD',
    trackedIndexId: 'SOL_INDIA_QUAL',
    expenseRatioPct: 0.8,
    anchors: [9.57, 8.47, 9.2, 9.93, 10.7, 11.92, 12.34, 12.04, 11.59, 10.01, 11.26],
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
    trackedIndexId: 'NASDAQ100',
    expenseRatioPct: 0.48,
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
    trackedIndexId: 'NIFTY50',
    expenseRatioPct: 0.04,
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

const ADR_DEFS = [
  {
    id: 'HDB',
    symbol: 'HDB',
    displaySymbol: 'HDB (ADR)',
    name: 'HDFC Bank Ltd. (NYSE ADR)',
    category: 'adr',
    exchange: 'NYSE',
    sector: 'Financial Services',
    nativeCurrency: 'USD',
    underlyingId: 'HDFCBANK',
    adrShareRatio: 3,
    adrRatio: '1 ADR = 3 NSE shares',
    anchors: [31.63, 28.91, 33.42, 34.85, 33.56, 32.17, 32.3, 38.51, 36.48, 25.77, 28.23],
    weeklyVol: 0.019,
  },
  {
    id: 'IBN',
    symbol: 'IBN',
    displaySymbol: 'IBN (ADR)',
    name: 'ICICI Bank Ltd. (NYSE ADR)',
    category: 'adr',
    exchange: 'NYSE',
    sector: 'Financial Services',
    nativeCurrency: 'USD',
    underlyingId: 'ICICIBANK',
    adrShareRatio: 2,
    adrRatio: '1 ADR = 2 NSE shares',
    anchors: [19.33, 18.37, 21.56, 23.08, 23.84, 28.81, 30.46, 33.87, 29.99, 29.49, 36.82],
    weeklyVol: 0.02,
  },
  {
    id: 'RDY',
    symbol: 'RDY',
    displaySymbol: 'RDY (ADR)',
    name: "Dr. Reddy's Laboratories Ltd. (NYSE ADR)",
    category: 'adr',
    exchange: 'NYSE',
    sector: 'Healthcare',
    nativeCurrency: 'USD',
    underlyingId: 'DRREDDY',
    adrShareRatio: 1,
    adrRatio: '1 ADR = 1 NSE share',
    anchors: [12.56, 11.18, 10.52, 12.62, 13.92, 15.24, 15.86, 15.07, 13.86, 14.38, 14.74],
    weeklyVol: 0.02,
  },
  {
    id: 'INFY_ADR',
    symbol: 'INFY',
    displaySymbol: 'INFY (ADR)',
    name: 'Infosys Ltd. (NYSE ADR)',
    category: 'adr',
    exchange: 'NYSE',
    sector: 'Information Technology',
    nativeCurrency: 'USD',
    underlyingId: 'INFY',
    adrShareRatio: 1,
    adrRatio: '1 ADR = 1 NSE share',
    anchors: [24.73, 18.67, 17.92, 16.07, 18.38, 18.62, 22.48, 18.52, 18.15, 11.16, 11.97],
    weeklyVol: 0.023,
  },
];

export const ADR_PAIR_IDS = new Set(ADR_DEFS.flatMap((def) => [def.id, def.underlyingId]));

const UNDERLYING_TO_ADR = new Map(ADR_DEFS.map((def) => [def.underlyingId, def]));
const INDEX_TO_ETFS = new Map();
for (const def of BENCHMARK_DEFS) {
  if (def.trackedIndexId) {
    if (!INDEX_TO_ETFS.has(def.trackedIndexId)) INDEX_TO_ETFS.set(def.trackedIndexId, []);
    INDEX_TO_ETFS.get(def.trackedIndexId).push(def.id);
  }
}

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
  DRREDDY: { curve: [0.69, 0.64, 0.64, 0.77, 0.86, 0.95, 1.03, 0.97, 0.93, 1.02, 1.0], vol: 0.019 },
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
const adrSeriesCache = new Map();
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

for (const def of ADR_DEFS) {
  adrSeriesCache.set(def.id, buildAnchoredSeries(`ADR:${def.id}`, def.anchors, def.weeklyVol));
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

  for (const s of IIND_STOCKS) {
    if (!stockMeta.has(s.symbol)) {
      stockMeta.set(s.symbol, { ...s });
      memberships.set(s.symbol, []);
    }
    memberships.get(s.symbol).push({ fundId: 'iind', ticker: 'IIND.AX', weight: s.weight });
  }

  const msciScStocks = fundStates?.msci_india_sc?.stocks || SMIN_STOCKS;
  for (const s of msciScStocks) {
    if (!s.symbol || s.symbol.startsWith('OTHER_')) continue;
    if (!stockMeta.has(s.symbol)) {
      stockMeta.set(s.symbol, { ...s });
      memberships.set(s.symbol, []);
    }
    memberships.get(s.symbol).push({ fundId: 'msci_india_sc', ticker: 'MSCI INDIA SC', weight: s.weight });
    memberships.get(s.symbol).push({ fundId: 'smin', ticker: 'SMIN', weight: s.weight });
  }

  for (const s of INDA_STOCKS) {
    if (!s.symbol || s.symbol.startsWith('OTHER_')) continue;
    if (!stockMeta.has(s.symbol)) {
      stockMeta.set(s.symbol, { ...s });
      memberships.set(s.symbol, []);
    }
    memberships.get(s.symbol).push({ fundId: 'inda', ticker: 'INDA', weight: s.weight });
  }

  for (const [list, fundId, ticker] of [
    [NIFTY_NEXT50_STOCKS, 'nifty_next50', 'NEXT 50'],
    [fundStates?.nifty_midcap150?.stocks || NIFTY_MIDCAP150_STOCKS, 'nifty_midcap150', 'MIDCAP 150'],
    [fundStates?.nifty_smallcap250?.stocks || NIFTY_SMALLCAP250_STOCKS, 'nifty_smallcap250', 'SMALLCAP 250'],
  ]) {
    for (const s of list) {
      if (!s.symbol || s.symbol.startsWith('OTHER_')) continue;
      if (!stockMeta.has(s.symbol)) {
        stockMeta.set(s.symbol, { ...s });
        memberships.set(s.symbol, []);
      }
      memberships.get(s.symbol).push({ fundId, ticker, weight: s.weight });
    }
  }

  for (const [symbol, s] of stockMeta.entries()) {
    const rel = getNormalizedStockCurve(symbol, s.sector);
    const livePrice = Number(s.price) > 0 ? Number(s.price) : 100;
    const pairedAdr = UNDERLYING_TO_ADR.get(symbol);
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
      adrId: pairedAdr?.id || null,
      adrShareRatio: pairedAdr?.adrShareRatio || null,
      adrRatio: pairedAdr?.adrRatio || null,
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
      fitoEligible: FITO_ELIGIBLE_IDS.has(def.id),
      trackedIndexId: def.trackedIndexId || null,
      expenseRatioPct: def.expenseRatioPct ?? null,
      trackedByEtfIds: INDEX_TO_ETFS.get(def.id) || [],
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

  // 4. India ADRs (NYSE · USD)
  for (const def of ADR_DEFS) {
    const series = adrSeriesCache.get(def.id);
    assets.set(def.id, {
      id: def.id,
      symbol: def.symbol,
      displaySymbol: def.displaySymbol,
      name: def.name,
      category: 'adr',
      exchange: def.exchange,
      sector: def.sector,
      nativeCurrency: def.nativeCurrency,
      isIndex: false,
      fitoEligible: FITO_ELIGIBLE_IDS.has(def.id),
      underlyingId: def.underlyingId,
      adrShareRatio: def.adrShareRatio,
      adrRatio: def.adrRatio,
      memberships: [],
      latestPrice: series[series.length - 1],
      prices: series,
    });
  }

  return assets;
}

export const QUICK_BENCHMARK_IDS = ['SP500', 'NIFTY50', 'NASDAQ100', 'ASX200', 'INCO'];
export const QUICK_INDEX_IDS = [
  'SP500',
  'NIFTY50',
  'NIFTY_MIDCAP150',
  'NIFTY_SMALLCAP250',
  'NASDAQ100',
  'ASX200',
  'MSCI_INDIA_SC',
  'SOL_INDIA_QUAL',
];
export const QUICK_ADR_IDS = ['HDB', 'IBN', 'RDY', 'INFY_ADR'];
export const QUICK_ETF_IDS = [
  'INDY',
  'NDIA',
  'SMIN',
  'IIND',
  'INCO',
  'INDA',
  'EPI',
  'SPY',
  'QQQ',
  'VAS',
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

export const MSCI_INDEX_MAP = {
  MSCI_INDIA_SC: { code: '655072', currency: 'USD', variant: 'NETR' },
};

const YAHOO_SYMBOL_MAP = {
  SP500: '^GSPC',
  NIFTY50: '^NSEI',
  NIFTY_MIDCAP150: 'NIFTYMIDCAP150.NS',
  NIFTY_SMALLCAP250: 'NIFTYSMLCAP250.NS',
  NASDAQ100: '^NDX',
  ASX200: '^AXJO',
  SOL_INDIA_QUAL: 'DE000SLA7YW2.SG',
  INDY: 'INDY',
  NDIA: 'NDIA.AX',
  SMIN: 'SMIN',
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
  HDB: 'HDB',
  IBN: 'IBN',
  RDY: 'RDY',
  INFY_ADR: 'INFY',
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
