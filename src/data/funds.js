import {
  DEFAULT_INDEX_LEVEL as NIFTY_LEVEL,
  DEFAULT_STOCKS as NIFTY_STOCKS,
  SCENARIO_PRESETS as NIFTY_PRESETS,
  SECTOR_COLORS as NIFTY_SECTOR_COLORS,
  SNAPSHOT_LABEL as NIFTY_SNAPSHOT,
} from './nifty50.js';
import {
  DEFAULT_INDEX_LEVEL as INCO_LEVEL,
  DEFAULT_STOCKS as INCO_STOCKS,
  SCENARIO_PRESETS as INCO_PRESETS,
  SNAPSHOT_LABEL as INCO_SNAPSHOT,
} from './inco.js';
import { SMIN_SNAPSHOT_LABEL, SMIN_STOCKS } from './sminHoldings.js';
import {
  NIFTY_MIDCAP150_SNAPSHOT_LABEL,
  NIFTY_MIDCAP150_STOCKS,
  NIFTY_SMALLCAP250_SNAPSHOT_LABEL,
  NIFTY_SMALLCAP250_STOCKS,
} from './indiaIndexHoldings.js';
import { formatNumber, formatSigned } from '../engine/impact.js';

export const SECTOR_COLORS = {
  ...NIFTY_SECTOR_COLORS,
  'Auto Components': '#0f766e',
  'Beverages': '#0284c7',
  'E-Commerce & Tech': '#7c3aed',
  'Hospitality': '#d97706',
  'Industrials': '#4f46e5',
  'Real Estate': '#b45309',
  'Chemicals': '#059669',
  'Diversified': '#6366f1',
  'Communication Services': '#0891b2',
  'Other': '#64748b',
};

export const FUNDS = [
  {
    id: 'nifty50',
    ticker: 'NIFTY 50',
    name: 'NIFTY 50 Index',
    shortName: 'Nifty 50',
    badgeSub: '50 · Index',
    kind: 'index',
    kindLabel: 'index',
    defaultLevel: NIFTY_LEVEL,
    levelStep: 0.05,
    levelMin: 1,
    levelMax: 500000,
    levelPrefix: '',
    levelUnit: 'pts',
    levelUnitTitle: 'Point',
    levelUnitHeader: 'pts',
    levelLocale: 'en-IN',
    deltaDecimals: 2,
    shortDeltaDecimals: 1,
    sensDecimals: 2,
    axisDecimals: 0,
    minChartY: 25,
    minBarMax: 10,
    defaultTargetMove: 100,
    targetStep: 10,
    constituentCurrency: '₹',
    constituentLocale: 'en-IN',
    defaultSelected: 'HDFCBANK',
    defaultCompare: 'RELIANCE',
    searchPlaceholder: 'Search symbol or company (e.g. HDFCBANK)…',
    addPlaceholder: 'Type symbol to add (e.g. RELIANCE)…',
    csvPlaceholder: 'Or paste rows: Symbol,Weight,Price (e.g. HDFCBANK,11.2,1800)',
    snapshotLabel: NIFTY_SNAPSHOT,
    footerNote:
      'Baseline: NIFTY 50 close of 25,660.25 (Dec 17, 2026) with all 50 constituents post-September 2026 rebalance. Weights and reference prices are approximate and normalized to 100% for interactive modeling — customize them anytime via Edit Data / CSV.',
    csvFilename: 'nifty50-weights.csv',
    stocks: NIFTY_STOCKS,
    presets: NIFTY_PRESETS,
  },
  {
    id: 'inco',
    ticker: 'INCO',
    name: 'Columbia India Consumer ETF',
    shortName: 'INCO',
    badgeSub: '29 · USD ETF',
    kind: 'etf',
    kindLabel: 'ETF',
    defaultLevel: INCO_LEVEL,
    levelStep: 0.01,
    levelMin: 0.01,
    levelMax: 100000,
    levelPrefix: '$',
    levelUnit: '',
    levelUnitTitle: 'Price',
    levelUnitHeader: 'USD',
    levelLocale: 'en-US',
    deltaDecimals: 2,
    shortDeltaDecimals: 2,
    sensDecimals: 3,
    axisDecimals: 2,
    minChartY: 0.25,
    minBarMax: 0.1,
    defaultTargetMove: 1,
    targetStep: 0.25,
    constituentCurrency: '₹',
    constituentLocale: 'en-IN',
    defaultSelected: 'ETERNAL',
    defaultCompare: 'TITAN',
    searchPlaceholder: 'Search symbol or company (e.g. ETERNAL)…',
    addPlaceholder: 'Type symbol to add (e.g. TITAN)…',
    csvPlaceholder: 'Or paste rows: Symbol,Weight,Price (e.g. ETERNAL,7.5,280)',
    snapshotLabel: INCO_SNAPSHOT,
    footerNote:
      'Baseline: INCO (Columbia India Consumer ETF, tracking the Indxx India Consumer Index) close of $65.31 USD (Dec 17, 2026). Underlying Indian equities are priced in INR (USD/INR FX held constant). Weights are approximate and normalized to 100% across 29 core equity holdings from Columbia Threadneedle disclosures — import the official CSV via Edit Data / CSV anytime.',
    csvFilename: 'inco-weights.csv',
    stocks: INCO_STOCKS,
    presets: INCO_PRESETS,
  },
  {
    id: 'msci_india_sc',
    ticker: 'MSCI INDIA SC',
    name: 'MSCI India Small Cap Index',
    shortName: 'MSCI India SC',
    badgeSub: '429 · Index',
    kind: 'index',
    kindLabel: 'index',
    defaultLevel: 3779.54,
    levelStep: 0.05,
    levelMin: 1,
    levelMax: 500000,
    levelPrefix: '',
    levelUnit: 'pts',
    levelUnitTitle: 'Point',
    levelUnitHeader: 'pts',
    levelLocale: 'en-US',
    deltaDecimals: 2,
    shortDeltaDecimals: 2,
    sensDecimals: 3,
    axisDecimals: 1,
    minChartY: 2,
    minBarMax: 0.5,
    defaultTargetMove: 5,
    targetStep: 1,
    constituentCurrency: '₹',
    constituentLocale: 'en-IN',
    defaultSelected: 'GLENMARK',
    defaultCompare: 'SONACOMS',
    searchPlaceholder: 'Search symbol or company (e.g. GLENMARK)…',
    addPlaceholder: 'Type symbol to add (e.g. SONACOMS)…',
    csvPlaceholder: 'Or paste rows: Symbol,Weight,Price (e.g. GLENMARK,1.4,3329)',
    snapshotLabel: SMIN_SNAPSHOT_LABEL,
    footerNote:
      'Baseline: MSCI India Small Cap Index (Net TR, USD) of 3,779.54 (Dec 2026). All 429 equity constituents and weights are proxied from BlackRock iShares SMIN official holdings CSV (Dec 23, 2026; cash/derivatives excluded, normalized to 100%, USD/INR held constant). Customize weights or prices anytime via Edit Data / CSV.',
    csvFilename: 'msci-india-smallcap-weights.csv',
    stocks: SMIN_STOCKS,
    presets: [
      {
        id: 'top5-rally',
        label: 'Top 5 Surge +5%',
        description: 'Top 5 MSCI India Small Cap constituents gain +5%',
        moves: { GLENMARK: 5, SONACOMS: 5, NAVINFLUOR: 5, ATHERENERG: 5, EMBASSY: 5 },
      },
      {
        id: 'pharma-rally',
        label: 'Pharma & Healthcare +4%',
        description: 'Leading small-cap pharma & healthcare names gain +4%',
        moves: { GLENMARK: 4, SAILIFE: 4, ASTERDM: 4, BIOCON: 4, IPCALAB: 4, ACUTAAS: 4 },
      },
      {
        id: 'fin-rally',
        label: 'Small-Cap Financials +4%',
        description: 'Leading small-cap financials & wealth managers gain +4%',
        moves: { MFSL: 4, '360ONE': 4, ANANDRATHI: 4, PIRAMALFIN: 4, MOTILALOFS: 4, PNBHOUSING: 4 },
      },
      {
        id: 'industrials-dip',
        label: 'Industrials Pullback −4%',
        description: 'Key small-cap industrial names drop −4%',
        moves: { DELHIVERY: -4, APARINDS: -4, KEI: -4, BLUESTARCO: -4, CRAFTSMAN: -4 },
      },
      {
        id: 'broad-dip',
        label: 'Broad Dip −2%',
        description: 'Every constituent down −2%',
        all: -2,
      },
    ],
  },
  {
    id: 'nifty_midcap150',
    ticker: 'MIDCAP 150',
    name: 'NIFTY Midcap 150 Index',
    shortName: 'Midcap 150',
    badgeSub: '150 · Index',
    kind: 'index',
    kindLabel: 'index',
    defaultLevel: 22295.55,
    levelStep: 0.05,
    levelMin: 1,
    levelMax: 500000,
    levelPrefix: '',
    levelUnit: 'pts',
    levelUnitTitle: 'Point',
    levelUnitHeader: 'pts',
    levelLocale: 'en-IN',
    deltaDecimals: 2,
    shortDeltaDecimals: 1,
    sensDecimals: 2,
    axisDecimals: 0,
    minChartY: 10,
    minBarMax: 3,
    defaultTargetMove: 50,
    targetStep: 10,
    constituentCurrency: '₹',
    constituentLocale: 'en-IN',
    defaultSelected: 'MCX',
    defaultCompare: 'LAURUSLABS',
    searchPlaceholder: 'Search symbol or company (e.g. MCX)…',
    addPlaceholder: 'Type symbol to add (e.g. PERSISTENT)…',
    csvPlaceholder: 'Or paste rows: Symbol,Weight,Price (e.g. MCX,2.5,3940)',
    snapshotLabel: NIFTY_MIDCAP150_SNAPSHOT_LABEL,
    footerNote:
      'Baseline: NIFTY Midcap 150 Index close of 22,295.55 (Dec 2026) across all 150 official NSE constituents normalized to 100%. Top-10 weights anchored to Dec 2026 NSE factsheet; remaining weights are approximate mcap proxies — customize them anytime via Edit Data / CSV.',
    csvFilename: 'nifty-midcap150-weights.csv',
    stocks: NIFTY_MIDCAP150_STOCKS,
    presets: [
      {
        id: 'top5-rally',
        label: 'Top 5 Surge +4%',
        description: 'Top 5 Midcap 150 constituents gain +4%',
        moves: { MCX: 4, LAURUSLABS: 4, FEDERALBNK: 4, PAYTM: 4, INDHOTEL: 4 },
      },
      {
        id: 'mid-it-rally',
        label: 'Mid-Cap IT +4%',
        description: 'Leading mid-cap IT stocks gain +4%',
        moves: { PERSISTENT: 4, COFORGE: 4, OFSS: 4, HEXT: 4 },
      },
      {
        id: 'mid-fin-rally',
        label: 'Mid-Cap Financials +3%',
        description: 'Key mid-cap banks, exchanges & NBFCs gain +3%',
        moves: { MCX: 3, FEDERALBNK: 3, PAYTM: 3, INDUSINDBK: 3, LICI: 3, ABCAPITAL: 3 },
      },
      {
        id: 'pharma-dip',
        label: 'Healthcare Pullback −3%',
        description: 'Major mid-cap pharma & hospital names dip −3%',
        moves: { LAURUSLABS: -3, MANKIND: -3, AUROPHARMA: -3, LUPIN: -3, GLENMARK: -3, ASTERDM: -3 },
      },
      {
        id: 'broad-dip',
        label: 'Broad Dip −2%',
        description: 'Every constituent down −2%',
        all: -2,
      },
    ],
  },
  {
    id: 'nifty_smallcap250',
    ticker: 'SMALLCAP 250',
    name: 'NIFTY Smallcap 250 Index',
    shortName: 'Smallcap 250',
    badgeSub: '250 · Index',
    kind: 'index',
    kindLabel: 'index',
    defaultLevel: 17874.45,
    levelStep: 0.05,
    levelMin: 1,
    levelMax: 500000,
    levelPrefix: '',
    levelUnit: 'pts',
    levelUnitTitle: 'Point',
    levelUnitHeader: 'pts',
    levelLocale: 'en-IN',
    deltaDecimals: 2,
    shortDeltaDecimals: 1,
    sensDecimals: 2,
    axisDecimals: 0,
    minChartY: 10,
    minBarMax: 2,
    defaultTargetMove: 50,
    targetStep: 10,
    constituentCurrency: '₹',
    constituentLocale: 'en-IN',
    defaultSelected: 'SONACOMS',
    defaultCompare: 'NAVINFLUOR',
    searchPlaceholder: 'Search symbol or company (e.g. SONACOMS)…',
    addPlaceholder: 'Type symbol to add (e.g. DELHIVERY)…',
    csvPlaceholder: 'Or paste rows: Symbol,Weight,Price (e.g. SONACOMS,1.8,974)',
    snapshotLabel: NIFTY_SMALLCAP250_SNAPSHOT_LABEL,
    footerNote:
      'Baseline: NIFTY Smallcap 250 Index close of 17,874.45 (Dec 2026) across all 250 official NSE constituents normalized to 100%. Top-10 weights anchored to Dec 2026 NSE factsheet; remaining weights use SMIN free-float disclosures & mcap proxies — customize anytime via Edit Data / CSV.',
    csvFilename: 'nifty-smallcap250-weights.csv',
    stocks: NIFTY_SMALLCAP250_STOCKS,
    presets: [
      {
        id: 'top5-rally',
        label: 'Top 5 Surge +5%',
        description: 'Top 5 Smallcap 250 constituents gain +5%',
        moves: { SONACOMS: 5, NAVINFLUOR: 5, ATHERENERG: 5, KARURVYSYA: 5, WELCORP: 5 },
      },
      {
        id: 'small-fin-rally',
        label: 'Small-Cap Financials +4%',
        description: 'Key small-cap banks, brokers & AMCs gain +4%',
        moves: { KARURVYSYA: 4, CDSL: 4, IDBI: 4, RBLBANK: 4, ANANDRATHI: 4, PNBHOUSING: 4, ANGELONE: 4, CAMS: 4 },
      },
      {
        id: 'small-health-rally',
        label: 'Pharma & Healthcare +4%',
        description: 'Leading small-cap pharma & diagnostics gain +4%',
        moves: { GLAND: 4, SAILIFE: 4, ACUTAAS: 4, KIMS: 4, NEULANDLAB: 4, WOCKPHARMA: 4, LALPATHLAB: 4 },
      },
      {
        id: 'auto-ev-dip',
        label: 'Auto & EV Pullback −4%',
        description: 'Top small-cap auto & EV component names dip −4%',
        moves: { SONACOMS: -4, ATHERENERG: -4, SANSERA: -4, CRAFTSMAN: -4 },
      },
      {
        id: 'broad-dip',
        label: 'Broad Dip −2%',
        description: 'Every constituent down −2%',
        all: -2,
      },
    ],
  },
];

export const DEFAULT_FUND_ID = 'nifty50';

export function getFundById(id) {
  return FUNDS.find((f) => f.id === id) || FUNDS[0];
}

export function createFundFormatters(fund) {
  const { levelPrefix, levelUnit, levelLocale, deltaDecimals, shortDeltaDecimals, sensDecimals, axisDecimals } =
    fund;

  const formatSignedWithUnit = (value, decimals, includeUnit = true) => {
    const num = Number(value);
    if (!Number.isFinite(num)) return '—';
    const rounded = Object.is(num, -0) || Math.abs(num) < Math.pow(10, -decimals) / 2 ? 0 : num;
    const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '';
    const formatted = formatNumber(Math.abs(rounded), decimals, levelLocale);
    const suffix = includeUnit && levelUnit ? ` ${levelUnit}` : '';
    const prefix = includeUnit ? levelPrefix : '';
    return `${sign}${prefix}${formatted}${suffix}`;
  };

  return {
    fundName: fund.shortName,
    ticker: fund.ticker,
    kindLabel: fund.kindLabel,
    unitLabel: fund.levelUnitHeader,
    minChartY: fund.minChartY,
    minBarMax: fund.minBarMax,
    sectorColors: SECTOR_COLORS,
    formatValue: (v, decimals = 2) => {
      const num = Number(v);
      if (!Number.isFinite(num)) return '—';
      return `${levelPrefix}${formatNumber(num, decimals, levelLocale)}`;
    },
    formatDelta: (v, decimals = deltaDecimals) => formatSignedWithUnit(v, decimals, true),
    formatDeltaBare: (v, decimals = deltaDecimals) =>
      levelPrefix
        ? formatSignedWithUnit(v, decimals, true)
        : formatSigned(v, decimals, '', levelLocale),
    formatDeltaShort: (v) => formatSignedWithUnit(v, shortDeltaDecimals, true),
    formatDeltaShortBare: (v) =>
      levelPrefix
        ? formatSignedWithUnit(v, shortDeltaDecimals, true)
        : formatSigned(v, shortDeltaDecimals, '', levelLocale),
    formatSens: (v) => {
      const num = Number(v);
      if (!Number.isFinite(num)) return '—';
      const formatted = formatNumber(num, sensDecimals, levelLocale);
      return levelUnit ? `${formatted} ${levelUnit}` : `${levelPrefix}${formatted}`;
    },
    formatSensSigned: (v) => formatSignedWithUnit(v, sensDecimals, true),
    formatAxis: (v) => {
      if (v === 0) return levelPrefix ? `${levelPrefix}0` : '0';
      return formatSignedWithUnit(v, axisDecimals, Boolean(levelPrefix));
    },
  };
}
