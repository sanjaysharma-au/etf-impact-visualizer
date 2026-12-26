import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  IIND_STOCKS,
  EPI_STOCKS,
  INDA_STOCKS,
  NDQ_STOCKS,
  NIFTY_MIDCAP150_STOCKS,
  NIFTY_NEXT50_STOCKS,
  NIFTY_SMALLCAP250_STOCKS,
  PORTFOLIO_FUNDS,
  PORTFOLIO_PRESETS,
  SMIN_STOCKS,
  SPY_STOCKS,
  VAS_STOCKS,
  buildOverlapInstrumentCatalog,
  buildResolvedInstrumentEntry,
  createCustomHoldingEntry,
  normalizeYahooHoldingSymbol,
} from '../src/data/etfHoldings.js';
import { buildAssetCatalog } from '../src/data/marketHistory.js';
import {
  canonicalizeSymbol,
  computePortfolioOverlap,
  withRunningTotal,
} from '../src/engine/overlap.js';

describe('IIND official holdings dataset', () => {
  it('contains 30 unique equity holdings summing to 100.00%', () => {
    assert.equal(IIND_STOCKS.length, 30);
    const symbols = new Set(IIND_STOCKS.map((s) => s.symbol));
    assert.equal(symbols.size, 30);
    const total = IIND_STOCKS.reduce((sum, s) => sum + s.weight, 0);
    assert.ok(Math.abs(total - 100) < 0.01, `Expected 100%, got ${total}`);
    assert.ok(IIND_STOCKS.every((s) => s.weight > 0 && s.price > 0));
  });

  it('registers IIND unique NSE stocks in buildAssetCatalog for click-through charts', () => {
    const catalog = buildAssetCatalog(null);
    for (const sym of ['PERSISTENT', 'DIXON', 'PIDILITIND', 'HAL', 'CUMMINSIND', 'SUZLON', 'GVT&D']) {
      assert.ok(catalog.has(sym), `Missing IIND holding ${sym} in asset catalog`);
    }
  });
});

describe('Multi-ETF overlap & look-through engine', () => {
  it('canonicalizes TATAMOTORS alias to TMPV', () => {
    assert.equal(canonicalizeSymbol('TATAMOTORS'), 'TMPV');
    assert.equal(canonicalizeSymbol('ETERNAL'), 'ETERNAL');
  });

  it('computes exact NDIA (60%) + INCO (40%) combined exposure including ETERNAL and TMPV', () => {
    const res = computePortfolioOverlap({
      allocations: [
        { fundId: 'NDIA', amount: 60 },
        { fundId: 'INCO', amount: 40 },
      ],
    });
    assert.equal(res.activeFunds.length, 2);
    const sumWeights = res.holdings.reduce((s, h) => s + h.combinedWeightPct, 0);
    assert.ok(Math.abs(sumWeights - 100) < 1e-6);

    const eternal = res.holdings.find((h) => h.symbol === 'ETERNAL');
    assert.ok(eternal);
    assert.equal(eternal.fundCount, 2);
    assert.equal(eternal.isOverlapping, true);
    // 0.60 * 1.38 + 0.40 * 7.45 = 0.828 + 2.98 = 3.808%
    assert.ok(Math.abs(eternal.combinedWeightPct - 3.808) < 1e-4);

    // TATAMOTORS (NIFTY 50) + TMPV (INCO) merge cleanly into one overlapping TMPV row
    const tmpv = res.holdings.find((h) => h.symbol === 'TMPV');
    assert.ok(tmpv);
    assert.equal(tmpv.fundCount, 2);
    assert.ok(!res.holdings.some((h) => h.symbol === 'TATAMOTORS'));

    assert.equal(res.pairwiseOverlaps.length, 1);
    const pair = res.pairwiseOverlaps[0];
    assert.ok(pair.sharedCount >= 12);
    assert.ok(pair.overlapPct > 10 && pair.overlapPct < 30);

    // Blended MER: 0.60 * 0.69 + 0.40 * 0.75 = 0.714%
    assert.ok(Math.abs(res.summary.blendedMerPct - 0.714) < 1e-6);
  });

  it('detects triple-overlapping stocks across NDIA + INCO + IIND', () => {
    const res = computePortfolioOverlap({
      allocations: PORTFOLIO_PRESETS.find((p) => p.id === 'three-etf').allocations,
    });
    assert.equal(res.activeFunds.length, 3);
    assert.equal(res.pairwiseOverlaps.length, 3);
    const tripleSymbols = res.holdings
      .filter((h) => h.fundCount === 3)
      .map((h) => h.symbol);
    for (const sym of ['M&M', 'TITAN', 'HINDUNILVR', 'ITC', 'BAJAJ-AUTO', 'EICHERMOT', 'NESTLEIND']) {
      assert.ok(tripleSymbols.includes(sym), `Expected ${sym} to overlap across all 3 ETFs`);
    }
    assert.ok(res.summary.tripleOverlapCount >= 7);
  });

  it('merges direct NYSE ADR exposure with ETF holdings in dollar mode', () => {
    const res = computePortfolioOverlap({
      allocations: [
        { fundId: 'NDIA', amount: 70000 },
        { fundId: 'HDB', amount: 30000 },
      ],
    });
    const hdfc = res.holdings.find((h) => h.symbol === 'HDFCBANK');
    assert.ok(hdfc);
    assert.equal(hdfc.fundCount, 2);
    // 0.70 * 11.09 + 30 = 37.763% -> $37,763
    assert.ok(Math.abs(hdfc.combinedWeightPct - 37.763) < 1e-4);
    assert.ok(Math.abs(hdfc.dollarExposure - 37763) < 1);
  });

  it('computes cumulative running totals across full and filtered holdings', () => {
    const res = computePortfolioOverlap({
      allocations: [
        { fundId: 'NDIA', amount: 60 },
        { fundId: 'INCO', amount: 40 },
      ],
    });
    assert.ok(
      Math.abs(res.holdings[0].cumulativeWeightPct - res.holdings[0].combinedWeightPct) < 1e-6
    );
    assert.ok(
      Math.abs(
        res.holdings[1].cumulativeWeightPct -
          (res.holdings[0].combinedWeightPct + res.holdings[1].combinedWeightPct)
      ) < 1e-6
    );
    assert.ok(Math.abs(res.holdings.at(-1).cumulativeWeightPct - 100) < 1e-6);

    const overlapOnly = withRunningTotal(res.holdings.filter((h) => h.isOverlapping));
    assert.ok(
      Math.abs(overlapOnly.at(-1).runningTotalPct - res.summary.overlapWeightPct) < 1e-6
    );
    assert.deepEqual(withRunningTotal([]), []);
  });

  it('defines valid fund metadata across all ETFs, indexes, and ADRs', () => {
    assert.equal(PORTFOLIO_FUNDS.length, 21);
    const ids = new Set(PORTFOLIO_FUNDS.map((f) => f.id));
    for (const id of [
      'NDIA',
      'INCO',
      'IIND',
      'INDY',
      'SMIN',
      'EPI',
      'NIFTYBEES',
      'INDA',
      'VAS',
      'NDQ',
      'SPY',
      'QQQ',
      'HDB',
      'IBN',
      'RDY',
      'INFY_ADR',
      'NIFTY50_IDX',
      'NIFTY_NEXT50',
      'NIFTY_MIDCAP150',
      'NIFTY_SMALLCAP250',
      'MSCI_INDIA_SC',
    ]) {
      assert.ok(ids.has(id), `Missing fund ${id}`);
    }
    for (const [label, arr] of [
      ['SMIN_STOCKS', SMIN_STOCKS],
      ['EPI_STOCKS', EPI_STOCKS],
      ['INDA_STOCKS', INDA_STOCKS],
      ['NDQ_STOCKS', NDQ_STOCKS],
      ['VAS_STOCKS', VAS_STOCKS],
      ['SPY_STOCKS', SPY_STOCKS],
      ['NIFTY_NEXT50_STOCKS', NIFTY_NEXT50_STOCKS],
      ['NIFTY_MIDCAP150_STOCKS', NIFTY_MIDCAP150_STOCKS],
      ['NIFTY_SMALLCAP250_STOCKS', NIFTY_SMALLCAP250_STOCKS],
    ]) {
      const sum = arr.reduce((s, h) => s + h.weight, 0);
      assert.ok(Math.abs(sum - 100) < 0.01, `${label} expected 100%, got ${sum}`);
    }
  });

  it('computes ETF overlap against NIFTY Next 50, Midcap 150, and Smallcap 250', () => {
    assert.equal(NIFTY_NEXT50_STOCKS.length, 50);
    assert.equal(new Set(NIFTY_NEXT50_STOCKS.map((s) => s.symbol)).size, 50);
    assert.equal(NIFTY_MIDCAP150_STOCKS.length, 150);
    assert.equal(new Set(NIFTY_MIDCAP150_STOCKS.map((s) => s.symbol)).size, 150);
    assert.equal(NIFTY_SMALLCAP250_STOCKS.length, 250);
    assert.equal(new Set(NIFTY_SMALLCAP250_STOCKS.map((s) => s.symbol)).size, 250);

    const sminVsSc = computePortfolioOverlap({
      allocations: [
        { fundId: 'SMIN', amount: 50 },
        { fundId: 'NIFTY_SMALLCAP250', amount: 50 },
      ],
    });
    assert.equal(sminVsSc.pairwiseOverlaps.length, 1);
    assert.ok(sminVsSc.pairwiseOverlaps[0].sharedCount >= 200);
    assert.ok(sminVsSc.pairwiseOverlaps[0].overlapPct > 50);
    for (const sym of ['SONACOMS', 'NAVINFLUOR', 'DELHIVERY']) {
      const row = sminVsSc.holdings.find((h) => h.symbol === sym);
      assert.ok(row && row.fundCount === 2, `Expected ${sym} to overlap SMIN & Smallcap 250`);
    }

    const msciScVsSc = computePortfolioOverlap({
      allocations: [
        { fundId: 'MSCI_INDIA_SC', amount: 50 },
        { fundId: 'NIFTY_SMALLCAP250', amount: 50 },
      ],
    });
    assert.equal(msciScVsSc.pairwiseOverlaps.length, 1);
    assert.ok(msciScVsSc.pairwiseOverlaps[0].sharedCount >= 200);
    assert.ok(msciScVsSc.pairwiseOverlaps[0].overlapPct > 50);

    const iindVsMc = computePortfolioOverlap({
      allocations: [
        { fundId: 'IIND', amount: 50 },
        { fundId: 'NIFTY_MIDCAP150', amount: 50 },
      ],
    });
    assert.ok(iindVsMc.pairwiseOverlaps[0].sharedCount >= 5);
    assert.ok(iindVsMc.holdings.find((h) => h.symbol === 'PERSISTENT')?.fundCount === 2);

    const incoVsMc = computePortfolioOverlap({
      allocations: [
        { fundId: 'INCO', amount: 50 },
        { fundId: 'NIFTY_MIDCAP150', amount: 50 },
      ],
    });
    assert.ok(incoVsMc.pairwiseOverlaps[0].sharedCount >= 3);
    assert.ok(incoVsMc.holdings.find((h) => h.symbol === 'INDHOTEL')?.fundCount === 2);
  });

  it('registers full SMIN and INDA holdings in asset & overlap catalogs with no residual buckets', () => {
    assert.ok(SMIN_STOCKS.length >= 420, `Expected >=420 SMIN equities, got ${SMIN_STOCKS.length}`);
    assert.ok(!SMIN_STOCKS.some((s) => s.symbol.startsWith('OTHER_')));
    const sminSum = SMIN_STOCKS.reduce((s, h) => s + h.weight, 0);
    assert.ok(Math.abs(sminSum - 100) < 0.01, `SMIN_STOCKS sum expected 100%, got ${sminSum}`);

    assert.ok(INDA_STOCKS.length >= 160, `Expected >=160 INDA equities, got ${INDA_STOCKS.length}`);
    assert.ok(!INDA_STOCKS.some((s) => s.symbol.startsWith('OTHER_')));
    assert.ok(INDA_STOCKS.some((s) => s.symbol === 'BAJAJ-AUTO'));
    const indaSum = INDA_STOCKS.reduce((s, h) => s + h.weight, 0);
    assert.ok(Math.abs(indaSum - 100) < 0.01, `INDA_STOCKS sum expected 100%, got ${indaSum}`);

    const catalog = buildOverlapInstrumentCatalog(null);
    const ids = new Set(catalog.map((i) => i.id));
    for (const id of ['SMIN', 'EPI', 'GLENMARK', 'SONACOMS', 'DELHIVERY', 'KALYANKJIL']) {
      assert.ok(ids.has(id), `Missing ${id} in overlap instrument catalog`);
    }

    const assetCatalog = buildAssetCatalog(null);
    for (const sym of ['GLENMARK', 'SONACOMS', 'DELHIVERY', 'MCX', 'CANBK']) {
      assert.ok(assetCatalog.has(sym), `Missing holding ${sym} in buildAssetCatalog`);
    }

    const res = computePortfolioOverlap({
      allocations: [
        { fundId: 'NDIA', amount: 50 },
        { fundId: 'SMIN', amount: 50 },
      ],
    });
    const sminFund = res.activeFunds.find((f) => f.id === 'SMIN');
    assert.ok(sminFund);
    assert.equal(sminFund.kind, 'etf');
    assert.equal(sminFund.merPct, 0.74);

    const glenmarkSrc = SMIN_STOCKS.find((h) => h.symbol === 'GLENMARK');
    const sonacomsSrc = SMIN_STOCKS.find((h) => h.symbol === 'SONACOMS');
    const glenmark = res.holdings.find((h) => h.symbol === 'GLENMARK');
    const sonacoms = res.holdings.find((h) => h.symbol === 'SONACOMS');
    assert.ok(glenmark && Math.abs(glenmark.combinedWeightPct - 0.5 * glenmarkSrc.weight) < 0.01);
    assert.ok(sonacoms && Math.abs(sonacoms.combinedWeightPct - 0.5 * sonacomsSrc.weight) < 0.01);
    assert.ok(!res.holdings.some((h) => h.symbol === 'OTHER_SMIN'));

    const indaRes = computePortfolioOverlap({
      allocations: [
        { fundId: 'NDIA', amount: 50 },
        { fundId: 'INDA', amount: 50 },
      ],
    });
    for (const sym of ['HDFCBANK', 'ICICIBANK', 'RELIANCE', 'BAJAJ-AUTO', 'ETERNAL']) {
      const row = indaRes.holdings.find((h) => h.symbol === sym);
      assert.ok(row && row.fundCount === 2, `Expected ${sym} to overlap NDIA and INDA`);
    }
    assert.ok(!indaRes.holdings.some((h) => h.symbol === 'OTHER_INDA'));
  });

  it('normalizes Yahoo holding symbols and overlaps resolved live ETF payloads', () => {
    assert.equal(normalizeYahooHoldingSymbol('SONACOMS.BO'), 'SONACOMS');
    assert.equal(normalizeYahooHoldingSymbol('RELIANCE.NS'), 'RELIANCE');
    assert.equal(normalizeYahooHoldingSymbol('BHP.AX'), 'BHP');
    assert.equal(normalizeYahooHoldingSymbol('BRK.B'), 'BRK.B');
    assert.equal(normalizeYahooHoldingSymbol('TATAMOTORS.NS'), 'TMPV');

    const vgs = buildResolvedInstrumentEntry(
      {
        id: 'VGS.AX',
        ticker: 'VGS.AX',
        name: 'Vanguard MSCI Index International Shares ETF',
        exchange: 'ASX',
        currency: 'AUD',
        merPct: 0.18,
        kind: 'etf',
        snapshotNote: 'Live Yahoo look-through (top 3 + residual)',
        holdings: [
          { symbol: 'AAPL', name: 'Apple Inc.', sector: 'ETF Holding', weight: 6.04, price: 1 },
          { symbol: 'NVDA', name: 'NVIDIA Corp.', sector: 'ETF Holding', weight: 4.08, price: 1 },
          { symbol: 'MSFT', name: 'Microsoft Corp.', sector: 'ETF Holding', weight: 4.01, price: 1 },
          {
            symbol: 'OTHER_VGS_AX',
            name: 'Other VGS.AX holdings',
            sector: 'Broad Market (Other)',
            weight: 85.87,
            price: 1,
          },
        ],
      },
      'VGS.AX'
    );
    const catalog = buildOverlapInstrumentCatalog(null, [vgs]);
    const res = computePortfolioOverlap({
      allocations: [
        { fundId: 'SPY', amount: 50 },
        { fundId: 'VGS.AX', amount: 50 },
      ],
      funds: catalog,
    });
    const aapl = res.holdings.find((h) => h.symbol === 'AAPL');
    const nvda = res.holdings.find((h) => h.symbol === 'NVDA');
    const otherVgs = res.holdings.find((h) => h.symbol === 'OTHER_VGS_AX');
    assert.ok(aapl && aapl.fundCount === 2);
    assert.ok(nvda && nvda.fundCount === 2);
    assert.ok(otherVgs?.isResidualBucket === true);
    const sum = res.holdings.reduce((s, h) => s + h.combinedWeightPct, 0);
    assert.ok(Math.abs(sum - 100) < 1e-6);
  });

  it('builds a broad catalog with ETFs, ADRs, NSE stocks, and global stocks', () => {
    const catalog = buildOverlapInstrumentCatalog(null);
    const ids = new Set(catalog.map((i) => i.id));
    for (const id of [
      'INDA',
      'VAS',
      'NDQ',
      'SPY',
      'QQQ',
      'ETERNAL',
      'HDFCBANK',
      'PERSISTENT',
      'DIXON',
      'AAPL',
      'MSFT',
      'NVDA',
      'CBA',
      'BHP',
    ]) {
      assert.ok(ids.has(id), `Missing ${id} in overlap instrument catalog`);
    }
    assert.ok(!ids.has('TATAMOTORS'), 'TATAMOTORS should canonicalize to TMPV');
    assert.ok(ids.has('TMPV'));
  });

  it('merges direct NSE stock exposure (ETERNAL) with NDIA + INCO', () => {
    const res = computePortfolioOverlap({
      allocations: [
        { fundId: 'NDIA', amount: 50 },
        { fundId: 'INCO', amount: 30 },
        { fundId: 'ETERNAL', amount: 20 },
      ],
    });
    const eternal = res.holdings.find((h) => h.symbol === 'ETERNAL');
    assert.ok(eternal);
    assert.equal(eternal.fundCount, 3);
    // 0.50 * 1.38 + 0.30 * 7.45 + 20 = 22.925%
    assert.ok(Math.abs(eternal.combinedWeightPct - 22.925) < 1e-4);
    // 0.50 * 0.69 + 0.30 * 0.75 + 0.20 * 0 = 0.57%
    assert.ok(Math.abs(res.summary.blendedMerPct - 0.57) < 1e-6);
  });

  it('overlaps SPY + NDQ + direct AAPL and marks residual buckets', () => {
    const res = computePortfolioOverlap({
      allocations: [
        { fundId: 'SPY', amount: 50 },
        { fundId: 'NDQ', amount: 30 },
        { fundId: 'AAPL', amount: 20 },
      ],
    });
    const aapl = res.holdings.find((h) => h.symbol === 'AAPL');
    const msft = res.holdings.find((h) => h.symbol === 'MSFT');
    const nvda = res.holdings.find((h) => h.symbol === 'NVDA');
    assert.ok(aapl && aapl.fundCount === 3);
    assert.ok(msft && msft.fundCount === 2);
    assert.ok(nvda && nvda.fundCount === 2);
    const otherSp500 = res.holdings.find((h) => h.symbol === 'OTHER_SP500');
    const otherNdq = res.holdings.find((h) => h.symbol === 'OTHER_NDQ');
    assert.ok(otherSp500?.isResidualBucket === true);
    assert.ok(otherNdq?.isResidualBucket === true);
    assert.ok(aapl.isResidualBucket === false);
  });

  it('integrates custom tickers cleanly with weights summing to 100.00%', () => {
    const custom = createCustomHoldingEntry('coforge');
    assert.equal(custom.id, 'COFORGE');
    const catalog = buildOverlapInstrumentCatalog(null, [custom]);
    const res = computePortfolioOverlap({
      allocations: [
        { fundId: 'NDIA', amount: 80 },
        { fundId: 'COFORGE', amount: 20 },
      ],
      funds: catalog,
    });
    const coforge = res.holdings.find((h) => h.symbol === 'COFORGE');
    assert.ok(coforge);
    assert.ok(Math.abs(coforge.combinedWeightPct - 20) < 1e-6);
    const sum = res.holdings.reduce((s, h) => s + h.combinedWeightPct, 0);
    assert.ok(Math.abs(sum - 100) < 1e-6);
  });
});
