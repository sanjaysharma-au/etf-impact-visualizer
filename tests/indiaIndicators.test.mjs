import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DIRECT_TAX_DATA,
  EXPORTS_DATA,
  GST_DATA,
  HIGH_FREQUENCY_INDICATORS,
  INDIA_PEER_PE_CHARTS,
  MARKET_PULSE_FALLBACK,
  NIFTY_VALUATION,
  calcImpliedNiftyValuation,
} from '../src/data/indiaIndicators.js';

describe('India GST dataset integrity', () => {
  it('sums Apr–Nov FY27 monthly gross GST to reported cumulative total', () => {
    const fy27Months = GST_DATA.monthly.filter((m) => m.isFy27);
    assert.equal(fy27Months.length, 8);
    const sum = fy27Months.reduce((acc, m) => acc + m.gross, 0);
    assert.ok(
      Math.abs(sum - GST_DATA.fy27CumulativeLCr) < 0.05,
      `Expected ~${GST_DATA.fy27CumulativeLCr}, got ${sum.toFixed(2)}`
    );
    for (const m of GST_DATA.monthly) {
      assert.ok(m.gross > 0 && m.net > 0 && m.net < m.gross, `Invalid GST row ${m.label}`);
    }
  });
});

describe('India Direct Tax dataset integrity', () => {
  it('reconciles gross, refunds, net, and component composition', () => {
    const netCalc = DIRECT_TAX_DATA.grossLCr - DIRECT_TAX_DATA.refundsLCr;
    assert.ok(Math.abs(netCalc - DIRECT_TAX_DATA.netLCr) < 0.02);

    const compSum = DIRECT_TAX_DATA.composition.reduce((s, c) => s + c.valueLCr, 0);
    assert.ok(
      Math.abs(compSum - DIRECT_TAX_DATA.netLCr) < 0.02,
      `Composition sum ${compSum} !== net ${DIRECT_TAX_DATA.netLCr}`
    );
  });
});

describe('India Exports dataset integrity', () => {
  it('reconciles FY26 and FY27 YTD totals and monthly Apr–Nov sums', () => {
    assert.ok(
      Math.abs(EXPORTS_DATA.fy26.merchandiseB + EXPORTS_DATA.fy26.servicesB - EXPORTS_DATA.fy26.totalB) < 0.05
    );
    assert.ok(
      Math.abs(
        EXPORTS_DATA.fy27Ytd.merchandiseB + EXPORTS_DATA.fy27Ytd.servicesB - EXPORTS_DATA.fy27Ytd.totalB
      ) < 0.05
    );

    const fy27Months = EXPORTS_DATA.monthly.filter((m) => m.isFy27);
    assert.equal(fy27Months.length, 8);
    const merchSum = fy27Months.reduce((s, m) => s + m.merchandiseB, 0);
    const svcSum = fy27Months.reduce((s, m) => s + m.servicesB, 0);
    assert.ok(Math.abs(merchSum - EXPORTS_DATA.fy27Ytd.merchandiseB) < 0.15);
    assert.ok(Math.abs(svcSum - EXPORTS_DATA.fy27Ytd.servicesB) < 0.15);
  });

  it('lists valid positive and negative merchandise export drivers', () => {
    assert.equal(EXPORTS_DATA.topSectors.length, 5);
    for (const s of EXPORTS_DATA.topSectors) {
      assert.ok(s.yoyPct > 0 && s.sharePct > 0, `Expected positive driver for ${s.sector}`);
    }

    assert.equal(EXPORTS_DATA.negativeSectors.length, 5);
    for (const s of EXPORTS_DATA.negativeSectors) {
      assert.ok(s.yoyPct < 0 && s.sharePct > 0, `Expected negative driver for ${s.sector}`);
    }
  });
});

describe('NIFTY 50 valuation & implied P/E calculator', () => {
  it('has valid historical P/E and EPS arrays', () => {
    assert.equal(NIFTY_VALUATION.peHistory.length, 40);
    assert.equal(NIFTY_VALUATION.peHistory[0].label, 'Mar 17');
    assert.equal(NIFTY_VALUATION.peHistory.at(-1).label, 'Dec 26');
    assert.ok(NIFTY_VALUATION.pe5yAvg > 0 && NIFTY_VALUATION.pe10yAvg > 0);
    assert.ok(NIFTY_VALUATION.epsHistory.length >= 8);
    assert.ok(NIFTY_VALUATION.eps > 0 && NIFTY_VALUATION.pe > 0);
  });

  it('computes implied P/E, earnings yield, and valuation zone correctly', () => {
    const eps = NIFTY_VALUATION.eps;
    const fair = calcImpliedNiftyValuation(eps * 21);
    assert.ok(Math.abs(fair.pe - 21) < 1e-6);
    assert.ok(Math.abs(fair.earningsYieldPct - 100 / 21) < 1e-6);
    assert.equal(fair.zoneLabel, 'Fair Value');

    const cheap = calcImpliedNiftyValuation(eps * 17);
    assert.equal(cheap.zoneLabel, 'Value Zone');

    const rich = calcImpliedNiftyValuation(eps * 26);
    assert.equal(rich.zoneLabel, 'Elevated');
  });

  it('includes valid 5Y P/E history for MSCI India Small Cap, SMIN, Midcap 150, Smallcap 250, and INCO', () => {
    assert.ok(MARKET_PULSE_FALLBACK.MSCI_INDIA_SC?.price > 0);
    assert.ok(MARKET_PULSE_FALLBACK.NIFTY_MIDCAP150?.price > 0);
    assert.ok(MARKET_PULSE_FALLBACK.NIFTY_SMALLCAP250?.price > 0);
    assert.equal(INDIA_PEER_PE_CHARTS.length, 5);
    const ids = new Set(INDIA_PEER_PE_CHARTS.map((c) => c.id));
    for (const id of ['msci_india_sc', 'smin', 'midcap150', 'smallcap250', 'inco']) {
      assert.ok(ids.has(id), `Missing India peer P/E chart ${id}`);
    }
    for (const c of INDIA_PEER_PE_CHARTS) {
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

describe('High-frequency economic indicators', () => {
  it('contains all 12 India indicators including auto, EV, jewellery, power, air, and credit', () => {
    assert.equal(HIGH_FREQUENCY_INDICATORS.length, 12);
    const ids = new Set(HIGH_FREQUENCY_INDICATORS.map((i) => i.id));
    for (const req of ['gdp', 'iip', 'pmi', 'upi', 'cpi_repo', 'forex', 'auto_sales', 'ev_sales', 'jewellery', 'power_demand', 'air_traffic', 'credit_growth']) {
      assert.ok(ids.has(req), `Missing India HFI ${req}`);
    }
    for (const ind of HIGH_FREQUENCY_INDICATORS) {
      assert.ok(ind.series.length >= 6, `${ind.id} series too short`);
      assert.ok(ind.series.every((pt) => Number.isFinite(pt.value)));
      if (ind.secondarySeries) {
        assert.equal(ind.secondarySeries.length, ind.series.length);
      }
    }
  });
});
