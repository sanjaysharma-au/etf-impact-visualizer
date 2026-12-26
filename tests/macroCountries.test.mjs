import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  US_EXPORTS_DATA,
  US_FISCAL_DATA,
  US_HIGH_FREQUENCY_INDICATORS,
  US_MACRO_CONFIG,
  US_PEER_PE_CHARTS,
  US_VALUATION,
} from '../src/data/usIndicators.js';
import {
  AUS_EXPORTS_DATA,
  AUS_FISCAL_DATA,
  AUS_HIGH_FREQUENCY_INDICATORS,
  AUS_MACRO_CONFIG,
  AUS_PEER_PE_CHARTS,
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

  it('includes valid 10Y P/E histories for S&P 500, NASDAQ-100, Russell 2000, S&P 400, and DJIA', () => {
    assert.equal(US_VALUATION.peHistory.length, 40);
    assert.ok(US_VALUATION.pe5yAvg > 0 && US_VALUATION.pe10yAvg > 0);
    assert.equal(US_PEER_PE_CHARTS.length, 4);
    assert.equal(US_MACRO_CONFIG.valuationSection.peerPeCharts, US_PEER_PE_CHARTS);
    const ids = new Set(US_PEER_PE_CHARTS.map((c) => c.id));
    for (const id of ['nasdaq100', 'russell2000', 'sp400', 'djia']) {
      assert.ok(ids.has(id), `Missing US peer P/E chart ${id}`);
    }
    for (const c of US_PEER_PE_CHARTS) {
      assert.equal(c.peHistory.length, 40);
      assert.equal(c.peHistory[0].label, 'Mar 17');
      assert.equal(c.peHistory.at(-1).label, 'Dec 26');
      assert.ok(
        c.peHistory.every(
          (pt) => Number.isFinite(pt.pe) && pt.pe > 0 && Number.isFinite(pt.level) && pt.level > 0
        ),
        `${c.id} missing valid pe/level`
      );
      assert.equal(c.peHistory.at(-1).pe, c.pe);
      assert.ok(c.pe5yAvg > 0 && c.pe10yAvg > 0 && c.peBandLow < c.peBandHigh);
    }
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

  it('includes valid 10Y P/E histories for ASX 200, XSO, XMD, XFJ, and XJR', () => {
    assert.equal(AUS_VALUATION.peHistory.length, 40);
    assert.ok(AUS_VALUATION.pe5yAvg > 0 && AUS_VALUATION.pe10yAvg > 0);
    assert.equal(AUS_PEER_PE_CHARTS.length, 4);
    assert.equal(AUS_MACRO_CONFIG.valuationSection.peerPeCharts, AUS_PEER_PE_CHARTS);
    const ids = new Set(AUS_PEER_PE_CHARTS.map((c) => c.id));
    for (const id of ['xso', 'xmd', 'xfj', 'xjr']) {
      assert.ok(ids.has(id), `Missing AUS peer P/E chart ${id}`);
    }
    for (const c of AUS_PEER_PE_CHARTS) {
      assert.equal(c.peHistory.length, 40);
      assert.equal(c.peHistory[0].label, 'Mar 17');
      assert.equal(c.peHistory.at(-1).label, 'Dec 26');
      assert.ok(
        c.peHistory.every(
          (pt) => Number.isFinite(pt.pe) && pt.pe > 0 && Number.isFinite(pt.level) && pt.level > 0
        ),
        `${c.id} missing valid pe/level`
      );
      assert.equal(c.peHistory.at(-1).pe, c.pe);
      assert.ok(c.pe5yAvg > 0 && c.pe10yAvg > 0 && c.peBandLow < c.peBandHigh);
    }
  });
});
