/**
 * Columbia India Consumer ETF (NYSE Arca: INCO) baseline snapshot (December 2026).
 * - Tracks the Indxx India Consumer Index.
 * - Baseline close: $65.31 USD (Dec 17, 2026).
 * - Weights are approximate percentages summing to 100.00%, anchored to
 *   mid-December 2026 Columbia Threadneedle holdings disclosures (29 core
 *   equity holdings; residual cash/minor positions excluded and normalized).
 * - Underlying NSE reference prices (INR) are illustrative and editable in the UI.
 *   Note: Simulations hold the USD/INR exchange rate constant.
 */

export const DEFAULT_INDEX_LEVEL = 65.31;
export const SNAPSHOT_LABEL = 'Dec 17, 2026 close · NYSE Arca (USD) · approx. weights';

export const DEFAULT_STOCKS = [
  { symbol: 'ETERNAL', name: 'Eternal Ltd.', sector: 'E-Commerce & Tech', weight: 7.45, price: 275 },
  { symbol: 'TITAN', name: 'Titan Company Ltd.', sector: 'Consumer & Retail', weight: 5.18, price: 3560 },
  { symbol: 'TVSMOTOR', name: 'TVS Motor Company Ltd.', sector: 'Automobile', weight: 5.08, price: 4350 },
  { symbol: 'EICHERMOT', name: 'Eicher Motors Ltd.', sector: 'Automobile', weight: 4.92, price: 5420 },
  { symbol: 'TRENT', name: 'Trent Ltd.', sector: 'Consumer & Retail', weight: 4.78, price: 5620 },
  { symbol: 'BAJAJ-AUTO', name: 'Bajaj Auto Ltd.', sector: 'Automobile', weight: 4.75, price: 8950 },
  { symbol: 'M&M', name: 'Mahindra & Mahindra Ltd.', sector: 'Automobile', weight: 4.64, price: 3180 },
  { symbol: 'NESTLEIND', name: 'Nestle India Ltd.', sector: 'FMCG', weight: 4.61, price: 2310 },
  { symbol: 'HINDUNILVR', name: 'Hindustan Unilever Ltd.', sector: 'FMCG', weight: 4.60, price: 2420 },
  { symbol: 'ITC', name: 'ITC Ltd.', sector: 'FMCG', weight: 4.42, price: 470 },
  { symbol: 'MARUTI', name: 'Maruti Suzuki India Ltd.', sector: 'Automobile', weight: 4.37, price: 13450 },
  { symbol: 'INDHOTEL', name: 'The Indian Hotels Co. Ltd.', sector: 'Hospitality', weight: 3.81, price: 890 },
  { symbol: 'TATACONSUM', name: 'Tata Consumer Products Ltd.', sector: 'FMCG', weight: 3.64, price: 1120 },
  { symbol: 'MOTHERSON', name: 'Samvardhana Motherson Intl. Ltd.', sector: 'Auto Components', weight: 3.62, price: 120 },
  { symbol: 'HEROMOTOCO', name: 'Hero MotoCorp Ltd.', sector: 'Automobile', weight: 3.57, price: 5235 },
  { symbol: 'VBL', name: 'Varun Beverages Ltd.', sector: 'Beverages', weight: 2.89, price: 575 },
  { symbol: 'BRITANNIA', name: 'Britannia Industries Ltd.', sector: 'FMCG', weight: 2.85, price: 5350 },
  { symbol: 'LENSKART', name: 'Lenskart Solutions Ltd.', sector: 'E-Commerce & Tech', weight: 2.70, price: 728 },
  { symbol: 'TMPV', name: 'Tata Motors Passenger Vehicles Ltd.', sector: 'Automobile', weight: 2.66, price: 415 },
  { symbol: 'DMART', name: 'Avenue Supermarts Ltd.', sector: 'Consumer & Retail', weight: 2.51, price: 3500 },
  { symbol: 'MARICO', name: 'Marico Ltd.', sector: 'FMCG', weight: 2.50, price: 675 },
  { symbol: 'BOSCHLTD', name: 'Bosch Ltd.', sector: 'Auto Components', weight: 2.48, price: 33000 },
  { symbol: 'BHARATFORG', name: 'Bharat Forge Ltd.', sector: 'Auto Components', weight: 2.29, price: 1250 },
  { symbol: 'UNITDSPR', name: 'United Spirits Ltd.', sector: 'Beverages', weight: 2.11, price: 1450 },
  { symbol: 'NYKAA', name: 'FSN E-Commerce Ventures Ltd.', sector: 'E-Commerce & Tech', weight: 2.07, price: 170 },
  { symbol: 'GODREJCP', name: 'Godrej Consumer Products Ltd.', sector: 'FMCG', weight: 1.71, price: 1225 },
  { symbol: 'HYUNDAI', name: 'Hyundai Motor India Ltd.', sector: 'Automobile', weight: 1.37, price: 1775 },
  { symbol: 'SWIGGY', name: 'Swiggy Ltd.', sector: 'E-Commerce & Tech', weight: 1.28, price: 210 },
  { symbol: 'DABUR', name: 'Dabur India Ltd.', sector: 'FMCG', weight: 1.14, price: 545 },
];

export const SCENARIO_PRESETS = [
  {
    id: 'autos-rally',
    label: 'Autos Rally +3%',
    description: 'All automaker holdings gain +3%',
    moves: {
      TVSMOTOR: 3,
      EICHERMOT: 3,
      'BAJAJ-AUTO': 3,
      'M&M': 3,
      MARUTI: 3,
      HEROMOTOCO: 3,
      TMPV: 3,
      HYUNDAI: 3,
    },
  },
  {
    id: 'new-age-tech',
    label: 'Digital Consumer +5%',
    description: 'Eternal, Lenskart, Nykaa & Swiggy +5%',
    moves: { ETERNAL: 5, LENSKART: 5, NYKAA: 5, SWIGGY: 5 },
  },
  {
    id: 'fmcg-defensive',
    label: 'FMCG Up +2.5%',
    description: 'Core packaged goods & staples +2.5%',
    moves: {
      NESTLEIND: 2.5,
      HINDUNILVR: 2.5,
      ITC: 2.5,
      TATACONSUM: 2.5,
      BRITANNIA: 2.5,
      MARICO: 2.5,
      GODREJCP: 2.5,
      DABUR: 2.5,
    },
  },
  {
    id: 'two-wheelers-dip',
    label: '2-Wheelers −3.5%',
    description: 'TVS, Eicher, Bajaj Auto & Hero drop −3.5%',
    moves: { TVSMOTOR: -3.5, EICHERMOT: -3.5, 'BAJAJ-AUTO': -3.5, HEROMOTOCO: -3.5 },
  },
  {
    id: 'broad-dip',
    label: 'Broad Dip −1.5%',
    description: 'Every constituent down −1.5%',
    all: -1.5,
  },
];
