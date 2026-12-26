import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_INDEX_LEVEL, DEFAULT_STOCKS } from '../src/data/nifty50.js';
import {
  DEFAULT_INDEX_LEVEL as INCO_INDEX_LEVEL,
  DEFAULT_STOCKS as INCO_STOCKS,
} from '../src/data/inco.js';
import { FUNDS, createFundFormatters, getFundById } from '../src/data/funds.js';
import {
  calcPortfolioSimulation,
  calcRequiredMove,
  calcStockImpact,
  getTotalWeight,
  normalizeWeights,
  parseWeightsCsv,
} from '../src/engine/impact.js';

describe('NIFTY 50 dataset integrity', () => {
  it('contains exactly 50 unique constituents summing to 100%', () => {
    assert.equal(DEFAULT_STOCKS.length, 50);
    const unique = new Set(DEFAULT_STOCKS.map((s) => s.symbol));
    assert.equal(unique.size, 50);
    const total = getTotalWeight(DEFAULT_STOCKS);
    assert.ok(Math.abs(total - 100) < 0.01, `Expected weight sum 100, got ${total}`);
  });

  it('has positive weights and prices for every constituent', () => {
    for (const s of DEFAULT_STOCKS) {
      assert.ok(s.weight > 0, `${s.symbol} weight must be positive`);
      assert.ok(s.price > 0, `${s.symbol} price must be positive`);
    }
  });
});

describe('INCO ETF dataset integrity', () => {
  it('contains 29 unique constituents summing to 100%', () => {
    assert.equal(INCO_STOCKS.length, 29);
    const unique = new Set(INCO_STOCKS.map((s) => s.symbol));
    assert.equal(unique.size, 29);
    const total = getTotalWeight(INCO_STOCKS);
    assert.ok(Math.abs(total - 100) < 0.01, `Expected weight sum 100, got ${total}`);
  });

  it('has positive weights, prices, and USD baseline', () => {
    assert.ok(INCO_INDEX_LEVEL > 0);
    for (const s of INCO_STOCKS) {
      assert.ok(s.weight > 0, `${s.symbol} weight must be positive`);
      assert.ok(s.price > 0, `${s.symbol} price must be positive`);
    }
  });

  it('references only valid INCO symbols in every scenario preset', () => {
    const inco = getFundById('inco');
    const symbols = new Set(INCO_STOCKS.map((s) => s.symbol));
    for (const preset of inco.presets) {
      if (preset.moves) {
        for (const sym of Object.keys(preset.moves)) {
          assert.ok(symbols.has(sym), `Preset ${preset.id} references unknown symbol ${sym}`);
        }
      }
    }
  });
});

describe('Fund registry and formatters', () => {
  it('exposes NIFTY 50, INCO, MSCI India Small Cap, Midcap 150, and Smallcap 250 with valid defaults', () => {
    const ids = FUNDS.map((f) => f.id);
    assert.deepEqual(ids, ['nifty50', 'inco', 'msci_india_sc', 'nifty_midcap150', 'nifty_smallcap250']);
    for (const fund of FUNDS) {
      const symbols = new Set(fund.stocks.map((s) => s.symbol));
      assert.ok(symbols.has(fund.defaultSelected), `${fund.id} missing defaultSelected`);
      assert.ok(symbols.has(fund.defaultCompare), `${fund.id} missing defaultCompare`);
    }
  });

  it('configures MSCI India Small Cap Index with 429 unique constituents summing to 100%', () => {
    const msci = getFundById('msci_india_sc');
    assert.equal(msci.stocks.length, 429);
    const symbols = new Set(msci.stocks.map((s) => s.symbol));
    assert.equal(symbols.size, 429);
    const total = getTotalWeight(msci.stocks);
    assert.ok(Math.abs(total - 100) < 0.01, `Expected weight sum 100, got ${total}`);
    for (const preset of msci.presets) {
      if (preset.moves) {
        for (const sym of Object.keys(preset.moves)) {
          assert.ok(symbols.has(sym), `Preset ${preset.id} references unknown symbol ${sym}`);
        }
      }
    }
    const fmt = createFundFormatters(msci);
    assert.equal(fmt.formatValue(3779.54), '3,779.54');
    assert.equal(fmt.formatSens(0.5265), '0.527 pts');
  });

  it('configures NIFTY Midcap 150 and Smallcap 250 with valid constituents, presets, and formatters', () => {
    for (const [id, expectedCount, expectedLevel] of [
      ['nifty_midcap150', 150, '22,295.55'],
      ['nifty_smallcap250', 250, '17,874.45'],
    ]) {
      const fund = getFundById(id);
      assert.equal(fund.stocks.length, expectedCount);
      const symbols = new Set(fund.stocks.map((s) => s.symbol));
      assert.equal(symbols.size, expectedCount);
      const total = getTotalWeight(fund.stocks);
      assert.ok(Math.abs(total - 100) < 0.01, `${id} expected weight sum 100, got ${total}`);
      for (const preset of fund.presets) {
        if (preset.moves) {
          for (const sym of Object.keys(preset.moves)) {
            assert.ok(symbols.has(sym), `${id} preset ${preset.id} references unknown symbol ${sym}`);
          }
        }
      }
      const fmt = createFundFormatters(fund);
      assert.equal(fmt.formatValue(fund.defaultLevel), expectedLevel);
    }
  });

  it('formats USD deltas and sensitivities cleanly for INCO', () => {
    const fmt = createFundFormatters(getFundById('inco'));
    assert.equal(fmt.formatValue(65.31), '$65.31');
    assert.equal(fmt.formatDelta(0.49), '+$0.49');
    assert.equal(fmt.formatDelta(-0.49), '−$0.49');
    assert.equal(fmt.formatSens(0.0486), '$0.049');
  });
});

describe('Single-stock impact math', () => {
  it('computes exact point and percentage delta', () => {
    const res = calcStockImpact({
      indexLevel: 25000,
      weightPct: 10,
      changePct: 2,
      totalWeight: 100,
    });
    assert.ok(Math.abs(res.deltaPoints - 50) < 1e-9);
    assert.ok(Math.abs(res.deltaPct - 0.2) < 1e-9);
    assert.ok(Math.abs(res.newIndex - 25050) < 1e-9);
    assert.ok(Math.abs(res.pointsPer1Pct - 25) < 1e-9);
  });

  it('handles negative moves and updates post-move weight correctly', () => {
    const res = calcStockImpact({
      indexLevel: 20000,
      weightPct: 20,
      changePct: -10,
    });
    // 20000 * 0.20 * -0.10 = -400
    assert.ok(Math.abs(res.deltaPoints - -400) < 1e-9);
    // New weight = (0.20 * 0.90) / (1 - 0.02) = 0.18 / 0.98
    assert.ok(Math.abs(res.newWeightPct - (0.18 / 0.98) * 100) < 1e-9);
  });

  it('reverses target index points to required stock % change', () => {
    const req = calcRequiredMove({
      indexLevel: 25000,
      weightPct: 10,
      targetPoints: 100,
    });
    assert.ok(Math.abs(req - 4) < 1e-9);
  });

  it('returns null required move when weight is 0', () => {
    assert.equal(calcRequiredMove({ indexLevel: 25000, weightPct: 0, targetPoints: 100 }), null);
  });
});

describe('Portfolio simulation & normalization', () => {
  it('sums uniformly moved constituents to the exact index % change', () => {
    const allPlus2 = Object.fromEntries(DEFAULT_STOCKS.map((s) => [s.symbol, 2]));
    const sim = calcPortfolioSimulation({
      indexLevel: DEFAULT_INDEX_LEVEL,
      stocks: DEFAULT_STOCKS,
      changesMap: allPlus2,
    });
    assert.ok(Math.abs(sim.deltaPct - 2) < 1e-9);
    assert.ok(Math.abs(sim.deltaPoints - DEFAULT_INDEX_LEVEL * 0.02) < 1e-6);
    assert.deepEqual(sim.breadth, { up: 50, down: 0, flat: 0 });
  });

  it('normalizes arbitrary weights to exactly 100.00', () => {
    const normalized = normalizeWeights([
      { symbol: 'A', weight: 1 },
      { symbol: 'B', weight: 1 },
      { symbol: 'C', weight: 1 },
    ]);
    const sum = normalized.reduce((a, s) => a + s.weight, 0);
    assert.ok(Math.abs(sum - 100) < 1e-9);
  });
});

describe('CSV parsing', () => {
  it('parses headers, percent signs, and optional prices', () => {
    const csv = [
      'Symbol,Weight,Price',
      'HDFCBANK,12.5%,1900',
      'reliance, 8.2 , 1400',
      'UNKNOWN,1.0,100',
    ].join('\n');
    const result = parseWeightsCsv(csv, DEFAULT_STOCKS);
    assert.equal(result.updatedCount, 2);
    assert.deepEqual(result.unknownSymbols, ['UNKNOWN']);
    const hdfc = result.stocks.find((s) => s.symbol === 'HDFCBANK');
    const rel = result.stocks.find((s) => s.symbol === 'RELIANCE');
    assert.equal(hdfc.weight, 12.5);
    assert.equal(hdfc.price, 1900);
    assert.equal(rel.weight, 8.2);
    assert.equal(rel.price, 1400);
  });

  it('parses dollar-prefixed prices and INCO symbols', () => {
    const csv = ['Symbol,Weight,Price', 'ETERNAL,8.0%,$290', 'TITAN,5.5%,₹3600'].join('\n');
    const result = parseWeightsCsv(csv, INCO_STOCKS);
    assert.equal(result.updatedCount, 2);
    const eternal = result.stocks.find((s) => s.symbol === 'ETERNAL');
    const titan = result.stocks.find((s) => s.symbol === 'TITAN');
    assert.equal(eternal.weight, 8.0);
    assert.equal(eternal.price, 290);
    assert.equal(titan.weight, 5.5);
    assert.equal(titan.price, 3600);
  });
});
