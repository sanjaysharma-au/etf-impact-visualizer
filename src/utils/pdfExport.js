/**
 * Zero-dependency PDF export & print report header utilities.
 * Uses browser print-to-PDF with @media print styles so SVG charts stay vector-crisp
 * and multi-page tables paginate cleanly.
 */

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function sanitizeFilenameSegment(str, maxLen = 40) {
  const cleaned = String(str ?? '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^A-Za-z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '');
  if (!cleaned) return 'export';
  const sliced = cleaned.slice(0, maxLen).replace(/[-.]+$/g, '');
  return sliced || 'export';
}

export function formatExportTimestamp(date = new Date()) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const isoDate = `${y}-${m}-${day}`;
  let display;
  try {
    display = d.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    display = d.toISOString().replace('T', ' ').slice(0, 16);
  }
  return { isoDate, display };
}

const EXPLORER_TAB_LABELS = {
  treemap: 'Weight Map',
  ranking: 'Sensitivity Rank',
  sectors: 'Sectors',
  table: 'All Stocks Table',
};

const SCALE_MODE_LABELS = {
  return: '% Return',
  growth: 'Growth of 10,000',
  price: 'Price',
};

const OVERLAP_CHART_LABELS = {
  top15: 'Top 15',
  all: 'All Holdings',
  overlap: 'Overlapping Only',
};

const MACRO_CATEGORY_LABELS = {
  all: 'All Categories',
  valuation: 'P/E & EPS',
  fiscal: 'Fiscal & Taxes',
  exports: 'Exports',
  hf: 'High-Frequency',
};

export function buildPdfReportMeta(context = {}, now = new Date()) {
  const { isoDate, display } = formatExportTimestamp(now);
  const route = context.route || 'home';
  const mode = context.mode || 'single';

  if (route === 'stock') {
    const s = context.stock || {};
    const primary = s.primary || { displaySymbol: 'ASSET', name: '', nativeCurrency: '' };
    const compared = Array.isArray(s.compared) ? s.compared : [];
    const currencyMode = s.currencyMode || 'RAW';
    const timeframe = s.timeframe || '1Y';
    const scaleMode = s.scaleMode || 'return';
    const returnBasis = s.returnBasis || 'total';
    const fitoRatePct = Number.isFinite(Number(s.fitoRatePct)) ? Number(s.fitoRatePct) : 15;

    const currencyLabel =
      currencyMode === 'RAW' ? 'Raw (Native)' : currencyMode;
    const basisLabel =
      returnBasis === 'fito'
        ? `Total Return + FITO (${fitoRatePct}%)`
        : returnBasis === 'price'
          ? 'Price Only (Close)'
          : 'Total Return (Adj. Close)';

    const primarySym = sanitizeFilenameSegment(primary.displaySymbol, 20);
    const vsPart = compared.length
      ? `_vs_${compared
          .slice(0, 4)
          .map((c) => sanitizeFilenameSegment(c.displaySymbol, 14))
          .join('-')}`
      : '';

    const metaItems = [
      {
        label: 'Primary Asset',
        value: primary.nativeCurrency
          ? `${primary.displaySymbol} (${primary.nativeCurrency})`
          : primary.displaySymbol,
      },
      {
        label: 'Comparing',
        value: compared.length
          ? compared
              .map((c) =>
                c.nativeCurrency ? `${c.displaySymbol} (${c.nativeCurrency})` : c.displaySymbol
              )
              .join(', ')
          : 'None (solo view)',
      },
      { label: 'Currency', value: currencyLabel },
      { label: 'Timeframe', value: timeframe },
      { label: 'Chart Scale', value: SCALE_MODE_LABELS[scaleMode] || scaleMode },
      { label: 'Return Basis', value: basisLabel },
    ];
    if (s.dataSource) {
      metaItems.push({ label: 'Data Source', value: s.dataSource });
    }

    return {
      badge: 'PERFORMANCE COMPARISON',
      title: `Performance & Currency Comparison — ${primary.displaySymbol}`,
      subtitle: `${primary.name || primary.displaySymbol}${
        compared.length ? ` vs ${compared.map((c) => c.displaySymbol).join(', ')}` : ''
      }`,
      filename: `Comparison_${primarySym}${vsPart}_${sanitizeFilenameSegment(currencyMode, 10)}_${sanitizeFilenameSegment(timeframe, 10)}_${isoDate}`,
      exportedAt: display,
      metaItems,
    };
  }

  if (route === 'macro') {
    const m = context.macro || {};
    const countryName = m.countryName || (m.country === 'us' ? 'United States' : m.country === 'aus' ? 'Australia' : 'India');
    const category = m.category || 'all';
    const categoryLabel = MACRO_CATEGORY_LABELS[category] || category;
    const peHorizon = String(m.peHorizon || '10y').toUpperCase();

    return {
      badge: 'MACRO & MARKET INDICATORS',
      title: m.pageTitle || `${countryName} Macro & Market Indicators`,
      subtitle: `${countryName} · ${categoryLabel} · Valuation History: ${peHorizon}`,
      filename: `Macro_${sanitizeFilenameSegment(countryName, 20)}_${sanitizeFilenameSegment(category, 20)}_${isoDate}`,
      exportedAt: display,
      metaItems: [
        { label: 'Country', value: countryName },
        { label: 'Category Filter', value: categoryLabel },
        { label: 'Valuation History', value: peHorizon },
      ],
    };
  }

  if (route === 'networth') {
    const nw = context.networth || {};
    const inp = nw.inputs || {};
    const valueMode = nw.valueMode === 'nominal' ? 'nominal' : 'real';
    const valueModeLabel = valueMode === 'nominal' ? 'Future Nominal' : "Today's Money (Real)";
    const horizon =
      inp.currentAge != null && inp.retireAge != null && inp.projectToAge != null
        ? `Age ${inp.currentAge} → Retire ${inp.retireAge} → Age ${inp.projectToAge}`
        : '—';
    const surplusLabels = {
      invest_all: '100% Annual Savings → Savings',
      offset_then_invest: 'Fill Offset First, then Savings',
      split_50_50: 'Split 50% Offset / 50% Savings',
    };
    const debt1Labels = {
      at_term: `Normal Repayments (${inp.debtTermYears ?? 28}-Yr Term)`,
      at_retirement: `Pay Off 100% at Retire Age (${inp.retireAge ?? 65})`,
      at_super_access: 'Pay Off 100% at Super Access Age (65)',
    };
    const debt2Every = inp.debt2SliceEveryYears ?? 2;
    const debt2YrSuffix = debt2Every === 1 ? '' : 's';
    const debt2Labels = {
      at_term: `Pay at ${inp.debtTermYears ?? 28}-Yr Term`,
      early_slices: 'Early 5% Slice Buybacks',
      at_retirement: `Clear at Retire Age (${inp.retireAge ?? 65})`,
      at_super_access: 'Pay 100% at Super Access Age (65)',
      slices_from_retirement: `5% Slice Every ${debt2Every} Yr${debt2YrSuffix} from Retire Age (${inp.retireAge ?? 65})`,
      slices_from_super_access: `5% Slice Every ${debt2Every} Yr${debt2YrSuffix} from Super Access Age (65)`,
      slices_from_custom_age: `5% Slice Every ${debt2Every} Yr${debt2YrSuffix} from Age ${inp.debt2SliceStartAge ?? 46}`,
    };

    const metaItems = [
      { label: 'Planning Horizon', value: horizon },
      { label: 'Display Mode', value: valueModeLabel },
      {
        label: 'Salary & Super',
        value: `A$${Number(inp.salary ?? 0).toLocaleString('en-AU')} · Super A$${Number(inp.superBalance ?? 0).toLocaleString('en-AU')} (${inp.sgRatePct ?? 12}% SG + A$${Number(inp.salarySacrifice ?? 0).toLocaleString('en-AU')})`,
      },
      {
        label: 'Surplus Strategy',
        value: surplusLabels[inp.surplusStrategy] || inp.surplusStrategy || 'Offset First',
      },
      {
        label: 'Debt 1 Strategy',
        value: debt1Labels[inp.debt1Strategy] || debt1Labels.at_term,
      },
      {
        label: 'Debt 2 Strategy',
        value: debt2Labels[inp.debt2Strategy] || inp.debt2Strategy || 'Pay at Term',
      },
    ];
    if (inp.annualSavingsOverride != null && String(inp.annualSavingsOverride).trim() !== '') {
      metaItems.push({
        label: 'Annual Savings',
        value: `A$${Number(inp.annualSavingsOverride).toLocaleString('en-AU')}/yr (Manual Override)`,
      });
    }

    return {
      badge: 'NET WORTH PROJECTION',
      title: `Annual Net Worth Calculator — Age ${inp.currentAge ?? 45} → Retire ${inp.retireAge ?? 65}`,
      subtitle: `${valueModeLabel} · Salary A$${Number(inp.salary ?? 0).toLocaleString('en-AU')} · House A$${Number(inp.homeValue ?? 0).toLocaleString('en-AU')}`,
      filename: `NetWorth_Age${inp.currentAge ?? 45}_Retire${inp.retireAge ?? 65}_${valueMode}_${isoDate}`,
      exportedAt: display,
      metaItems,
    };
  }

  if (route === 'retirement') {
    const r = context.retirement || {};
    const isAus = r.country === 'aus';
    const countryLabel = isAus ? 'Australia (A$)' : 'India (₹)';
    const countryFile = isAus ? 'Australia' : 'India';
    const valueMode = r.valueMode === 'nominal' ? 'nominal' : 'real';
    const valueModeLabel = valueMode === 'nominal' ? 'Future Nominal' : "Today's Money (Real)";
    const wealthScope = r.wealthScope === 'networth' ? 'networth' : 'investable';
    const wealthScopeLabel = wealthScope === 'networth' ? 'Incl. Home Equity' : 'Investable + Debt';
    const inp = r.inputs || {};
    const horizon =
      inp.currentAge != null && inp.retireAge != null && inp.lifeExpectancy != null
        ? `Age ${inp.currentAge} → Retire ${inp.retireAge} → Plan to ${inp.lifeExpectancy}`
        : '—';

    return {
      badge: 'RETIREMENT PROJECTION',
      title: `Retirement Calculator — ${countryLabel}`,
      subtitle: `${valueModeLabel} · ${wealthScopeLabel}`,
      filename: `Retirement_${countryFile}_${valueMode}_${isoDate}`,
      exportedAt: display,
      metaItems: [
        { label: 'Country', value: countryLabel },
        { label: 'Display Mode', value: valueModeLabel },
        { label: 'Wealth Scope', value: wealthScopeLabel },
        { label: 'Planning Horizon', value: horizon },
      ],
    };
  }

  if (mode === 'overlap') {
    const o = context.overlap || {};
    const allocations = Array.isArray(o.allocations) ? o.allocations : [];
    const pairwiseOverlaps = Array.isArray(o.pairwiseOverlaps) ? o.pairwiseOverlaps : [];
    const summary = o.summary || {
      uniqueStockCount: 0,
      overlapStockCount: 0,
      overlapWeightPct: 0,
    };
    const isAmount = o.inputMode === 'amount';
    const tickersJoined = allocations.length
      ? allocations
          .slice(0, 5)
          .map((a) => sanitizeFilenameSegment(a.ticker || a.id, 12))
          .join('-')
      : 'Portfolio';

    const mixValue = allocations.length
      ? allocations
          .map((a) => {
            const share = Number(a.sharePct || 0).toFixed(1);
            if (isAmount) {
              const amt = Number(a.amount || 0).toLocaleString('en-US', {
                maximumFractionDigits: 0,
              });
              return `${a.ticker} $${amt} (${share}%)`;
            }
            return `${a.ticker} ${share}%`;
          })
          .join(', ')
      : 'None';

    const metaItems = [{ label: 'Portfolio Mix', value: mixValue }];

    if (pairwiseOverlaps.length > 0) {
      const shown = pairwiseOverlaps
        .slice(0, 4)
        .map((p) => `${p.pair}: ${Number(p.overlapPct || 0).toFixed(1)}% (${p.sharedCount} shared)`);
      if (pairwiseOverlaps.length > 4) {
        shown.push(`+${pairwiseOverlaps.length - 4} more`);
      }
      metaItems.push({ label: 'Pairwise Overlap', value: shown.join(' · ') });
    }

    metaItems.push({
      label: 'Overlapping Exposure',
      value: `${summary.overlapStockCount} stocks (${Number(summary.overlapWeightPct || 0).toFixed(1)}% of portfolio)`,
    });
    metaItems.push({
      label: 'Chart View',
      value: OVERLAP_CHART_LABELS[o.chartFilter] || o.chartFilter || 'Top 15',
    });

    const tableFilterLabel = o.tableFilterLabel || o.tableFilter || 'All';
    const searchPart = o.searchQuery && String(o.searchQuery).trim() ? ` · Search: "${String(o.searchQuery).trim()}"` : '';
    metaItems.push({
      label: 'Holdings Table',
      value: `${tableFilterLabel}${searchPart} (${o.displayedCount ?? 0} of ${o.totalCount ?? 0} rows)`,
    });

    return {
      badge: 'ETF OVERLAP & X-RAY',
      title: 'ETF Overlap & Look-Through X-Ray',
      subtitle: `${allocations.length} holding${allocations.length === 1 ? '' : 's'} · ${summary.uniqueStockCount} unique look-through stocks (${summary.overlapStockCount} overlapping)`,
      filename: `ETF-Overlap_${tickersJoined}_${isoDate}`,
      exportedAt: display,
      metaItems,
    };
  }

  if (mode === 'scenario') {
    const sc = context.scenario || {};
    const fund = sc.fund || { ticker: 'FUND', shortName: 'Fund' };
    const movers = Array.isArray(sc.movers) ? sc.movers : [];
    const sorted = [...movers].sort(
      (a, b) => Math.abs(Number(b.changePct) || 0) - Math.abs(Number(a.changePct) || 0)
    );
    const shownMovers = sorted.slice(0, 6).map((m) => {
      const pct = Number(m.changePct) || 0;
      return `${m.symbol} ${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
    });
    if (sorted.length > 6) {
      shownMovers.push(`+${sorted.length - 6} more`);
    }

    const metaItems = [
      {
        label: 'Fund & Baseline',
        value: `${fund.ticker} (${sc.indexLevelFormatted || ''})${sc.isDirtyData ? ' · Custom' : ''}`,
      },
      { label: 'Active Movers', value: `${movers.length}` },
    ];
    if (shownMovers.length) {
      metaItems.push({ label: 'Top Movers', value: shownMovers.join(', ') });
    }

    return {
      badge: 'MULTI-STOCK SCENARIO',
      title: `${fund.shortName} — Multi-Stock Scenario`,
      subtitle: `Baseline ${sc.indexLevelFormatted || ''} · ${movers.length} active mover${movers.length === 1 ? '' : 's'}${sc.isDirtyData ? ' (Custom dataset)' : ''}`,
      filename: `ETF-Impact_Scenario_${sanitizeFilenameSegment(fund.ticker, 16)}_${movers.length}movers_${isoDate}`,
      exportedAt: display,
      metaItems,
    };
  }

  // Default: Single-Stock Sensitivity view
  const sg = context.single || {};
  const fund = sg.fund || { ticker: 'FUND', shortName: 'Fund' };
  const selectedSymbol = sg.selectedSymbol || 'STOCK';
  const compareSymbol = sg.compareSymbol && sg.compareSymbol !== 'NONE' ? sg.compareSymbol : '';
  const metaItems = [
    {
      label: 'Fund & Baseline',
      value: `${fund.ticker} (${sg.indexLevelFormatted || ''})${sg.isDirtyData ? ' · Custom' : ''}`,
    },
    {
      label: 'Selected Stock',
      value: `${selectedSymbol} (${sg.weightPct || '0.00%'}, ${sg.changePctFormatted || '0.00%'})`,
    },
  ];
  if (compareSymbol) {
    metaItems.push({ label: 'Compared Slope', value: compareSymbol });
  }
  metaItems.push({
    label: 'Active Explorer',
    value: EXPLORER_TAB_LABELS[sg.explorerTab] || sg.explorerTab || 'Weight Map',
  });
  const filterParts = [];
  if (sg.sectorFilter && sg.sectorFilter !== 'ALL') filterParts.push(`Sector: ${sg.sectorFilter}`);
  if (sg.searchFilter && String(sg.searchFilter).trim()) {
    filterParts.push(`Search: "${String(sg.searchFilter).trim()}"`);
  }
  if (filterParts.length) {
    metaItems.push({ label: 'Filters', value: filterParts.join(' · ') });
  }

  return {
    badge: 'SINGLE-STOCK SENSITIVITY',
    title: `${fund.shortName} — Single-Stock Sensitivity (${selectedSymbol})`,
    subtitle: `${sg.selectedName || selectedSymbol} · Baseline ${sg.indexLevelFormatted || ''}${sg.isDirtyData ? ' (Custom dataset)' : ''}`,
    filename: `ETF-Impact_${sanitizeFilenameSegment(fund.ticker, 16)}_${sanitizeFilenameSegment(selectedSymbol, 16)}${compareSymbol ? `_vs_${sanitizeFilenameSegment(compareSymbol, 16)}` : ''}_${isoDate}`,
    exportedAt: display,
    metaItems,
  };
}

export function renderPdfReportHeaderHtml(meta) {
  const items = Array.isArray(meta?.metaItems) ? meta.metaItems : [];
  return `
    <div class="pdf-report-top">
      <div class="pdf-report-brand">
        <strong>ETF Impact Visualizer</strong>
        <span class="pdf-report-badge">${escapeHtml(meta?.badge || '')}</span>
      </div>
      <div class="pdf-report-date">Exported ${escapeHtml(meta?.exportedAt || '')}</div>
    </div>
    <h1 class="pdf-report-title">${escapeHtml(meta?.title || '')}</h1>
    ${meta?.subtitle ? `<p class="pdf-report-sub">${escapeHtml(meta.subtitle)}</p>` : ''}
    ${
      items.length
        ? `<div class="pdf-report-meta">
            ${items
              .map(
                (item) => `
              <div class="pdf-meta-item">
                <span class="pdf-meta-label">${escapeHtml(item.label)}</span>
                <span class="pdf-meta-value">${escapeHtml(item.value)}</span>
              </div>
            `
              )
              .join('')}
          </div>`
        : ''
    }
  `;
}

export function createPdfExporter({ headerEl, getContext, onBeforeExport }) {
  let savedTitle = null;
  let isPrepared = false;

  function preparePrint() {
    if (isPrepared) return;
    isPrepared = true;
    try {
      onBeforeExport?.();
    } catch {
      // Ignore cleanup hook errors so printing still proceeds
    }
    const meta = buildPdfReportMeta(getContext?.() || {});
    if (headerEl) {
      headerEl.innerHTML = renderPdfReportHeaderHtml(meta);
    }
    savedTitle = document.title;
    if (meta.filename) {
      document.title = meta.filename;
    }
  }

  function cleanupPrint() {
    if (savedTitle !== null) {
      document.title = savedTitle;
      savedTitle = null;
    }
    isPrepared = false;
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('beforeprint', preparePrint);
    window.addEventListener('afterprint', cleanupPrint);
  }

  function exportPdf() {
    preparePrint();
    window.print();
  }

  return {
    exportPdf,
    preparePrint,
    cleanupPrint,
  };
}
