/**
 * Interactive SVG Charts for the Annual Net Worth Calculator:
 * 1. Stacked Balance-Sheet Asset Areas + Total Debt + Bold Net Worth line + Milestones
 * 2. Annual Cash Flow & Calculated Savings Stacked Bar Chart
 */

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function niceBounds(minVal, maxVal) {
  const span = Math.max(100, maxVal - minVal);
  const rough = span / 4;
  const pow = Math.pow(10, Math.floor(Math.log10(rough)));
  const frac = rough / pow;
  let nice = 1;
  if (frac <= 1) nice = 1;
  else if (frac <= 2) nice = 2;
  else if (frac <= 2.5) nice = 2.5;
  else if (frac <= 5) nice = 5;
  else nice = 10;
  const step = nice * pow;
  const lo = minVal >= 0 ? 0 : Math.floor(minVal / step) * step;
  const hi = Math.ceil(maxVal / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step * 0.01; v += step) {
    ticks.push(Math.round(v));
  }
  return { lo, hi, ticks };
}

/**
 * Renders stacked asset areas (Home Equity, Super, Investments+Offset) with
 * dashed Total Debt line and bold Net Worth line.
 */
export function renderNetWorthChart(container, opts) {
  const { years, valueMode, milestones = [], formatMoney, onHoverTooltip } = opts;
  if (!years?.length) {
    container.innerHTML = `<div class="empty-chart"><p>No projection data</p></div>`;
    return;
  }

  const width = 860;
  const height = 316;
  const pad = { top: 28, right: 20, bottom: 38, left: 78 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const suffix = valueMode === 'nominal' ? 'Nominal' : 'Real';
  const eqKey = `homeEquity${suffix}`;
  const supKey = `super${suffix}`;
  const savKey = `investments${suffix}`;
  const offKey = `offset${suffix}`;
  const debtKey = `totalDebt${suffix}`;
  const nwKey = `netWorth${suffix}`;

  const rawMax = Math.max(
    ...years.map((y) =>
      Math.max(
        y[nwKey] || 0,
        (y[eqKey] || 0) + (y[supKey] || 0) + (y[savKey] || 0) + (y[offKey] || 0),
        y[debtKey] || 0
      )
    ),
    1000
  );
  const rawMin = Math.min(...years.map((y) => y[nwKey] || 0), 0);
  const { lo, hi, ticks } = niceBounds(rawMin, rawMax * 1.06);

  const n = years.length;
  const sx = (i) => (n <= 1 ? pad.left : pad.left + (i / (n - 1)) * plotW);
  const sy = (v) => pad.top + ((hi - v) / (hi - lo || 1)) * plotH;

  const buckets = [
    { key: eqKey, label: 'Home Equity', color: '#0891b2' },
    { key: supKey, label: 'Superannuation', color: '#2563eb' },
    { key: savKey, label: 'Savings', color: '#059669' },
    { key: offKey, label: 'Offset', color: '#f59e0b' },
  ];

  // Stacked areas (clamping negative home equity to 0 for stacked asset fill)
  const cumulative = new Array(n).fill(0);
  const areaPaths = buckets.map((b) => {
    const basePts = [...cumulative];
    const topPts = years.map((y, i) => {
      const next = basePts[i] + Math.max(0, y[b.key] || 0);
      cumulative[i] = next;
      return next;
    });
    const topD = topPts.map((v, i) => `${i === 0 ? 'M' : 'L'}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(' ');
    const baseD = [...basePts]
      .reverse()
      .map((v, revI) => {
        const i = n - 1 - revI;
        return `L${sx(i).toFixed(1)},${sy(v).toFixed(1)}`;
      })
      .join(' ');
    return { ...b, d: `${topD} ${baseD} Z` };
  });

  const debtPathD = years
    .map((y, i) => `${i === 0 ? 'M' : 'L'}${sx(i).toFixed(1)},${sy(y[debtKey] || 0).toFixed(1)}`)
    .join(' ');
  const nwPathD = years
    .map((y, i) => `${i === 0 ? 'M' : 'L'}${sx(i).toFixed(1)},${sy(y[nwKey] || 0).toFixed(1)}`)
    .join(' ');

  const gridMarkup = ticks
    .map((v) => {
      const y = sy(v);
      return `
        <line x1="${pad.left}" x2="${width - pad.right}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}"
              stroke="${v === 0 ? '#94a3b8' : '#e2e8f0'}" stroke-dasharray="${v === 0 ? 'none' : '3,3'}" />
        <text x="${pad.left - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="axis-label">${escapeHtml(formatMoney(v))}</text>
      `;
    })
    .join('');

  const xStep = Math.max(1, Math.ceil(n / 9));
  const xLabels = years
    .map((y, i) => {
      if (i !== 0 && i !== n - 1 && i % xStep !== 0) return '';
      return `<text x="${sx(i).toFixed(1)}" y="${height - 14}" text-anchor="middle" class="axis-label">${y.age}</text>`;
    })
    .join('');

  const usedMilestoneX = [];
  const milestoneMarkup = milestones
    .filter((m) => m.age >= years[0].age && m.age <= years[n - 1].age)
    .sort((a, b) => a.age - b.age)
    .map((m) => {
      const idx = years.findIndex((y) => y.age === m.age);
      if (idx < 0) return '';
      const x = sx(idx);
      let labelY = pad.top - 9;
      if (usedMilestoneX.some((prevX) => Math.abs(prevX - x) < 62)) {
        labelY = pad.top + 11;
      }
      usedMilestoneX.push(x);
      return `
        <line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${pad.top}" y2="${pad.top + plotH}"
              stroke="${escapeHtml(m.color || '#475569')}" stroke-width="1.5" stroke-dasharray="4,3" opacity="0.85" />
        <text x="${x.toFixed(1)}" y="${labelY}" text-anchor="middle" font-size="9.5" font-weight="700"
              fill="${escapeHtml(m.color || '#475569')}">${escapeHtml(m.label)}</text>
      `;
    })
    .join('');

  const legendMarkup = `
    <div class="retire-chart-legend">
      ${buckets
        .map(
          (b) => `
          <span class="legend-item">
            <span class="legend-swatch" style="background:${b.color}"></span>
            <span>${escapeHtml(b.label)}</span>
          </span>
        `
        )
        .join('')}
      <span class="legend-item">
        <span class="legend-swatch" style="background:#0f172a; height:3px;"></span>
        <span><strong>Net Worth</strong></span>
      </span>
      <span class="legend-item">
        <span class="legend-swatch" style="background:repeating-linear-gradient(90deg,#dc2626 0 4px,transparent 4px 7px);"></span>
        <span>Total Debt</span>
      </span>
    </div>
  `;

  container.innerHTML = `
    ${legendMarkup}
    <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Annual net worth trajectory">
      ${gridMarkup}
      ${areaPaths.map((a) => `<path d="${a.d}" fill="${a.color}" fill-opacity="0.22" stroke="${a.color}" stroke-width="1.2" />`).join('')}
      <path d="${debtPathD}" fill="none" stroke="#dc2626" stroke-width="2" stroke-dasharray="5,4" />
      <path d="${nwPathD}" fill="none" stroke="#0f172a" stroke-width="2.8" />
      ${milestoneMarkup}
      ${xLabels}
      <text x="${width / 2}" y="${height - 2}" text-anchor="middle" font-size="10" fill="#64748b">Age (Years)</text>
      <line class="nw-hover-line" x1="0" x2="0" y1="${pad.top}" y2="${pad.top + plotH}" stroke="#0f172a" stroke-width="1" stroke-dasharray="2,2" opacity="0" />
      <circle class="nw-hover-dot" cx="0" cy="0" r="4.5" fill="#0f172a" stroke="#fff" stroke-width="2" opacity="0" />
      <rect class="nw-hit" x="${pad.left}" y="${pad.top}" width="${plotW}" height="${plotH}" fill="transparent" />
    </svg>
  `;

  const hit = container.querySelector('.nw-hit');
  const hLine = container.querySelector('.nw-hover-line');
  const hDot = container.querySelector('.nw-hover-dot');

  hit.addEventListener('pointermove', (ev) => {
    const rect = hit.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (ev.clientX - rect.left) / (rect.width || 1)));
    const idx = Math.round(frac * (n - 1));
    const row = years[idx];
    if (!row) return;
    const x = sx(idx);
    const y = sy(row[nwKey] || 0);
    hLine.setAttribute('x1', x.toFixed(1));
    hLine.setAttribute('x2', x.toFixed(1));
    hLine.setAttribute('opacity', '0.5');
    hDot.setAttribute('cx', x.toFixed(1));
    hDot.setAttribute('cy', y.toFixed(1));
    hDot.setAttribute('opacity', '1');

    const yoy = row[`yoyNetWorth${suffix}`] || 0;
    const yoySign = yoy > 0 ? '+' : yoy < 0 ? '−' : '';
    const yoyStr =
      row.yearIndex === 0 ? 'Starting position' : `${yoySign}${formatMoney(Math.abs(yoy))} YoY`;

    const html = `
      <div class="tt-title">Age ${row.age} (${row.year}) · ${escapeHtml(row.phase)}</div>
      <div class="tt-row"><span><strong>Net Worth</strong></span><strong class="tabular">${escapeHtml(formatMoney(row[nwKey]))}</strong></div>
      <div class="tt-row"><span>Change</span><span class="tabular ${yoy >= 0 ? 'pos' : 'neg'}">${escapeHtml(yoyStr)}</span></div>
      <div class="tt-divider"></div>
      <div class="tt-row"><span>House Value</span><span class="tabular">${escapeHtml(formatMoney(row[`homeValue${suffix}`]))}</span></div>
      <div class="tt-row"><span>Superannuation</span><span class="tabular">${escapeHtml(formatMoney(row[`super${suffix}`]))}</span></div>
      <div class="tt-row"><span>Savings (grows)</span><span class="tabular">${escapeHtml(formatMoney(row[savKey]))}</span></div>
      <div class="tt-row"><span>Offset (cash · offsets Debt 1)</span><span class="tabular">${escapeHtml(formatMoney(row[offKey]))}</span></div>
      <div class="tt-row"><span><strong>Total Assets</strong></span><strong class="tabular">${escapeHtml(formatMoney(row[`totalAssets${suffix}`]))}</strong></div>
      <div class="tt-divider"></div>
      <div class="tt-row"><span>Debt 1 (Bank)</span><span class="tabular neg">${escapeHtml(formatMoney(row[`debt1${suffix}`]))}</span></div>
      <div class="tt-row"><span>Debt 2 (${Number(row.debt2SharePct).toFixed(0)}%)</span><span class="tabular neg">${escapeHtml(formatMoney(row[`debt2${suffix}`]))}</span></div>
      ${row[`otherLoan${suffix}`] > 1 ? `<div class="tt-row"><span>Other Loan</span><span class="tabular neg">${escapeHtml(formatMoney(row[`otherLoan${suffix}`]))}</span></div>` : ''}
      <div class="tt-row"><span><strong>Total Debt</strong></span><strong class="tabular neg">${escapeHtml(formatMoney(row[`totalDebt${suffix}`]))}</strong></div>
      ${row.debt1PayoffNominal > 1 ? `<div class="tt-row"><span>Debt 1 Payoff</span><strong class="tabular">${escapeHtml(formatMoney(row[`debt1Payoff${suffix}`]))}</strong></div>` : ''}
      ${row.debt2PayoffNominal > 1 ? `<div class="tt-row"><span>Debt 2 Payoff${row.debt2SlicePct > 0.1 ? ` (−${Number(row.debt2SlicePct).toFixed(0)}%)` : ''}</span><strong class="tabular">${escapeHtml(formatMoney(row[`debt2Payoff${suffix}`]))}</strong></div>` : ''}
      ${
        Number.isFinite(row.superReturnPct) && Number.isFinite(row.investReturnPct)
          ? `<div class="tt-row tt-muted"><span>Tapered Return</span><span>Super ${row.superReturnPct.toFixed(2)}% · Out ${row.investReturnPct.toFixed(2)}%</span></div>`
          : ''
      }
      ${row.phase === 'Working' ? `<div class="tt-divider"></div><div class="tt-row"><span>Annual Savings → Savings</span><strong class="tabular pos">${escapeHtml(formatMoney(row[`calculatedSavings${suffix}`]))}</strong></div>` : ''}
      ${row.phase === 'Retired' ? `<div class="tt-divider"></div><div class="tt-row"><span>Annual Drawdown</span><strong class="tabular">${escapeHtml(formatMoney(row[`drawdown${suffix}`]))}</strong></div>` : ''}
    `;
    onHoverTooltip?.(ev, html);
  });

  hit.addEventListener('pointerleave', () => {
    hLine.setAttribute('opacity', '0');
    hDot.setAttribute('opacity', '0');
    onHoverTooltip?.(null, null);
  });
}

/**
 * Renders stacked annual cash flow bars:
 * Working years: Living Expenses, Loan Repayments (Debt 1 + Other), Calculated Savings, Net Super Contrib
 * Retired years: Living Expenses & Debt Drawdown (and shortfall warning if applicable)
 */
export function renderAnnualCashflowChart(container, opts) {
  const { years, valueMode, formatMoney, onHoverTooltip } = opts;
  const rows = (years || []).filter((y) => y.yearIndex > 0);
  if (!rows.length) {
    container.innerHTML = `<div class="empty-chart"><p>No cash-flow rows</p></div>`;
    return;
  }

  const width = 860;
  const height = 250;
  const pad = { top: 24, right: 20, bottom: 38, left: 78 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const suffix = valueMode === 'nominal' ? 'Nominal' : 'Real';
  const maxVal = Math.max(
    ...rows.map((r) => {
      if (r.phase === 'Working') {
        return (
          Math.max(0, r[`livingExpenses${suffix}`]) +
          Math.max(0, r[`debt1Payment${suffix}`] + r[`otherLoanPayment${suffix}`]) +
          Math.max(0, r[`calculatedSavings${suffix}`]) +
          Math.max(0, r[`superContribNet${suffix}`])
        );
      }
      return Math.max(0, r[`drawdown${suffix}`]);
    }),
    1000
  );
  const { hi, ticks } = niceBounds(0, maxVal * 1.08);
  const sy = (v) => pad.top + ((hi - v) / (hi || 1)) * plotH;

  const barStep = plotW / rows.length;
  const barW = Math.max(3, barStep * 0.72);
  const xStep = Math.max(1, Math.ceil(rows.length / 10));

  const gridMarkup = ticks
    .map((v) => {
      const y = sy(v);
      return `
        <line x1="${pad.left}" x2="${width - pad.right}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}"
              stroke="${v === 0 ? '#94a3b8' : '#e2e8f0'}" stroke-dasharray="${v === 0 ? 'none' : '3,3'}" />
        <text x="${pad.left - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="axis-label">${escapeHtml(formatMoney(v))}</text>
      `;
    })
    .join('');

  const barsMarkup = rows
    .map((r, i) => {
      const cx = pad.left + i * barStep + barStep / 2;
      const x = cx - barW / 2;
      let acc = 0;
      const segs =
        r.phase === 'Working'
          ? [
              { val: Math.max(0, r[`livingExpenses${suffix}`]), color: '#94a3b8' },
              {
                val: Math.max(0, r[`debt1Payment${suffix}`] + r[`otherLoanPayment${suffix}`]),
                color: '#f59e0b',
              },
              { val: Math.max(0, r[`calculatedSavings${suffix}`]), color: '#059669' },
              { val: Math.max(0, r[`superContribNet${suffix}`]), color: '#2563eb' },
            ]
          : [
              {
                val: Math.max(0, r[`drawdown${suffix}`] - r[`shortfall${suffix}`]),
                color: '#6366f1',
              },
              { val: Math.max(0, r[`shortfall${suffix}`]), color: '#dc2626' },
            ];

      const rects = segs
        .filter((s) => s.val > 0)
        .map((s) => {
          const y0 = sy(acc);
          const y1 = sy(acc + s.val);
          acc += s.val;
          return `<rect x="${x.toFixed(1)}" y="${y1.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0.8, y0 - y1).toFixed(1)}" fill="${s.color}" rx="1" />`;
        })
        .join('');

      const lbl =
        i === 0 || i === rows.length - 1 || i % xStep === 0
          ? `<text x="${cx.toFixed(1)}" y="${height - 14}" text-anchor="middle" class="axis-label">${r.age}</text>`
          : '';

      return `<g class="nw-cf-bar" data-idx="${i}">${rects}<rect x="${(cx - barStep / 2).toFixed(1)}" y="${pad.top}" width="${barStep.toFixed(1)}" height="${plotH}" fill="transparent" />${lbl}</g>`;
    })
    .join('');

  container.innerHTML = `
    <div class="retire-chart-legend">
      <span class="legend-item"><span class="legend-swatch" style="background:#94a3b8"></span><span>Living Expenses</span></span>
      <span class="legend-item"><span class="legend-swatch" style="background:#f59e0b"></span><span>Loan Repayments</span></span>
      <span class="legend-item"><span class="legend-swatch" style="background:#059669"></span><span>Calculated Savings</span></span>
      <span class="legend-item"><span class="legend-swatch" style="background:#2563eb"></span><span>Net Super Contrib</span></span>
      <span class="legend-item"><span class="legend-swatch" style="background:#6366f1"></span><span>Retire Drawdown</span></span>
      <span class="legend-item"><span class="legend-swatch" style="background:#dc2626"></span><span>Shortfall</span></span>
    </div>
    <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Annual cash flow and calculated savings">
      ${gridMarkup}
      ${barsMarkup}
      <text x="${width / 2}" y="${height - 2}" text-anchor="middle" font-size="10" fill="#64748b">Age (Years)</text>
    </svg>
  `;

  container.querySelectorAll('.nw-cf-bar').forEach((g) => {
    const idx = Number(g.getAttribute('data-idx'));
    const r = rows[idx];
    if (!r) return;
    g.addEventListener('pointermove', (ev) => {
      const expNomNote =
        valueMode === 'real' && r.yearIndex > 1
          ? ` (${escapeHtml(formatMoney(r.livingExpensesNominal))} nom)`
          : '';
      const html =
        r.phase === 'Working'
          ? `
            <div class="tt-title">Age ${r.age} (${r.year}) · Working</div>
            <div class="tt-row"><span>Gross Salary</span><span class="tabular">${escapeHtml(formatMoney(r[`grossSalary${suffix}`]))}</span></div>
            <div class="tt-row"><span>Tax + Medicare</span><span class="tabular neg">−${escapeHtml(formatMoney(r[`totalTax${suffix}`]))}</span></div>
            <div class="tt-row"><span>Net Take-Home</span><strong class="tabular">${escapeHtml(formatMoney(r[`netTakeHome${suffix}`]))}</strong></div>
            <div class="tt-divider"></div>
            <div class="tt-row"><span>Living Expenses</span><span class="tabular">−${escapeHtml(formatMoney(r[`livingExpenses${suffix}`]))}${expNomNote}</span></div>
            <div class="tt-row"><span>Debt 1 (Home)</span><span class="tabular">−${escapeHtml(formatMoney(r[`debt1Payment${suffix}`]))}</span></div>
            ${r[`otherLoanPayment${suffix}`] > 1 ? `<div class="tt-row"><span>Other Loan</span><span class="tabular">−${escapeHtml(formatMoney(r[`otherLoanPayment${suffix}`]))}</span></div>` : ''}
            <div class="tt-divider"></div>
            <div class="tt-row"><span><strong>Calculated Savings</strong></span><strong class="tabular ${r[`calculatedSavings${suffix}`] >= 0 ? 'pos' : 'neg'}">${escapeHtml(formatMoney(r[`calculatedSavings${suffix}`]))}</strong></div>
            <div class="tt-row"><span>Net Super Added</span><span class="tabular">${escapeHtml(formatMoney(r[`superContribNet${suffix}`]))}</span></div>
          `
          : `
            <div class="tt-title">Age ${r.age} (${r.year}) · Retired</div>
            <div class="tt-row"><span>Living Expenses</span><span class="tabular">${escapeHtml(formatMoney(r[`livingExpenses${suffix}`]))}${expNomNote}</span></div>
            ${r[`debt1Payment${suffix}`] > 1 ? `<div class="tt-row"><span>Debt 1 (Home)</span><span class="tabular">${escapeHtml(formatMoney(r[`debt1Payment${suffix}`]))}</span></div>` : ''}
            <div class="tt-row"><span><strong>Total Drawdown</strong></span><strong class="tabular">${escapeHtml(formatMoney(r[`drawdown${suffix}`]))}</strong></div>
            ${r[`shortfall${suffix}`] > 1 ? `<div class="tt-row"><span class="neg">Shortfall</span><strong class="tabular neg">${escapeHtml(formatMoney(r[`shortfall${suffix}`]))}</strong></div>` : ''}
          `;
      onHoverTooltip?.(ev, html);
    });
    g.addEventListener('pointerleave', () => onHoverTooltip?.(null, null));
  });
}
