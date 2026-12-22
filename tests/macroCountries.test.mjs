import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  US_EXPORTS_DATA,
  US_FISCAL_DATA,
  US_HIGH_FREQUENCY_INDICATORS,
  US_MACRO_CONFIG,
  US_VALUATION,
} from '../src/data/usIndicators.js';
import {
  AUS_EXPORTS_DATA,
  AUS_FISCAL_DATA,
  AUS_HIGH_FREQUENCY_INDICATORS,
  AUS_MACRO_CONFIG,
  AUS_VALUATION,
} from '../src/data/ausIndicators.js';
import { calcImpliedNiftyValuation } from '../src/data/indiaIndicators.js';

describe('US Macro dataset integrity', () => {
  it('reconciles FY26 federal tax composition and deficit', () => {
    const compSum = US_FISCAL_DATA.composition.reduce((s, c) => s + c.value, 0);
    assert.ok(Math.abs(compSum - US_FISCAL_DATA.receiptsT) < 0.02);
    assert.ok(Math.abs(US_FISCAL_DATA.receiptsT - US_FISCAL_DATA.outlaysT - US_FISCAL_DATA.deficitT) < 0.02);
  });

  it('reconciles US export totals and positive/negative drivers', () => {
    assert.ok(Math.abs(US_EXPORTS_DATA.priorYear.goodsT + US_EXPORTS_DATA.priorYear.servicesT - US_EXPORTS_DATA.priorYear.totalT) < 0.02);
    assert.ok(Math.abs(US_EXPORTS_DATA.ytd.goodsT + US_EXPORTS_DATA.ytd.servicesT - US_EXPORTS_DATA.ytd.totalT) < 0.02);
    assert.equal(US_EXPORTS_DATA.topSectors.length, 5);
    assert.equal(US_EXPORTS_DATA.negativeSectors.length, 5);
    assert.ok(US_EXPORTS_DATA.topSectors.every((s) => s.yoyPct > 0));
    assert.ok(US_EXPORTS_DATA.negativeSectors.every((s) => s.yoyPct < 0));
  });

  it('has 9 tailored US high-frequency indicators and valid S&P 500 valuation', () => {
    assert.equal(US_HIGH_FREQUENCY_INDICATORS.length, 9);
    for (const ind of US_HIGH_FREQUENCY_INDICATORS) {
      assert.ok(ind.series.length >= 6);
      if (ind.secondarySeries) assert.equal(ind.secondarySeries.length, ind.series.length);
    }
    const implied = calcImpliedNiftyValuation(7349.16, US_VALUATION);
    assert.ok(implied.pe > 23 && implied.zoneLabel === 'Elevated');
    assert.equal(US_MACRO_CONFIG.benchmarkId, 'SP500');
  });
});

describe('Australia Macro dataset integrity', () => {
  it('reconciles FY26 Commonwealth tax composition', () => {
    const compSum = AUS_FISCAL_DATA.composition.reduce((s, c) => s + c.value, 0);
    assert.ok(Math.abs(compSum - AUS_FISCAL_DATA.receiptsB) < 0.2);
  });

  it('reconciles AUS export totals and positive/negative drivers', () => {
    assert.ok(Math.abs(AUS_EXPORTS_DATA.fy26.goodsB + AUS_EXPORTS_DATA.fy26.servicesB - AUS_EXPORTS_DATA.fy26.totalB) < 0.2);
    assert.ok(Math.abs(AUS_EXPORTS_DATA.ytd.goodsB + AUS_EXPORTS_DATA.ytd.servicesB - AUS_EXPORTS_DATA.ytd.totalB) < 0.2);
    assert.equal(AUS_EXPORTS_DATA.topSectors.length, 5);
    assert.equal(AUS_EXPORTS_DATA.negativeSectors.length, 5);
    assert.ok(AUS_EXPORTS_DATA.topSectors.every((s) => s.yoyPct > 0));
    assert.ok(AUS_EXPORTS_DATA.negativeSectors.every((s) => s.yoyPct < 0));
  });

  it('has 9 tailored AUS high-frequency indicators and valid ASX 200 valuation', () => {
    assert.equal(AUS_HIGH_FREQUENCY_INDICATORS.length, 9);
    for (const ind of AUS_HIGH_FREQUENCY_INDICATORS) {
      assert.ok(ind.series.length >= 6);
      if (ind.secondarySeries) assert.equal(ind.secondarySeries.length, ind.series.length);
    }
    const implied = calcImpliedNiftyValuation(8876.3, AUS_VALUATION);
    assert.ok(implied.pe > 18 && implied.earningsYieldPct > 4);
    assert.equal(AUS_MACRO_CONFIG.benchmarkId, 'ASX200');
  });
});
