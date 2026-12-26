import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildPdfReportMeta,
  formatExportTimestamp,
  renderPdfReportHeaderHtml,
  sanitizeFilenameSegment,
} from '../src/utils/pdfExport.js';

const FIXED_DATE = new Date('2026-12-26T14:30:00Z');

test('sanitizeFilenameSegment strips invalid chars and truncates cleanly', () => {
  assert.equal(sanitizeFilenameSegment('  NIFTY 50 / INCO  '), 'NIFTY-50-INCO');
  assert.equal(sanitizeFilenameSegment('NDIA.AX'), 'NDIA.AX');
  assert.equal(sanitizeFilenameSegment('***///...'), 'export');
  assert.equal(sanitizeFilenameSegment('A'.repeat(60), 12), 'A'.repeat(12));
  assert.equal(sanitizeFilenameSegment('hello---world...'), 'hello-world');
});

test('formatExportTimestamp returns ISO date and readable display string', () => {
  const ts = formatExportTimestamp(FIXED_DATE);
  assert.match(ts.isoDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(ts.display.length > 5);
});

test('buildPdfReportMeta generates Single-Stock metadata with slope comparison and filters', () => {
  const meta = buildPdfReportMeta(
    {
      route: 'home',
      mode: 'single',
      single: {
        fund: { ticker: 'NIFTY50', shortName: 'NIFTY 50' },
        indexLevelFormatted: '25,660.25',
        selectedSymbol: 'HDFCBANK',
        selectedName: 'HDFC Bank Ltd.',
        weightPct: '11.09%',
        changePctFormatted: '+2.00%',
        compareSymbol: 'RELIANCE',
        explorerTab: 'ranking',
        sectorFilter: 'Financial Services',
        searchFilter: 'HDFC',
        isDirtyData: true,
      },
    },
    FIXED_DATE
  );

  assert.equal(meta.badge, 'SINGLE-STOCK SENSITIVITY');
  assert.match(meta.title, /NIFTY 50.*HDFCBANK/);
  assert.match(meta.subtitle, /Custom dataset/);
  assert.match(meta.filename, /^ETF-Impact_NIFTY50_HDFCBANK_vs_RELIANCE_\d{4}-\d{2}-\d{2}$/);
  const map = Object.fromEntries(meta.metaItems.map((i) => [i.label, i.value]));
  assert.equal(map['Compared Slope'], 'RELIANCE');
  assert.equal(map['Active Explorer'], 'Sensitivity Rank');
  assert.match(map['Filters'], /Financial Services/);
  assert.match(map['Filters'], /HDFC/);
});

test('buildPdfReportMeta generates Multi-Stock Scenario metadata sorted by |changePct|', () => {
  const meta = buildPdfReportMeta(
    {
      route: 'home',
      mode: 'scenario',
      scenario: {
        fund: { ticker: 'INCO', shortName: 'INCO ETF' },
        indexLevelFormatted: '$65.31',
        movers: [
          { symbol: 'A', changePct: 1 },
          { symbol: 'B', changePct: -8 },
          { symbol: 'C', changePct: 5 },
          { symbol: 'D', changePct: -3 },
          { symbol: 'E', changePct: 2 },
          { symbol: 'F', changePct: -4 },
          { symbol: 'G', changePct: 0.5 },
        ],
        isDirtyData: false,
      },
    },
    FIXED_DATE
  );

  assert.equal(meta.badge, 'MULTI-STOCK SCENARIO');
  assert.match(meta.filename, /^ETF-Impact_Scenario_INCO_7movers_\d{4}-\d{2}-\d{2}$/);
  const map = Object.fromEntries(meta.metaItems.map((i) => [i.label, i.value]));
  assert.equal(map['Active Movers'], '7');
  assert.match(map['Top Movers'], /^B -8\.0%, C \+5\.0%/);
  assert.match(map['Top Movers'], /\+1 more$/);
});

test('buildPdfReportMeta generates ETF Overlap metadata with allocations, pairs, and filters', () => {
  const meta = buildPdfReportMeta(
    {
      route: 'home',
      mode: 'overlap',
      overlap: {
        inputMode: 'amount',
        chartFilter: 'overlap',
        tableFilter: 'overlap',
        tableFilterLabel: 'Overlapping (12)',
        searchQuery: 'ETERNAL',
        allocations: [
          { id: 'NDIA', ticker: 'NDIA.AX', amount: 60000, sharePct: 60 },
          { id: 'INCO', ticker: 'INCO', amount: 40000, sharePct: 40 },
        ],
        pairwiseOverlaps: [
          { pair: 'NDIA.AX × INCO', overlapPct: 22.4, sharedCount: 12 },
        ],
        summary: {
          uniqueStockCount: 67,
          overlapStockCount: 12,
          overlapWeightPct: 38.5,
        },
        displayedCount: 1,
        totalCount: 67,
      },
    },
    FIXED_DATE
  );

  assert.equal(meta.badge, 'ETF OVERLAP & X-RAY');
  assert.match(meta.subtitle, /2 holdings.*67 unique.*12 overlapping/);
  assert.match(meta.filename, /^ETF-Overlap_NDIA\.AX-INCO_\d{4}-\d{2}-\d{2}$/);
  const map = Object.fromEntries(meta.metaItems.map((i) => [i.label, i.value]));
  assert.match(map['Portfolio Mix'], /NDIA\.AX \$60,000 \(60\.0%\)/);
  assert.match(map['Portfolio Mix'], /INCO \$40,000 \(40\.0%\)/);
  assert.equal(map['Pairwise Overlap'], 'NDIA.AX × INCO: 22.4% (12 shared)');
  assert.equal(map['Overlapping Exposure'], '12 stocks (38.5% of portfolio)');
  assert.equal(map['Chart View'], 'Overlapping Only');
  assert.equal(map['Holdings Table'], 'Overlapping (12) · Search: "ETERNAL" (1 of 67 rows)');
});

test('buildPdfReportMeta generates Performance Comparison metadata with FITO & currencies', () => {
  const meta = buildPdfReportMeta(
    {
      route: 'stock',
      stock: {
        primary: { displaySymbol: 'INCO', name: 'Columbia India Consumer ETF', nativeCurrency: 'USD' },
        compared: [
          { displaySymbol: 'NDIA.AX', name: 'Global X India Nifty 50 ETF', nativeCurrency: 'AUD' },
          { displaySymbol: 'SPY', name: 'SPDR S&P 500 ETF', nativeCurrency: 'USD' },
        ],
        currencyMode: 'AUD',
        timeframe: '5Y',
        scaleMode: 'growth',
        returnBasis: 'fito',
        fitoRatePct: 15,
        dataSource: 'Live Yahoo Finance data (15m cache)',
      },
    },
    FIXED_DATE
  );

  assert.equal(meta.badge, 'PERFORMANCE COMPARISON');
  assert.match(meta.title, /Performance & Currency Comparison — INCO/);
  assert.match(meta.subtitle, /vs NDIA\.AX, SPY/);
  assert.match(meta.filename, /^Comparison_INCO_vs_NDIA\.AX-SPY_AUD_5Y_\d{4}-\d{2}-\d{2}$/);
  const map = Object.fromEntries(meta.metaItems.map((i) => [i.label, i.value]));
  assert.equal(map['Primary Asset'], 'INCO (USD)');
  assert.equal(map['Comparing'], 'NDIA.AX (AUD), SPY (USD)');
  assert.equal(map['Currency'], 'AUD');
  assert.equal(map['Chart Scale'], 'Growth of 10,000');
  assert.equal(map['Return Basis'], 'Total Return + FITO (15%)');
  assert.equal(map['Data Source'], 'Live Yahoo Finance data (15m cache)');
});

test('buildPdfReportMeta generates Macro Dashboard metadata', () => {
  const meta = buildPdfReportMeta(
    {
      route: 'macro',
      macro: {
        country: 'aus',
        countryName: 'Australia',
        pageTitle: 'Australia Macro & Market Indicators',
        category: 'valuation',
        peHorizon: '5y',
      },
    },
    FIXED_DATE
  );

  assert.equal(meta.badge, 'MACRO & MARKET INDICATORS');
  assert.equal(meta.title, 'Australia Macro & Market Indicators');
  assert.match(meta.filename, /^Macro_Australia_valuation_\d{4}-\d{2}-\d{2}$/);
  const map = Object.fromEntries(meta.metaItems.map((i) => [i.label, i.value]));
  assert.equal(map['Category Filter'], 'P/E & EPS');
  assert.equal(map['Valuation History'], '5Y');
});

test('buildPdfReportMeta generates Retirement Calculator metadata', () => {
  const meta = buildPdfReportMeta(
    {
      route: 'retirement',
      retirement: {
        country: 'aus',
        valueMode: 'real',
        wealthScope: 'networth',
        inputs: { currentAge: 45, retireAge: 60, lifeExpectancy: 90 },
      },
    },
    FIXED_DATE
  );

  assert.equal(meta.badge, 'RETIREMENT PROJECTION');
  assert.equal(meta.title, 'Retirement Calculator — Australia (A$)');
  assert.match(meta.filename, /^Retirement_Australia_real_\d{4}-\d{2}-\d{2}$/);
  const map = Object.fromEntries(meta.metaItems.map((i) => [i.label, i.value]));
  assert.equal(map['Display Mode'], "Today's Money (Real)");
  assert.equal(map['Wealth Scope'], 'Incl. Home Equity');
  assert.equal(map['Planning Horizon'], 'Age 45 → Retire 60 → Plan to 90');
});

test('buildPdfReportMeta generates Net Worth Calculator metadata', () => {
  const meta = buildPdfReportMeta(
    {
      route: 'networth',
      networth: {
        valueMode: 'real',
        inputs: {
          currentAge: 45,
          retireAge: 65,
          projectToAge: 80,
          salary: 150000,
          superBalance: 140000,
          sgRatePct: 12,
          salarySacrifice: 14000,
          homeValue: 720000,
          surplusStrategy: 'offset_then_invest',
          debt2Strategy: 'at_term',
          debtTermYears: 28,
        },
      },
    },
    FIXED_DATE
  );

  assert.equal(meta.badge, 'NET WORTH PROJECTION');
  assert.match(meta.title, /Age 45 → Retire 65/);
  assert.match(meta.filename, /^NetWorth_Age45_Retire65_real_\d{4}-\d{2}-\d{2}$/);
  const map = Object.fromEntries(meta.metaItems.map((i) => [i.label, i.value]));
  assert.equal(map['Planning Horizon'], 'Age 45 → Retire 65 → Age 80');
  assert.equal(map['Surplus Strategy'], 'Fill Offset First, then Savings');
  assert.equal(map['Debt 2 Strategy'], 'Pay at 28-Yr Term');
});

test('renderPdfReportHeaderHtml escapes HTML safely and emits expected structure', () => {
  const html = renderPdfReportHeaderHtml({
    badge: 'TEST <BADGE>',
    title: 'A & B "Title"',
    subtitle: 'Sub <script>alert(1)</script>',
    exportedAt: 'Dec 26, 2026',
    metaItems: [{ label: 'Filter <1>', value: 'X & "Y"' }],
  });

  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('TEST &lt;BADGE&gt;'));
  assert.ok(html.includes('A &amp; B &quot;Title&quot;'));
  assert.ok(html.includes('Sub &lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('pdf-report-top'));
  assert.ok(html.includes('pdf-meta-item'));
  assert.ok(html.includes('Filter &lt;1&gt;'));
  assert.ok(html.includes('X &amp; &quot;Y&quot;'));
});
