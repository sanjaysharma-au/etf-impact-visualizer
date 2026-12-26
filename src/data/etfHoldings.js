/**
 * Look-through equity holdings catalog for multi-ETF & ADR portfolio overlap analysis.
 *
 * - NDIA.AX / INDY / NIFTYBEES track the NIFTY 50 (uses live edited fundStates.nifty50).
 * - INCO uses live edited fundStates.inco (29 core holdings).
 * - IIND.AX uses Betashares' official 2026-12-24 IIND_Portfolio_Holdings.csv
 *   (30 equity holdings normalized to 100.00%, cash excluded).
 * - Single-stock NYSE ADRs map 100% to their underlying NSE equity so overlap with
 *   ETFs is captured automatically.
 */

import { DEFAULT_STOCKS as NIFTY_STOCKS } from './nifty50.js';
import { DEFAULT_STOCKS as INCO_STOCKS } from './inco.js';
import { SMIN_SNAPSHOT_LABEL, SMIN_STOCKS } from './sminHoldings.js';
import { INDA_SNAPSHOT_LABEL, INDA_STOCKS } from './indaHoldings.js';
import {
  NIFTY_MIDCAP150_SNAPSHOT_LABEL,
  NIFTY_MIDCAP150_STOCKS,
  NIFTY_NEXT50_SNAPSHOT_LABEL,
  NIFTY_NEXT50_STOCKS,
  NIFTY_SMALLCAP250_SNAPSHOT_LABEL,
  NIFTY_SMALLCAP250_STOCKS,
} from './indiaIndexHoldings.js';

export {
  SMIN_SNAPSHOT_LABEL,
  SMIN_STOCKS,
  INDA_SNAPSHOT_LABEL,
  INDA_STOCKS,
  NIFTY_NEXT50_SNAPSHOT_LABEL,
  NIFTY_NEXT50_STOCKS,
  NIFTY_MIDCAP150_SNAPSHOT_LABEL,
  NIFTY_MIDCAP150_STOCKS,
  NIFTY_SMALLCAP250_SNAPSHOT_LABEL,
  NIFTY_SMALLCAP250_STOCKS,
};

export const IIND_SNAPSHOT_LABEL = 'Dec 24, 2026 · Betashares official CSV (30 equities)';

export const IIND_STOCKS = [
  { symbol: 'TCS', name: 'Tata Consultancy Services Ltd.', sector: 'Information Technology', weight: 4.60, price: 3820 },
  { symbol: 'HINDUNILVR', name: 'Hindustan Unilever Ltd.', sector: 'FMCG', weight: 4.55, price: 2420 },
  { symbol: 'M&M', name: 'Mahindra & Mahindra Ltd.', sector: 'Automobile', weight: 4.52, price: 3180 },
  { symbol: 'PERSISTENT', name: 'Persistent Systems Ltd.', sector: 'Information Technology', weight: 4.34, price: 5650 },
  { symbol: 'INFY', name: 'Infosys Ltd.', sector: 'Information Technology', weight: 4.13, price: 1840 },
  { symbol: 'BSE', name: 'BSE Ltd.', sector: 'Financial Services', weight: 4.09, price: 2840 },
  { symbol: 'BAJFINANCE', name: 'Bajaj Finance Ltd.', sector: 'Financial Services', weight: 4.05, price: 960 },
  { symbol: 'ICICIBANK', name: 'ICICI Bank Ltd.', sector: 'Financial Services', weight: 3.95, price: 1360 },
  { symbol: 'SUNPHARMA', name: 'Sun Pharmaceutical Industries Ltd.', sector: 'Healthcare', weight: 3.81, price: 1820 },
  { symbol: 'DIXON', name: 'Dixon Technologies India Ltd.', sector: 'Consumer & Retail', weight: 3.59, price: 15200 },
  { symbol: 'TITAN', name: 'Titan Company Ltd.', sector: 'Consumer & Retail', weight: 3.47, price: 3560 },
  { symbol: 'PIDILITIND', name: 'Pidilite Industries Ltd.', sector: 'Materials', weight: 3.44, price: 2950 },
  { symbol: 'BAJAJ-AUTO', name: 'Bajaj Auto Ltd.', sector: 'Automobile', weight: 3.44, price: 8950 },
  { symbol: 'HAL', name: 'Hindustan Aeronautics Ltd.', sector: 'Capital Goods', weight: 3.39, price: 4350 },
  { symbol: 'RELIANCE', name: 'Reliance Industries Ltd.', sector: 'Oil, Gas & Fuels', weight: 3.34, price: 1310 },
  { symbol: 'HEROMOTOCO', name: 'Hero MotoCorp Ltd.', sector: 'Automobile', weight: 3.32, price: 5235 },
  { symbol: 'GVT&D', name: 'GE Vernova T&D India Ltd.', sector: 'Capital Goods', weight: 3.24, price: 2100 },
  { symbol: 'EICHERMOT', name: 'Eicher Motors Ltd.', sector: 'Automobile', weight: 3.16, price: 5420 },
  { symbol: 'NTPC', name: 'NTPC Ltd.', sector: 'Power & Utilities', weight: 3.14, price: 385 },
  { symbol: 'TVSMOTOR', name: 'TVS Motor Company Ltd.', sector: 'Automobile', weight: 3.08, price: 4350 },
  { symbol: 'SBIN', name: 'State Bank of India', sector: 'Financial Services', weight: 3.00, price: 890 },
  { symbol: 'LT', name: 'Larsen & Toubro Ltd.', sector: 'Construction', weight: 2.94, price: 3740 },
  { symbol: 'BEL', name: 'Bharat Electronics Ltd.', sector: 'Capital Goods', weight: 2.84, price: 345 },
  { symbol: 'BHARTIARTL', name: 'Bharti Airtel Ltd.', sector: 'Telecommunication', weight: 2.63, price: 1720 },
  { symbol: 'CUMMINSIND', name: 'Cummins India Ltd.', sector: 'Capital Goods', weight: 2.60, price: 3420 },
  { symbol: 'AXISBANK', name: 'Axis Bank Ltd.', sector: 'Financial Services', weight: 2.46, price: 1215 },
  { symbol: 'HCLTECH', name: 'HCL Technologies Ltd.', sector: 'Information Technology', weight: 2.46, price: 1690 },
  { symbol: 'ITC', name: 'ITC Ltd.', sector: 'FMCG', weight: 2.25, price: 470 },
  { symbol: 'SUZLON', name: 'Suzlon Energy Ltd.', sector: 'Capital Goods', weight: 2.09, price: 62 },
  { symbol: 'NESTLEIND', name: 'Nestle India Ltd.', sector: 'FMCG', weight: 2.08, price: 2310 },
];

export const EPI_STOCKS = [
  { symbol: 'RELIANCE', name: 'Reliance Industries Ltd.', sector: 'Oil, Gas & Fuels', weight: 6.40, price: 1310 },
  { symbol: 'ICICIBANK', name: 'ICICI Bank Ltd.', sector: 'Financial Services', weight: 6.20, price: 1360 },
  { symbol: 'HDFCBANK', name: 'HDFC Bank Ltd.', sector: 'Financial Services', weight: 5.10, price: 1785 },
  { symbol: 'SBIN', name: 'State Bank of India', sector: 'Financial Services', weight: 3.20, price: 890 },
  { symbol: 'INFY', name: 'Infosys Ltd.', sector: 'Information Technology', weight: 2.70, price: 1840 },
  { symbol: 'COALINDIA', name: 'Coal India Ltd.', sector: 'Metals & Mining', weight: 2.40, price: 415 },
  { symbol: 'ONGC', name: 'Oil & Natural Gas Corp. Ltd.', sector: 'Oil, Gas & Fuels', weight: 2.30, price: 260 },
  { symbol: 'HINDALCO', name: 'Hindalco Industries Ltd.', sector: 'Metals & Mining', weight: 2.20, price: 650 },
  { symbol: 'NTPC', name: 'NTPC Ltd.', sector: 'Power & Utilities', weight: 2.00, price: 385 },
  { symbol: 'POWERGRID', name: 'Power Grid Corp. of India Ltd.', sector: 'Power & Utilities', weight: 1.90, price: 315 },
  { symbol: 'OTHER_EPI', name: 'Other WisdomTree India Earnings (~490 stocks)', sector: 'Broad Market (Other)', weight: 65.60, price: 1 },
];

export const NDQ_STOCKS = [
  { symbol: 'AAPL', name: 'Apple Inc.', sector: 'Information Technology', weight: 7.52, price: 230 },
  { symbol: 'MSFT', name: 'Microsoft Corp.', sector: 'Information Technology', weight: 5.19, price: 420 },
  { symbol: 'NVDA', name: 'NVIDIA Corp.', sector: 'Information Technology', weight: 5.12, price: 140 },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', sector: 'Communication Services', weight: 5.00, price: 185 },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', sector: 'Consumer & Retail', weight: 4.44, price: 215 },
  { symbol: 'AVGO', name: 'Broadcom Inc.', sector: 'Information Technology', weight: 4.25, price: 225 },
  { symbol: 'META', name: 'Meta Platforms Inc.', sector: 'Communication Services', weight: 3.65, price: 600 },
  { symbol: 'TSLA', name: 'Tesla Inc.', sector: 'Automobile', weight: 3.48, price: 340 },
  { symbol: 'MU', name: 'Micron Technology Inc.', sector: 'Information Technology', weight: 3.45, price: 105 },
  { symbol: 'AMD', name: 'Advanced Micro Devices Inc.', sector: 'Information Technology', weight: 3.45, price: 140 },
  { symbol: 'WMT', name: 'Walmart Inc.', sector: 'Consumer & Retail', weight: 3.01, price: 92 },
  { symbol: 'CSCO', name: 'Cisco Systems Inc.', sector: 'Information Technology', weight: 2.27, price: 59 },
  { symbol: 'OTHER_NDQ', name: 'Other NASDAQ-100', sector: 'Broad Market (Other)', weight: 49.17, price: 1 },
];

export const VAS_STOCKS = [
  { symbol: 'BHP', name: 'BHP Group Ltd.', sector: 'Materials', weight: 11.01, price: 40 },
  { symbol: 'CBA', name: 'Commonwealth Bank of Australia', sector: 'Financial Services', weight: 9.92, price: 155 },
  { symbol: 'WBC', name: 'Westpac Banking Corp.', sector: 'Financial Services', weight: 4.28, price: 33 },
  { symbol: 'ANZ', name: 'ANZ Group Holdings Ltd.', sector: 'Financial Services', weight: 4.24, price: 30 },
  { symbol: 'NAB', name: 'National Australia Bank Ltd.', sector: 'Financial Services', weight: 4.13, price: 38 },
  { symbol: 'CSL', name: 'CSL Ltd.', sector: 'Healthcare', weight: 3.54, price: 280 },
  { symbol: 'WES', name: 'Wesfarmers Ltd.', sector: 'Consumer & Retail', weight: 3.15, price: 73 },
  { symbol: 'MQG', name: 'Macquarie Group Ltd.', sector: 'Financial Services', weight: 3.11, price: 225 },
  { symbol: 'WDS', name: 'Woodside Energy Group Ltd.', sector: 'Oil, Gas & Fuels', weight: 2.32, price: 25 },
  { symbol: 'TLS', name: 'Telstra Group Ltd.', sector: 'Telecommunication', weight: 2.16, price: 4 },
  { symbol: 'GMG', name: 'Goodman Group', sector: 'Real Estate', weight: 2.16, price: 36 },
  { symbol: 'RIO', name: 'Rio Tinto Ltd.', sector: 'Materials', weight: 1.94, price: 118 },
  { symbol: 'TCL', name: 'Transurban Group', sector: 'Industrials', weight: 1.75, price: 13 },
  { symbol: 'WOW', name: 'Woolworths Group Ltd.', sector: 'FMCG', weight: 1.65, price: 31 },
  { symbol: 'QBE', name: 'QBE Insurance Group Ltd.', sector: 'Financial Services', weight: 1.59, price: 19 },
  { symbol: 'OTHER_ASX', name: 'Other ASX 200', sector: 'Broad Market (Other)', weight: 43.05, price: 1 },
];

export const SPY_STOCKS = [
  { symbol: 'NVDA', name: 'NVIDIA Corp.', sector: 'Information Technology', weight: 6.60, price: 140 },
  { symbol: 'AAPL', name: 'Apple Inc.', sector: 'Information Technology', weight: 6.50, price: 230 },
  { symbol: 'MSFT', name: 'Microsoft Corp.', sector: 'Information Technology', weight: 5.80, price: 420 },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', sector: 'Consumer & Retail', weight: 3.80, price: 215 },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', sector: 'Communication Services', weight: 3.70, price: 185 },
  { symbol: 'META', name: 'Meta Platforms Inc.', sector: 'Communication Services', weight: 2.60, price: 600 },
  { symbol: 'AVGO', name: 'Broadcom Inc.', sector: 'Information Technology', weight: 2.20, price: 225 },
  { symbol: 'TSLA', name: 'Tesla Inc.', sector: 'Automobile', weight: 2.10, price: 340 },
  { symbol: 'BRK.B', name: 'Berkshire Hathaway Inc.', sector: 'Financial Services', weight: 1.70, price: 460 },
  { symbol: 'JPM', name: 'JPMorgan Chase & Co.', sector: 'Financial Services', weight: 1.50, price: 245 },
  { symbol: 'OTHER_SP500', name: 'Other S&P 500 (~490 stocks)', sector: 'Broad Market (Other)', weight: 63.50, price: 1 },
];

export const PORTFOLIO_FUNDS = [
  {
    id: 'NDIA',
    ticker: 'NDIA.AX',
    name: 'Global X India Nifty 50 ETF',
    exchange: 'ASX',
    currency: 'AUD',
    merPct: 0.69,
    color: '#2563eb',
    kind: 'etf',
    snapshotNote: 'Tracks NIFTY 50 (50 stocks)',
    getHoldings: (fundStates) => fundStates?.nifty50?.stocks || NIFTY_STOCKS,
  },
  {
    id: 'INCO',
    ticker: 'INCO',
    name: 'Columbia India Consumer ETF',
    exchange: 'NYSE Arca',
    currency: 'USD',
    merPct: 0.75,
    color: '#7c3aed',
    kind: 'etf',
    snapshotNote: 'Indxx India Consumer (29 core stocks)',
    getHoldings: (fundStates) => fundStates?.inco?.stocks || INCO_STOCKS,
  },
  {
    id: 'IIND',
    ticker: 'IIND.AX',
    name: 'Betashares India Quality ETF',
    exchange: 'ASX',
    currency: 'AUD',
    merPct: 0.80,
    color: '#059669',
    kind: 'etf',
    snapshotNote: IIND_SNAPSHOT_LABEL,
    getHoldings: () => IIND_STOCKS,
  },
  {
    id: 'INDY',
    ticker: 'INDY',
    name: 'iShares India 50 ETF',
    exchange: 'NASDAQ',
    currency: 'USD',
    merPct: 0.65,
    color: '#0891b2',
    kind: 'etf',
    snapshotNote: 'Tracks NIFTY 50 (50 stocks)',
    getHoldings: (fundStates) => fundStates?.nifty50?.stocks || NIFTY_STOCKS,
  },
  {
    id: 'SMIN',
    ticker: 'SMIN',
    name: 'iShares MSCI India Small-Cap ETF',
    exchange: 'Cboe BZX',
    currency: 'USD',
    merPct: 0.74,
    color: '#be123c',
    kind: 'etf',
    snapshotNote: SMIN_SNAPSHOT_LABEL,
    getHoldings: () => SMIN_STOCKS,
  },
  {
    id: 'EPI',
    ticker: 'EPI',
    name: 'WisdomTree India Earnings Fund',
    exchange: 'NYSE Arca',
    currency: 'USD',
    merPct: 0.84,
    color: '#b45309',
    kind: 'etf',
    snapshotNote: 'India Earnings (top 10 + residual)',
    getHoldings: () => EPI_STOCKS,
  },
  {
    id: 'NIFTYBEES',
    ticker: 'NIFTYBEES',
    name: 'Nippon India ETF Nifty 50 BeES',
    exchange: 'NSE',
    currency: 'INR',
    merPct: 0.04,
    color: '#d97706',
    kind: 'etf',
    snapshotNote: 'Tracks NIFTY 50 (50 stocks)',
    getHoldings: (fundStates) => fundStates?.nifty50?.stocks || NIFTY_STOCKS,
  },
  {
    id: 'INDA',
    ticker: 'INDA',
    name: 'iShares MSCI India ETF',
    exchange: 'Cboe BZX',
    currency: 'USD',
    merPct: 0.65,
    color: '#0284c7',
    kind: 'etf',
    snapshotNote: INDA_SNAPSHOT_LABEL,
    getHoldings: () => INDA_STOCKS,
  },
  {
    id: 'VAS',
    ticker: 'VAS.AX',
    name: 'Vanguard Australian Shares ETF',
    exchange: 'ASX',
    currency: 'AUD',
    merPct: 0.07,
    color: '#15803d',
    kind: 'etf',
    snapshotNote: 'ASX 200/300 (top 15 + residual)',
    getHoldings: () => VAS_STOCKS,
  },
  {
    id: 'NDQ',
    ticker: 'NDQ.AX',
    name: 'Betashares Nasdaq 100 ETF',
    exchange: 'ASX',
    currency: 'AUD',
    merPct: 0.48,
    color: '#9333ea',
    kind: 'etf',
    snapshotNote: 'Dec 24, 2026 · Betashares CSV (top 12 + residual)',
    getHoldings: () => NDQ_STOCKS,
  },
  {
    id: 'SPY',
    ticker: 'SPY',
    name: 'SPDR S&P 500 ETF Trust',
    exchange: 'NYSE Arca',
    currency: 'USD',
    merPct: 0.09,
    color: '#0f766e',
    kind: 'etf',
    snapshotNote: 'S&P 500 (top 10 + residual)',
    getHoldings: () => SPY_STOCKS,
  },
  {
    id: 'QQQ',
    ticker: 'QQQ',
    name: 'Invesco QQQ Trust (NASDAQ-100)',
    exchange: 'NASDAQ',
    currency: 'USD',
    merPct: 0.20,
    color: '#6366f1',
    kind: 'etf',
    snapshotNote: 'Tracks NASDAQ-100 (top 12 + residual)',
    getHoldings: () => NDQ_STOCKS,
  },
  {
    id: 'HDB',
    ticker: 'HDB (ADR)',
    name: 'HDFC Bank Ltd. (NYSE ADR)',
    exchange: 'NYSE',
    currency: 'USD',
    merPct: 0,
    color: '#dc2626',
    kind: 'adr',
    snapshotNote: '100% HDFCBANK (1 ADR = 3 NSE shares)',
    getHoldings: () => [
      { symbol: 'HDFCBANK', name: 'HDFC Bank Ltd.', sector: 'Financial Services', weight: 100, price: 1785 },
    ],
  },
  {
    id: 'IBN',
    ticker: 'IBN (ADR)',
    name: 'ICICI Bank Ltd. (NYSE ADR)',
    exchange: 'NYSE',
    currency: 'USD',
    merPct: 0,
    color: '#ea580c',
    kind: 'adr',
    snapshotNote: '100% ICICIBANK (1 ADR = 2 NSE shares)',
    getHoldings: () => [
      { symbol: 'ICICIBANK', name: 'ICICI Bank Ltd.', sector: 'Financial Services', weight: 100, price: 1360 },
    ],
  },
  {
    id: 'RDY',
    ticker: 'RDY (ADR)',
    name: "Dr. Reddy's Laboratories Ltd. (NYSE ADR)",
    exchange: 'NYSE',
    currency: 'USD',
    merPct: 0,
    color: '#db2777',
    kind: 'adr',
    snapshotNote: '100% DRREDDY (1 ADR = 1 NSE share)',
    getHoldings: () => [
      { symbol: 'DRREDDY', name: "Dr. Reddy's Laboratories Ltd.", sector: 'Healthcare', weight: 100, price: 1290 },
    ],
  },
  {
    id: 'INFY_ADR',
    ticker: 'INFY (ADR)',
    name: 'Infosys Ltd. (NYSE ADR)',
    exchange: 'NYSE',
    currency: 'USD',
    merPct: 0,
    color: '#4f46e5',
    kind: 'adr',
    snapshotNote: '100% INFY (1 ADR = 1 NSE share)',
    getHoldings: () => [
      { symbol: 'INFY', name: 'Infosys Ltd.', sector: 'Information Technology', weight: 100, price: 1840 },
    ],
  },
  {
    id: 'NIFTY50_IDX',
    ticker: 'NIFTY 50',
    name: 'NIFTY 50 Index',
    exchange: 'NSE',
    currency: 'INR',
    merPct: 0,
    color: '#1d4ed8',
    kind: 'index',
    snapshotNote: 'NSE Large-Cap Index (50 stocks)',
    getHoldings: (fundStates) => fundStates?.nifty50?.stocks || NIFTY_STOCKS,
  },
  {
    id: 'NIFTY_NEXT50',
    ticker: 'NEXT 50',
    name: 'NIFTY Next 50 Index',
    exchange: 'NSE',
    currency: 'INR',
    merPct: 0,
    color: '#0d9488',
    kind: 'index',
    snapshotNote: NIFTY_NEXT50_SNAPSHOT_LABEL,
    getHoldings: () => NIFTY_NEXT50_STOCKS,
  },
  {
    id: 'NIFTY_MIDCAP150',
    ticker: 'MIDCAP 150',
    name: 'NIFTY Midcap 150 Index',
    exchange: 'NSE',
    currency: 'INR',
    merPct: 0,
    color: '#0284c7',
    kind: 'index',
    snapshotNote: NIFTY_MIDCAP150_SNAPSHOT_LABEL,
    getHoldings: (fundStates) => fundStates?.nifty_midcap150?.stocks || NIFTY_MIDCAP150_STOCKS,
  },
  {
    id: 'NIFTY_SMALLCAP250',
    ticker: 'SMALLCAP 250',
    name: 'NIFTY Smallcap 250 Index',
    exchange: 'NSE',
    currency: 'INR',
    merPct: 0,
    color: '#c2410c',
    kind: 'index',
    snapshotNote: NIFTY_SMALLCAP250_SNAPSHOT_LABEL,
    getHoldings: (fundStates) => fundStates?.nifty_smallcap250?.stocks || NIFTY_SMALLCAP250_STOCKS,
  },
  {
    id: 'MSCI_INDIA_SC',
    ticker: 'MSCI INDIA SC',
    name: 'MSCI India Small Cap Index',
    exchange: 'MSCI',
    currency: 'USD',
    merPct: 0,
    color: '#9333ea',
    kind: 'index',
    snapshotNote: 'MSCI Small-Cap Index (429 equities · SMIN proxy)',
    getHoldings: (fundStates) => fundStates?.msci_india_sc?.stocks || SMIN_STOCKS,
  },
];

export const QUICK_OVERLAP_IDS = [
  'NDIA',
  'INCO',
  'IIND',
  'INDY',
  'SMIN',
  'INDA',
  'NIFTY_MIDCAP150',
  'NIFTY_SMALLCAP250',
  'MSCI_INDIA_SC',
  'NIFTY_NEXT50',
  'VAS',
  'NDQ',
  'SPY',
  'HDB',
  'IBN',
];

const STOCK_PALETTE = [
  '#2563eb',
  '#7c3aed',
  '#059669',
  '#d97706',
  '#dc2626',
  '#0891b2',
  '#db2777',
  '#4f46e5',
  '#0f766e',
  '#ea580c',
  '#15803d',
  '#6d28d9',
];

function deterministicColor(symbol) {
  let hash = 0;
  for (let i = 0; i < symbol.length; i += 1) {
    hash = (hash * 31 + symbol.charCodeAt(i)) >>> 0;
  }
  return STOCK_PALETTE[hash % STOCK_PALETTE.length];
}

const YAHOO_EXCHANGE_SUFFIX_RE = /\.(NS|BO|AX|TO|L|HK|SI|DE|PA|SW|KS|TW|SS|SZ)$/;

export function normalizeYahooHoldingSymbol(rawSymbol) {
  const sym = String(rawSymbol || '').trim().toUpperCase().replace(YAHOO_EXCHANGE_SUFFIX_RE, '');
  return sym === 'TATAMOTORS' ? 'TMPV' : sym;
}

export function buildResolvedInstrumentEntry(payload, fallbackId = '') {
  const id = String(fallbackId || payload?.id || '').trim().toUpperCase();
  const holdings =
    Array.isArray(payload?.holdings) && payload.holdings.length
      ? payload.holdings
      : [{ symbol: id, name: payload?.name || id, sector: 'Custom / Direct', weight: 100, price: 1 }];
  return {
    id,
    ticker: payload?.ticker || id,
    name: payload?.name || id,
    exchange: payload?.exchange || 'Market',
    currency: payload?.currency || 'USD',
    merPct: Number(payload?.merPct) || 0,
    color: deterministicColor(id),
    kind: payload?.kind || 'stock',
    snapshotNote: payload?.snapshotNote || `Direct holding · 100% ${id}`,
    getHoldings: () => holdings,
  };
}

export function createCustomHoldingEntry(rawSymbol) {
  const sym = String(rawSymbol || '').trim().toUpperCase().slice(0, 16);
  const canonical = sym === 'TATAMOTORS' ? 'TMPV' : sym;
  return {
    id: canonical,
    ticker: canonical,
    name: `${canonical} (Custom Holding)`,
    exchange: 'Custom',
    currency: canonical.endsWith('.AX') ? 'AUD' : 'USD',
    merPct: 0,
    color: deterministicColor(canonical),
    kind: 'custom',
    snapshotNote: `Direct holding · 100% ${canonical}`,
    getHoldings: () => [
      { symbol: canonical, name: canonical, sector: 'Custom / Direct', weight: 100, price: 1 },
    ],
  };
}

export function buildOverlapInstrumentCatalog(fundStates = null, customItems = []) {
  const catalog = [];
  const seenIds = new Set();

  // 1. Curated ETFs & ADRs take highest priority
  for (const fund of PORTFOLIO_FUNDS) {
    if (seenIds.has(fund.id)) continue;
    seenIds.add(fund.id);
    catalog.push(fund);
  }

  // 2. Direct India stocks (NSE · INR) across ETFs & NSE indexes
  const indiaSources = [
    ...(fundStates?.nifty50?.stocks || NIFTY_STOCKS),
    ...(fundStates?.inco?.stocks || INCO_STOCKS),
    ...IIND_STOCKS,
    ...SMIN_STOCKS,
    ...INDA_STOCKS,
    ...NIFTY_NEXT50_STOCKS,
    ...NIFTY_MIDCAP150_STOCKS,
    ...NIFTY_SMALLCAP250_STOCKS,
  ];
  for (const s of indiaSources) {
    const raw = String(s?.symbol || '').trim().toUpperCase();
    if (!raw || raw.startsWith('OTHER_')) continue;
    const sym = raw === 'TATAMOTORS' ? 'TMPV' : raw;
    if (seenIds.has(sym)) continue;
    seenIds.add(sym);
    const name = s.name || sym;
    const sector = s.sector || 'Other';
    const price = Number(s.price) > 0 ? Number(s.price) : 1;
    catalog.push({
      id: sym,
      ticker: sym,
      name,
      exchange: 'NSE',
      currency: 'INR',
      merPct: 0,
      color: deterministicColor(sym),
      kind: 'stock',
      region: 'india',
      snapshotNote: `Direct stock · 100% ${sym}`,
      getHoldings: () => [{ symbol: sym, name, sector, weight: 100, price }],
    });
  }

  // 3. Direct Global stocks (US / ASX) from NDQ, VAS, SPY
  const globalSources = [
    { stocks: NDQ_STOCKS, exchange: 'NASDAQ', currency: 'USD' },
    { stocks: SPY_STOCKS, exchange: 'NYSE / NASDAQ', currency: 'USD' },
    { stocks: VAS_STOCKS, exchange: 'ASX', currency: 'AUD' },
  ];
  for (const src of globalSources) {
    for (const s of src.stocks) {
      const sym = String(s?.symbol || '').trim().toUpperCase();
      if (!sym || sym.startsWith('OTHER_') || seenIds.has(sym)) continue;
      seenIds.add(sym);
      const name = s.name || sym;
      const sector = s.sector || 'Other';
      const price = Number(s.price) > 0 ? Number(s.price) : 1;
      catalog.push({
        id: sym,
        ticker: sym,
        name,
        exchange: src.exchange,
        currency: src.currency,
        merPct: 0,
        color: deterministicColor(sym),
        kind: 'stock',
        region: 'global',
        snapshotNote: `Direct stock · 100% ${sym}`,
        getHoldings: () => [{ symbol: sym, name, sector, weight: 100, price }],
      });
    }
  }

  // 4. User-added custom tickers
  for (const item of customItems || []) {
    if (!item?.id || seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    catalog.push(item);
  }

  return catalog;
}

export const PORTFOLIO_PRESETS = [
  {
    id: 'ndia-inco',
    label: 'NDIA + INCO (60/40)',
    allocations: [
      { fundId: 'NDIA', amount: 60 },
      { fundId: 'INCO', amount: 40 },
    ],
  },
  {
    id: 'ndia-iind',
    label: 'NDIA + IIND (60/40)',
    allocations: [
      { fundId: 'NDIA', amount: 60 },
      { fundId: 'IIND', amount: 40 },
    ],
  },
  {
    id: 'three-etf',
    label: 'NDIA + INCO + IIND',
    allocations: [
      { fundId: 'NDIA', amount: 50 },
      { fundId: 'INCO', amount: 25 },
      { fundId: 'IIND', amount: 25 },
    ],
  },
  {
    id: 'ndia-adrs',
    label: 'NDIA + HDB + IBN',
    allocations: [
      { fundId: 'NDIA', amount: 70 },
      { fundId: 'HDB', amount: 15 },
      { fundId: 'IBN', amount: 15 },
    ],
  },
  {
    id: 'smin-smallcap250',
    label: 'SMIN vs Smallcap 250',
    allocations: [
      { fundId: 'SMIN', amount: 50 },
      { fundId: 'NIFTY_SMALLCAP250', amount: 50 },
    ],
  },
  {
    id: 'msci-sc-smallcap250',
    label: 'MSCI SC vs Smallcap 250',
    allocations: [
      { fundId: 'MSCI_INDIA_SC', amount: 50 },
      { fundId: 'NIFTY_SMALLCAP250', amount: 50 },
    ],
  },
  {
    id: 'iind-midcap150',
    label: 'IIND vs Midcap 150',
    allocations: [
      { fundId: 'IIND', amount: 50 },
      { fundId: 'NIFTY_MIDCAP150', amount: 50 },
    ],
  },
];
