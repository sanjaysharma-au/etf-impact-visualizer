import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ADR_PAIR_IDS,
  FITO_ELIGIBLE_IDS,
  FX_SERIES,
  HISTORY_DATES,
  MSCI_INDEX_MAP,
  QUICK_ADR_IDS,
  QUICK_BENCHMARK_IDS,
  QUICK_ETF_IDS,
  buildAssetCatalog,
  getYahooSymbol,
} from '../src/data/marketHistory.js';
import {
  MIDCAP150_PRE2019_MONTHLY,
  MIDCAP150_PRE2019_WEEKLY,
} from '../src/data/midcap150History.js';
import {
  alignMarketSeries,
  applyFitoOverlay,
  calcAdrPremiumMetrics,
  calcSeriesMetrics,
  convertPriceSeries,
  dedupeDividends,
  formatAssetPrice,
  getFxRate,
  sliceDateRange,
  snapToMonthStart,
  snapToTradingWeekMonday,
  spliceBackfillSeries,
} from '../src/engine/performance.js';

describe('FX rate conversion math', () => {
  const fx = { usdInr: 80, usdAud: 1.6 };

  it('returns 1 for RAW or identical currencies', () => {
    assert.equal(getFxRate('INR', 'RAW', fx), 1);
    assert.equal(getFxRate('USD', 'USD', fx), 1);
    assert.equal(getFxRate('AUD', 'AUD', fx), 1);
    assert.equal(getFxRate('INR', 'INR', fx), 1);
  });

  it('converts accurately across USD, AUD, and INR', () => {
    assert.ok(Math.abs(getFxRate('USD', 'INR', fx) - 80) < 1e-9);
    assert.ok(Math.abs(getFxRate('INR', 'USD', fx) - 1 / 80) < 1e-9);
    assert.ok(Math.abs(getFxRate('USD', 'AUD', fx) - 1.6) < 1e-9);
    assert.ok(Math.abs(getFxRate('AUD', 'USD', fx) - 1 / 1.6) < 1e-9);
    // 1 AUD = 80 / 1.6 = 50 INR
    assert.ok(Math.abs(getFxRate('AUD', 'INR', fx) - 50) < 1e-9);
    assert.ok(Math.abs(getFxRate('INR', 'AUD', fx) - 1 / 50) < 1e-9);
  });
});

describe('Date-by-date price series currency conversion', () => {
  const fxSeries = [
    { usdInr: 75, usdAud: 1.5 },
    { usdInr: 80, usdAud: 1.6 },
    { usdInr: 90, usdAud: 1.5 },
  ];

  it('preserves raw prices untouched in RAW mode', () => {
    const res = convertPriceSeries({
      prices: [1500, 1600, 1800],
      nativeCurrency: 'INR',
      targetCurrency: 'RAW',
      fxSeries,
    });
    assert.equal(res.isConverted, false);
    assert.equal(res.displayCurrency, 'INR');
    assert.deepEqual(res.prices, [1500, 1600, 1800]);
  });

  it('converts INR stock prices to USD date-by-date using historical FX', () => {
    // 1500 / 75 = 20, 1600 / 80 = 20, 1800 / 90 = 20 -> flat 0% in USD despite +20% in INR!
    const res = convertPriceSeries({
      prices: [1500, 1600, 1800],
      nativeCurrency: 'INR',
      targetCurrency: 'USD',
      fxSeries,
    });
    assert.equal(res.isConverted, true);
    assert.equal(res.displayCurrency, 'USD');
    for (const p of res.prices) {
      assert.ok(Math.abs(p - 20) < 1e-9);
    }
  });

  it('converts USD index prices to INR and AUD date-by-date', () => {
    const toInr = convertPriceSeries({
      prices: [100, 110, 120],
      nativeCurrency: 'USD',
      targetCurrency: 'INR',
      fxSeries,
    });
    assert.deepEqual(toInr.prices, [7500, 8800, 10800]);

    const toAud = convertPriceSeries({
      prices: [100, 110, 120],
      nativeCurrency: 'USD',
      targetCurrency: 'AUD',
      fxSeries,
    });
    assert.ok(Math.abs(toAud.prices[0] - 150) < 1e-9);
    assert.ok(Math.abs(toAud.prices[1] - 176) < 1e-9);
    assert.ok(Math.abs(toAud.prices[2] - 180) < 1e-9);
  });
});

describe('Performance metrics & FX decomposition', () => {
  it('computes exact total return, native return, FX impact, and drawdown', () => {
    const dates = ['2025-12-17', '2026-06-17', '2026-12-17'];
    // Native INR stock rises +20% (1000 -> 1200 -> 1200)
    // Converted to USD with INR weakening: 1000/80=12.5 -> 1200/80=15 -> 1200/96=12.5 (0% USD return)
    const m = calcSeriesMetrics({
      dates,
      nativePrices: [1000, 1200, 1200],
      displayPrices: [12.5, 15, 12.5],
      nativeCurrency: 'INR',
      displayCurrency: 'USD',
      isConverted: true,
    });

    assert.ok(Math.abs(m.nativeReturnPct - 20) < 1e-9);
    assert.ok(Math.abs(m.totalReturnPct - 0) < 1e-9);
    assert.ok(Math.abs(m.fxImpactPct - -20) < 1e-9);
    // Max drawdown from 15 -> 12.5 = -16.6667%
    assert.ok(Math.abs(m.maxDrawdownPct - ((12.5 / 15 - 1) * 100)) < 1e-6);
    assert.ok(Math.abs(m.growthOf10k - 10000) < 1e-6);
    assert.ok(m.cagrPct !== null && Math.abs(m.cagrPct) < 1e-6);
  });

  it('formats index points in raw mode vs currency symbols when converted', () => {
    assert.equal(formatAssetPrice(6845.5, 'USD', { isIndex: true, isRawMode: true }), '6,845.50');
    assert.equal(formatAssetPrice(6845.5, 'USD', { isIndex: true, isRawMode: false }), '$6,845.50');
    assert.equal(formatAssetPrice(31.82, 'AUD', { isIndex: false, isRawMode: false }), 'A$31.82');
    assert.equal(formatAssetPrice(1785, 'INR', { isIndex: false, isRawMode: true }), '₹1,785.00');
  });
});

describe('Market history catalog & timeframe slicing', () => {
  it('builds consistent weekly series for all fund stocks, benchmarks, and global stocks', () => {
    const catalog = buildAssetCatalog(null);
    assert.ok(HISTORY_DATES.length >= 250);
    assert.equal(FX_SERIES.length, HISTORY_DATES.length);
    assert.equal(HISTORY_DATES[HISTORY_DATES.length - 1], '2026-12-17');

    // Every quick benchmark exists
    for (const id of QUICK_BENCHMARK_IDS) {
      assert.ok(catalog.has(id), `Missing benchmark ${id}`);
    }
    assert.ok(catalog.has('HDFCBANK'));
    assert.ok(catalog.has('ETERNAL'));
    assert.ok(catalog.has('AAPL'));
    assert.ok(catalog.has('CBA'));

    // Every asset series matches HISTORY_DATES length and has positive prices
    for (const asset of catalog.values()) {
      assert.equal(asset.prices.length, HISTORY_DATES.length, `${asset.id} series length mismatch`);
      for (const p of asset.prices) {
        assert.ok(Number.isFinite(p) && p > 0, `${asset.id} has non-positive price ${p}`);
      }
      assert.ok(
        Math.abs(asset.prices[asset.prices.length - 1] - asset.latestPrice) < 1e-6,
        `${asset.id} final price must match latestPrice`
      );
    }
  });

  it('scales stock historical series dynamically when user edits live reference prices', () => {
    const customStates = {
      nifty50: {
        indexLevel: 30000,
        stocks: [{ symbol: 'HDFCBANK', name: 'HDFC Bank Ltd.', sector: 'Financial Services', weight: 100, price: 2000 }],
      },
      inco: {
        indexLevel: 70,
        stocks: [{ symbol: 'ETERNAL', name: 'Eternal Ltd.', sector: 'E-Commerce & Tech', weight: 100, price: 300 }],
      },
    };
    const catalog = buildAssetCatalog(customStates);
    const hdfc = catalog.get('HDFCBANK');
    const nifty = catalog.get('NIFTY50');
    const inco = catalog.get('INCO');
    assert.ok(Math.abs(hdfc.prices[hdfc.prices.length - 1] - 2000) < 1e-6);
    assert.ok(Math.abs(nifty.prices[nifty.prices.length - 1] - 30000) < 1e-6);
    assert.ok(Math.abs(inco.prices[inco.prices.length - 1] - 70) < 1e-6);
  });

  it('slices dates properly across all supported timeframes', () => {
    const r1m = sliceDateRange(HISTORY_DATES, '1M');
    const r1y = sliceDateRange(HISTORY_DATES, '1Y');
    const r5y = sliceDateRange(HISTORY_DATES, '5Y');
    const r7y = sliceDateRange(HISTORY_DATES, '7Y');
    const r10y = sliceDateRange(HISTORY_DATES, '10Y');
    const rMax = sliceDateRange(HISTORY_DATES, 'MAX');
    assert.ok(r1m.dates.length >= 4 && r1m.dates.length <= 7);
    assert.ok(r1y.dates.length >= 50 && r1y.dates.length <= 55);
    assert.equal(r5y.dates.length, HISTORY_DATES.length);
    assert.equal(r7y.dates.length, HISTORY_DATES.length);
    assert.equal(r10y.dates.length, HISTORY_DATES.length);
    assert.equal(rMax.dates.length, HISTORY_DATES.length);
    assert.equal(rMax.startIdx, 0);
  });

  it('includes comparable ETFs across USD, AUD, and INR with valid currency conversions', () => {
    const catalog = buildAssetCatalog(null);
    const expectedCurrencies = {
      INDY: 'USD',
      NDIA: 'AUD',
      SMIN: 'USD',
      IIND: 'AUD',
      INCO: 'USD',
      INDA: 'USD',
      EPI: 'USD',
      SPY: 'USD',
      QQQ: 'USD',
      VAS: 'AUD',
      NDQ: 'AUD',
      NIFTYBEES: 'INR',
    };
    assert.deepEqual(QUICK_ETF_IDS, Object.keys(expectedCurrencies));
    for (const [id, currency] of Object.entries(expectedCurrencies)) {
      const asset = catalog.get(id);
      assert.ok(asset, `Missing ETF ${id}`);
      assert.equal(asset.category, 'etf', `${id} should have category 'etf'`);
      assert.equal(asset.nativeCurrency, currency, `${id} nativeCurrency mismatch`);
      assert.equal(asset.prices.length, HISTORY_DATES.length, `${id} series length mismatch`);

      for (const target of ['RAW', 'USD', 'AUD', 'INR']) {
        const conv = convertPriceSeries({
          prices: asset.prices,
          nativeCurrency: asset.nativeCurrency,
          targetCurrency: target,
          fxSeries: FX_SERIES,
        });
        assert.equal(conv.prices.length, HISTORY_DATES.length);
        assert.equal(conv.displayCurrency, target === 'RAW' ? currency : target);
        assert.ok(conv.prices.every((p) => Number.isFinite(p) && p > 0));
      }
    }
  });

  it('includes paired India ADRs and NSE underlyings with clean cross-currency conversions', () => {
    const catalog = buildAssetCatalog(null);
    const expectedPairs = [
      { adrId: 'HDB', underlyingId: 'HDFCBANK' },
      { adrId: 'IBN', underlyingId: 'ICICIBANK' },
      { adrId: 'RDY', underlyingId: 'DRREDDY' },
      { adrId: 'INFY_ADR', underlyingId: 'INFY' },
    ];
    assert.deepEqual(QUICK_ADR_IDS, expectedPairs.map((p) => p.adrId));

    for (const { adrId, underlyingId } of expectedPairs) {
      const adr = catalog.get(adrId);
      const underlying = catalog.get(underlyingId);
      assert.ok(adr, `Missing ADR ${adrId}`);
      assert.ok(underlying, `Missing underlying ${underlyingId}`);
      assert.equal(adr.category, 'adr');
      assert.equal(adr.nativeCurrency, 'USD');
      assert.equal(adr.underlyingId, underlyingId);
      assert.ok(adr.adrRatio);
      assert.equal(underlying.adrId, adrId);
      assert.equal(underlying.nativeCurrency, 'INR');
      assert.equal(adr.prices.length, HISTORY_DATES.length);
      assert.equal(underlying.prices.length, HISTORY_DATES.length);

      for (const target of ['RAW', 'USD', 'AUD', 'INR']) {
        const conv = convertPriceSeries({
          prices: adr.prices,
          nativeCurrency: adr.nativeCurrency,
          targetCurrency: target,
          fxSeries: FX_SERIES,
        });
        assert.equal(conv.prices.length, HISTORY_DATES.length);
        assert.equal(conv.displayCurrency, target === 'RAW' ? 'USD' : target);
        assert.ok(conv.prices.every((p) => Number.isFinite(p) && p > 0));
      }
    }
  });

  it('links INDY, NDIA.AX, SMIN, and IIND.AX to their exact underlying indexes for drag tracking', () => {
    const catalog = buildAssetCatalog(null);
    const dragPairs = [
      { etfId: 'INDY', etfCur: 'USD', indexId: 'NIFTY50', indexCur: 'INR', mer: 0.65 },
      { etfId: 'NDIA', etfCur: 'AUD', indexId: 'NIFTY50', indexCur: 'INR', mer: 0.69 },
      { etfId: 'SMIN', etfCur: 'USD', indexId: 'MSCI_INDIA_SC', indexCur: 'USD', mer: 0.74 },
      { etfId: 'IIND', etfCur: 'AUD', indexId: 'SOL_INDIA_QUAL', indexCur: 'AUD', mer: 0.8 },
    ];

    for (const { etfId, etfCur, indexId, indexCur, mer } of dragPairs) {
      const etf = catalog.get(etfId);
      const idx = catalog.get(indexId);
      assert.ok(etf, `Missing ETF ${etfId}`);
      assert.ok(idx, `Missing underlying index ${indexId}`);
      assert.equal(etf.nativeCurrency, etfCur);
      assert.equal(idx.nativeCurrency, indexCur);
      assert.equal(etf.trackedIndexId, indexId);
      assert.equal(etf.expenseRatioPct, mer);
      assert.ok(idx.trackedByEtfIds.includes(etfId), `${indexId} should link back to ${etfId}`);
      assert.equal(idx.prices.length, HISTORY_DATES.length);
      assert.ok(idx.prices.every((p) => Number.isFinite(p) && p > 0));

      for (const target of ['RAW', 'USD', 'AUD', 'INR']) {
        const conv = convertPriceSeries({
          prices: idx.prices,
          nativeCurrency: idx.nativeCurrency,
          targetCurrency: target,
          fxSeries: FX_SERIES,
        });
        assert.equal(conv.prices.length, HISTORY_DATES.length);
        assert.ok(conv.prices.every((p) => Number.isFinite(p) && p > 0));
      }
    }
  });
});

describe('Live market series alignment & Yahoo ticker mapping', () => {
  it('snaps weekly bar dates to their trading week Monday', () => {
    assert.equal(snapToTradingWeekMonday('2026-12-20'), '2026-12-21'); // Sunday -> next Monday
    assert.equal(snapToTradingWeekMonday('2026-12-21'), '2026-12-21'); // Monday -> unchanged
    assert.equal(snapToTradingWeekMonday('2026-12-23'), '2026-12-21'); // Wednesday -> Monday
    assert.equal(snapToTradingWeekMonday('2026-12-26'), '2026-12-21'); // Saturday -> Monday
  });

  it('snaps monthly bar dates to the 1st of the intended month', () => {
    assert.equal(snapToMonthStart('2026-10-31'), '2026-11-01');
    assert.equal(snapToMonthStart('2026-08-31'), '2026-09-01');
    assert.equal(snapToMonthStart('2026-12-01'), '2026-12-01');
    assert.equal(snapToMonthStart('2026-12-18'), '2026-12-01');
    assert.equal(snapToMonthStart('2025-12-31'), '2026-01-01');
  });

  it('aligns staggered international dates, clips to common start, and carries forward', () => {
    const aligned = alignMarketSeries({
      rawSeriesById: {
        A: [
          { date: '2026-12-01', price: 100 },
          { date: '2026-12-02', price: 105 },
          { date: '2026-12-04', price: 110 },
        ],
        B: [
          { date: '2026-12-02', price: 50 },
          { date: '2026-12-03', price: 52 },
          { date: '2026-12-04', price: 54 },
        ],
      },
      fxInrSeries: [
        { date: '2026-12-01', price: 90 },
        { date: '2026-12-03', price: 92 },
      ],
      fxAudSeries: [
        { date: '2026-12-01', price: 1.5 },
        { date: '2026-12-04', price: 1.55 },
      ],
    });

    // Latest first date across A (12-01), B (12-02), FX (12-01) is 2026-12-02
    assert.deepEqual(aligned.dates, ['2026-12-02', '2026-12-03', '2026-12-04']);
    // A carries forward 105 on 12-03; B carries forward 50 on 12-02 (actually exact)
    assert.deepEqual(aligned.pricesById.A, [105, 105, 110]);
    assert.deepEqual(aligned.pricesById.B, [50, 52, 54]);
    // FX carries forward properly
    assert.deepEqual(
      aligned.fxSeries.map((f) => f.usdInr),
      [90, 92, 92]
    );
    assert.deepEqual(
      aligned.fxSeries.map((f) => f.usdAud),
      [1.5, 1.5, 1.55]
    );
  });

  it('maps indexes, ETFs, global stocks, NSE stocks, and TATAMOTORS correctly', () => {
    assert.equal(getYahooSymbol('SP500'), '^GSPC');
    assert.equal(getYahooSymbol('NIFTY50'), '^NSEI');
    assert.equal(getYahooSymbol('NIFTY_MIDCAP150'), 'NIFTYMIDCAP150.NS');
    assert.equal(getYahooSymbol('NIFTY_SMALLCAP250'), 'NIFTYSMLCAP250.NS');
    assert.equal(getYahooSymbol('NASDAQ100'), '^NDX');
    const cat = buildAssetCatalog(null);
    for (const id of ['NIFTY_MIDCAP150', 'NIFTY_SMALLCAP250']) {
      const idx = cat.get(id);
      assert.ok(idx, `Missing index ${id} in catalog`);
      assert.equal(idx.category, 'index');
      assert.equal(idx.nativeCurrency, 'INR');
    }
    assert.equal(getYahooSymbol('ASX200'), '^AXJO');
    assert.equal(getYahooSymbol('INCO'), 'INCO');
    assert.equal(getYahooSymbol('INDA'), 'INDA');
    assert.equal(getYahooSymbol('VAS'), 'VAS.AX');
    assert.equal(getYahooSymbol('IIND'), 'IIND.AX');
    assert.equal(getYahooSymbol('INDY'), 'INDY');
    assert.equal(getYahooSymbol('NDIA'), 'NDIA.AX');
    assert.equal(getYahooSymbol('SMIN'), 'SMIN');
    assert.equal(getYahooSymbol('SOL_INDIA_QUAL'), 'DE000SLA7YW2.SG');
    assert.equal(MSCI_INDEX_MAP.MSCI_INDIA_SC.code, '655072');
    assert.equal(getYahooSymbol('NIFTYBEES'), 'NIFTYBEES.NS');
    assert.equal(getYahooSymbol('AAPL'), 'AAPL');
    assert.equal(getYahooSymbol('CBA'), 'CBA.AX');
    assert.equal(getYahooSymbol('HDFCBANK'), 'HDFCBANK.NS');
    assert.equal(getYahooSymbol('HDB'), 'HDB');
    assert.equal(getYahooSymbol('ICICIBANK'), 'ICICIBANK.NS');
    assert.equal(getYahooSymbol('IBN'), 'IBN');
    assert.equal(getYahooSymbol('DRREDDY'), 'DRREDDY.NS');
    assert.equal(getYahooSymbol('RDY'), 'RDY');
    assert.equal(getYahooSymbol('INFY'), 'INFY.NS');
    assert.equal(getYahooSymbol('INFY_ADR'), 'INFY');
    assert.equal(getYahooSymbol('TATAMOTORS'), 'TMPV.NS');
  });
});

describe('FITO gross-up & Yahoo dividend deduplication', () => {
  it('deduplicates Yahoo duplicate dividends within 2 days and ~8% amount', () => {
    const deduped = dedupeDividends([
      { date: '2026-07-03', amount: 1.242021 },
      { date: '2025-06-30', amount: 1.335469 },
      { date: '2026-07-02', amount: 1.277465 },
      { date: '2026-12-15', amount: 0.95 },
    ]);
    assert.equal(deduped.length, 3);
    assert.equal(deduped[0].date, '2025-06-30');
    assert.equal(deduped[1].date, '2026-07-02');
    assert.equal(deduped[2].date, '2026-12-15');
  });

  it('applies exact FITO gross-up, ignores pre-window divs, and pins final price', () => {
    const points = [
      { date: '2025-01-01', close: 100, adj: 95 },
      { date: '2025-07-01', close: 100, adj: 100 },
      { date: '2026-01-01', close: 110, adj: 110 },
    ];
    const dividends = [
      { date: '2025-01-01', amount: 5 }, // On start date -> ignored
      { date: '2025-07-01', amount: 8.5 }, // FITO @ 15% = 8.5 * 0.15 / 0.85 = 1.5
    ];

    const r15 = applyFitoOverlay({ points, dividends, fitoTaxRate: 0.15 });
    assert.equal(r15.meta.divCount, 1);
    assert.ok(Math.abs(r15.meta.totalFitoPerUnit - 1.5) < 1e-4);
    assert.ok(Math.abs(r15.prices[r15.prices.length - 1] - 110) < 1e-6);
    assert.ok(r15.meta.fitoBoostPct > 0);

    const r20 = applyFitoOverlay({ points, dividends, fitoTaxRate: 0.2 });
    assert.ok(r20.meta.fitoBoostPct > r15.meta.fitoBoostPct);

    const r0 = applyFitoOverlay({ points, dividends, fitoTaxRate: 0 });
    assert.equal(r0.meta.fitoBoostPct, 0);
    assert.deepEqual(r0.prices, points.map((p) => p.adj));
  });

  it('marks only foreign ETFs/ADRs as FITO eligible', () => {
    for (const id of ['NDIA', 'IIND', 'INDY', 'SMIN', 'HDB', 'IBN']) {
      assert.ok(FITO_ELIGIBLE_IDS.has(id), `${id} should be FITO eligible`);
    }
    for (const id of ['NIFTY50', 'MSCI_INDIA_SC', 'SOL_INDIA_QUAL', 'NIFTYBEES', 'VAS']) {
      assert.equal(FITO_ELIGIBLE_IDS.has(id), false, `${id} should not be FITO eligible`);
    }
  });
});

describe('ADR parity & premium metrics', () => {
  it('computes exact implied parity, premium shift, compression impact, and range', () => {
    const res = calcAdrPremiumMetrics({
      shareRatio: 3,
      nsePricesInr: [1000, 900, 865],
      fxSeries: [{ usdInr: 90 }, { usdInr: 90 }, { usdInr: 92.83 }],
      // Parities: 33.3333, 30.0000, 27.9543
      adrPricesUsd: [36.6666667, 29.7, 28.16],
    });
    assert.ok(res);
    assert.ok(Math.abs(res.startPremiumPct - 10) < 1e-3);
    assert.ok(Math.abs(res.minPremiumPct - -1) < 1e-3);
    assert.ok(Math.abs(res.maxPremiumPct - 10) < 1e-3);
    const expectedEnd = (28.16 / ((3 * 865) / 92.83) - 1) * 100;
    assert.ok(Math.abs(res.endPremiumPct - expectedEnd) < 1e-4);
    const expectedCompression = ((1 + expectedEnd / 100) / 1.1 - 1) * 100;
    assert.ok(Math.abs(res.compressionImpactPct - expectedCompression) < 1e-4);
  });

  it('attaches numeric adrShareRatio and populates ADR_PAIR_IDS for all 4 pairs', () => {
    const catalog = buildAssetCatalog(null);
    for (const id of ['HDB', 'HDFCBANK', 'IBN', 'ICICIBANK', 'RDY', 'DRREDDY', 'INFY_ADR', 'INFY']) {
      assert.ok(ADR_PAIR_IDS.has(id), `Missing ${id} in ADR_PAIR_IDS`);
    }
    const hdb = catalog.get('HDB');
    const hdfc = catalog.get('HDFCBANK');
    assert.equal(hdb.adrShareRatio, 3);
    assert.equal(hdfc.adrShareRatio, 3);
    assert.equal(catalog.get('IBN').adrShareRatio, 2);
    assert.equal(catalog.get('RDY').adrShareRatio, 1);
    assert.equal(catalog.get('INFY_ADR').adrShareRatio, 1);
  });
});

describe('Midcap 150 pre-2019 backfill & spliceBackfillSeries', () => {
  it('provides clean ascending monthly (2005–2018) and weekly (2016–2019) backfill arrays', () => {
    assert.equal(MIDCAP150_PRE2019_MONTHLY.length, 165);
    assert.equal(MIDCAP150_PRE2019_MONTHLY[0].date, '2005-04-01');
    assert.equal(MIDCAP150_PRE2019_MONTHLY.at(-1).date, '2018-12-01');
    for (let i = 0; i < MIDCAP150_PRE2019_MONTHLY.length; i += 1) {
      const p = MIDCAP150_PRE2019_MONTHLY[i];
      assert.ok(Number.isFinite(p.price) && p.price > 0);
      if (i > 0) assert.ok(p.date > MIDCAP150_PRE2019_MONTHLY[i - 1].date);
    }

    assert.ok(MIDCAP150_PRE2019_WEEKLY.length >= 140);
    assert.ok(MIDCAP150_PRE2019_WEEKLY[0].date >= '2016-03-28' && MIDCAP150_PRE2019_WEEKLY[0].date <= '2016-04-10');
    assert.ok(MIDCAP150_PRE2019_WEEKLY.at(-1).date.startsWith('2019-01'));
    for (let i = 0; i < MIDCAP150_PRE2019_WEEKLY.length; i += 1) {
      const p = MIDCAP150_PRE2019_WEEKLY[i];
      assert.ok(Number.isFinite(p.price) && p.price > 0);
      if (i > 0) assert.ok(p.date > MIDCAP150_PRE2019_WEEKLY[i - 1].date);
    }
  });

  it('prepends backfill points strictly before live data and respects minDate', () => {
    const live = [
      { date: '2019-01-14', price: 6233 },
      { date: '2019-01-21', price: 6300 },
    ];
    const backfill = [
      { date: '2016-04-01', price: 4200 },
      { date: '2017-01-02', price: 4800 },
      { date: '2019-01-14', price: 9999 }, // must be dropped in favor of live
      { date: '2019-01-28', price: 8888 }, // after live start — must be dropped
    ];

    const full = spliceBackfillSeries(live, backfill);
    assert.deepEqual(full, [
      { date: '2016-04-01', price: 4200 },
      { date: '2017-01-02', price: 4800 },
      { date: '2019-01-14', price: 6233 },
      { date: '2019-01-21', price: 6300 },
    ]);

    const bounded = spliceBackfillSeries(live, backfill, { minDate: '2016-12-01' });
    assert.deepEqual(bounded, [
      { date: '2017-01-02', price: 4800 },
      { date: '2019-01-14', price: 6233 },
      { date: '2019-01-21', price: 6300 },
    ]);
  });
});
