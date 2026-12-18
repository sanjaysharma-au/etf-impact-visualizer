/**
 * NIFTY 50 baseline snapshot (December 2026, post-September 2026 NSE rebalance).
 * - Baseline index close: 25,660.25 (Dec 17, 2026).
 * - Weights are approximate free-float percentages summing to 100.00%, anchored
 *   to late-2026 NSE top-10 weights and sector distribution.
 * - Reference prices (INR) are illustrative and editable directly in the UI.
 */

export const DEFAULT_INDEX_LEVEL = 25660.25;
export const SNAPSHOT_LABEL = 'Dec 17, 2026 close · approx. weights';

export const SECTOR_COLORS = {
  'Financial Services': '#2563eb',
  'Oil, Gas & Fuels': '#d97706',
  'Information Technology': '#7c3aed',
  'Telecommunication': '#0891b2',
  'Automobile': '#0d9488',
  'FMCG': '#16a34a',
  'Construction': '#ea580c',
  'Healthcare': '#db2777',
  'Metals & Mining': '#475569',
  'Consumer & Retail': '#e11d48',
  'Power & Utilities': '#ca8a04',
  'Capital Goods': '#4f46e5',
  'Services & Infra': '#0284c7',
  'Materials': '#65a30d',
};

export const DEFAULT_STOCKS = [
  { symbol: 'HDFCBANK', name: 'HDFC Bank Ltd.', sector: 'Financial Services', weight: 11.09, price: 1785 },
  { symbol: 'ICICIBANK', name: 'ICICI Bank Ltd.', sector: 'Financial Services', weight: 9.99, price: 1360 },
  { symbol: 'RELIANCE', name: 'Reliance Industries Ltd.', sector: 'Oil, Gas & Fuels', weight: 7.65, price: 1310 },
  { symbol: 'BHARTIARTL', name: 'Bharti Airtel Ltd.', sector: 'Telecommunication', weight: 5.40, price: 1720 },
  { symbol: 'LT', name: 'Larsen & Toubro Ltd.', sector: 'Construction', weight: 4.07, price: 3740 },
  { symbol: 'SBIN', name: 'State Bank of India', sector: 'Financial Services', weight: 3.98, price: 890 },
  { symbol: 'INFY', name: 'Infosys Ltd.', sector: 'Information Technology', weight: 3.46, price: 1840 },
  { symbol: 'AXISBANK', name: 'Axis Bank Ltd.', sector: 'Financial Services', weight: 3.31, price: 1215 },
  { symbol: 'KOTAKBANK', name: 'Kotak Mahindra Bank Ltd.', sector: 'Financial Services', weight: 3.12, price: 2040 },
  { symbol: 'M&M', name: 'Mahindra & Mahindra Ltd.', sector: 'Automobile', weight: 2.59, price: 3180 },
  { symbol: 'ITC', name: 'ITC Ltd.', sector: 'FMCG', weight: 2.48, price: 470 },
  { symbol: 'BAJFINANCE', name: 'Bajaj Finance Ltd.', sector: 'Financial Services', weight: 2.38, price: 960 },
  { symbol: 'TCS', name: 'Tata Consultancy Services Ltd.', sector: 'Information Technology', weight: 2.32, price: 3820 },
  { symbol: 'SUNPHARMA', name: 'Sun Pharmaceutical Industries Ltd.', sector: 'Healthcare', weight: 1.72, price: 1820 },
  { symbol: 'MARUTI', name: 'Maruti Suzuki India Ltd.', sector: 'Automobile', weight: 1.68, price: 13450 },
  { symbol: 'HINDUNILVR', name: 'Hindustan Unilever Ltd.', sector: 'FMCG', weight: 1.62, price: 2420 },
  { symbol: 'NTPC', name: 'NTPC Ltd.', sector: 'Power & Utilities', weight: 1.54, price: 385 },
  { symbol: 'ETERNAL', name: 'Eternal Ltd.', sector: 'Consumer & Retail', weight: 1.38, price: 275 },
  { symbol: 'BEL', name: 'Bharat Electronics Ltd.', sector: 'Capital Goods', weight: 1.34, price: 345 },
  { symbol: 'HCLTECH', name: 'HCL Technologies Ltd.', sector: 'Information Technology', weight: 1.42, price: 1690 },
  { symbol: 'ULTRACEMCO', name: 'UltraTech Cement Ltd.', sector: 'Materials', weight: 1.38, price: 12150 },
  { symbol: 'TITAN', name: 'Titan Company Ltd.', sector: 'Consumer & Retail', weight: 1.34, price: 3560 },
  { symbol: 'INDIGO', name: 'InterGlobe Aviation Ltd.', sector: 'Services & Infra', weight: 1.32, price: 5480 },
  { symbol: 'BAJAJFINSV', name: 'Bajaj Finserv Ltd.', sector: 'Financial Services', weight: 1.24, price: 1980 },
  { symbol: 'TATASTEEL', name: 'Tata Steel Ltd.', sector: 'Metals & Mining', weight: 1.22, price: 162 },
  { symbol: 'POWERGRID', name: 'Power Grid Corp. of India Ltd.', sector: 'Power & Utilities', weight: 1.18, price: 325 },
  { symbol: 'BSE', name: 'BSE Ltd.', sector: 'Financial Services', weight: 1.06, price: 2840 },
  { symbol: 'SHRIRAMFIN', name: 'Shriram Finance Ltd.', sector: 'Financial Services', weight: 1.12, price: 690 },
  { symbol: 'ONGC', name: 'Oil & Natural Gas Corp. Ltd.', sector: 'Oil, Gas & Fuels', weight: 1.08, price: 268 },
  { symbol: 'HINDALCO', name: 'Hindalco Industries Ltd.', sector: 'Metals & Mining', weight: 1.06, price: 710 },
  { symbol: 'TRENT', name: 'Trent Ltd.', sector: 'Consumer & Retail', weight: 0.94, price: 5620 },
  { symbol: 'JSWSTEEL', name: 'JSW Steel Ltd.', sector: 'Metals & Mining', weight: 0.98, price: 1040 },
  { symbol: 'COALINDIA', name: 'Coal India Ltd.', sector: 'Oil, Gas & Fuels', weight: 0.96, price: 425 },
  { symbol: 'ADANIPORTS', name: 'Adani Ports & SEZ Ltd.', sector: 'Services & Infra', weight: 0.94, price: 1380 },
  { symbol: 'GRASIM', name: 'Grasim Industries Ltd.', sector: 'Materials', weight: 0.92, price: 2740 },
  { symbol: 'SBILIFE', name: 'SBI Life Insurance Co. Ltd.', sector: 'Financial Services', weight: 0.88, price: 1760 },
  { symbol: 'TATAMOTORS', name: 'Tata Motors Ltd.', sector: 'Automobile', weight: 0.86, price: 740 },
  { symbol: 'TECHM', name: 'Tech Mahindra Ltd.', sector: 'Information Technology', weight: 0.84, price: 1580 },
  { symbol: 'EICHERMOT', name: 'Eicher Motors Ltd.', sector: 'Automobile', weight: 0.82, price: 5420 },
  { symbol: 'BAJAJ-AUTO', name: 'Bajaj Auto Ltd.', sector: 'Automobile', weight: 0.80, price: 8950 },
  { symbol: 'JIOFIN', name: 'Jio Financial Services Ltd.', sector: 'Financial Services', weight: 0.68, price: 315 },
  { symbol: 'HDFCLIFE', name: 'HDFC Life Insurance Co. Ltd.', sector: 'Financial Services', weight: 0.76, price: 735 },
  { symbol: 'ASIANPAINT', name: 'Asian Paints Ltd.', sector: 'Consumer & Retail', weight: 0.74, price: 2480 },
  { symbol: 'CIPLA', name: 'Cipla Ltd.', sector: 'Healthcare', weight: 0.72, price: 1540 },
  { symbol: 'NESTLEIND', name: 'Nestle India Ltd.', sector: 'FMCG', weight: 0.70, price: 2310 },
  { symbol: 'APOLLOHOSP', name: 'Apollo Hospitals Enterprise Ltd.', sector: 'Healthcare', weight: 0.68, price: 7180 },
  { symbol: 'MAXHEALTH', name: 'Max Healthcare Institute Ltd.', sector: 'Healthcare', weight: 0.56, price: 1180 },
  { symbol: 'DRREDDY', name: "Dr. Reddy's Laboratories Ltd.", sector: 'Healthcare', weight: 0.54, price: 1290 },
  { symbol: 'TATACONSUM', name: 'Tata Consumer Products Ltd.', sector: 'FMCG', weight: 0.50, price: 1120 },
  { symbol: 'ADANIENT', name: 'Adani Enterprises Ltd.', sector: 'Metals & Mining', weight: 0.64, price: 2560 },
];

export const SCENARIO_PRESETS = [
  {
    id: 'banks-rally',
    label: 'Banks Rally +3%',
    description: 'Top 5 Nifty banks gain +3%',
    moves: { HDFCBANK: 3, ICICIBANK: 3, SBIN: 3, AXISBANK: 3, KOTAKBANK: 3 },
  },
  {
    id: 'it-selloff',
    label: 'IT Selloff −4%',
    description: 'All IT constituents drop −4%',
    moves: { INFY: -4, TCS: -4, HCLTECH: -4, TECHM: -4 },
  },
  {
    id: 'top3-surge',
    label: 'Top 3 Surge +2.5%',
    description: 'HDFC, ICICI & Reliance +2.5%',
    moves: { HDFCBANK: 2.5, ICICIBANK: 2.5, RELIANCE: 2.5 },
  },
  {
    id: 'rotation',
    label: 'Banks Up / IT Down',
    description: 'HDFC & ICICI +2%, INFY & TCS −3%',
    moves: { HDFCBANK: 2, ICICIBANK: 2, INFY: -3, TCS: -3 },
  },
  {
    id: 'market-dip',
    label: 'Broad Dip −1.5%',
    description: 'Every constituent down −1.5%',
    all: -1.5,
  },
];
