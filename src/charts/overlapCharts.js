/**
 * Interactive SVG stacked horizontal bar charts for Multi-ETF Portfolio Overlap & X-Ray:
 * 1. Top Combined Stock Holdings (stacked by contributing ETF / ADR)
 * 2. Combined Sector Exposure (stacked by contributing ETF / ADR)
 */

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatCompactDollar(amount) {
  const n = Number(amount) || 0;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}k`;
  return `$${Math.round(n)}`;
}

function renderLegend(activeFunds) {
  return `
    <div class="macro-inline-legend">
      ${activeFunds
        .map(
          (f) => `
          <span class="legend-item">
            <span class="legend-dot" style="background:${escapeHtml(f.color)}"></span>
            ${escapeHtml(f.ticker)} <span class="tabular" style="color:var(--muted);">(${f.allocationPct.toFixed(1)}%)</span>
          </span>
        `
        )
        .join('')}
    </div>
  `;
}

/**
 * Renders top combined holdings stacked by contributing ETF/ADR.
 */
export function renderOverlapHoldingsChart(
  container,
  { holdings = [], activeFunds = [], inputMode = 'percent', maxRows = 15, onSelectStock, onHoverTooltip }
) {
  const rows = Number.isFinite(maxRows) ? holdings.slice(0, maxRows) : holdings;
  if (!rows.length || !activeFunds.length) {
    container.innerHTML = `<div class="empty-chart"><p>No matching holdings to display</p></div>`;
    return;
  }

  let runningAcc = 0;
  const runningTotals = rows.map((r) => {
    runningAcc += Number(r.combinedWeightPct) || 0;
    return runningAcc;
  });

  const maxVal = Math.max(...rows.map((r) => r.combinedWeightPct), 0.5);
  const width = 760;
  const rowH = 29;
  const pad = { top: 8, right: inputMode === 'amount' ? 178 : 130, bottom: 18, left: 132 };
  const plotW = width - pad.left - pad.right;
  const height = pad.top + rows.length * rowH + pad.bottom;

  const barsMarkup = rows
    .map((h, i) => {
      const y = pad.top + i * rowH;
      const barY = y + 5;
      const barH = 18;
      let cursorX = pad.left;

      const segs = h.contributions
        .map((c) => {
          const segW = Math.max(0, (c.portfolioWeightPct / maxVal) * plotW);
          if (segW <= 0.2) return '';
          const rect = `<rect x="${cursorX.toFixed(1)}" y="${barY}" width="${segW.toFixed(1)}" height="${barH}" fill="${escapeHtml(c.color)}" fill-opacity="0.9" rx="2" />`;
          cursorX += segW;
          return rect;
        })
        .join('');

      const badgeX = pad.left - 8;
      const labelText =
        inputMode === 'amount'
          ? `${h.combinedWeightPct.toFixed(2)}% · ${formatCompactDollar(h.dollarExposure)}`
          : `${h.combinedWeightPct.toFixed(2)}%`;

      return `
        <g class="ov-bar-row${h.isResidualBucket ? ' is-residual' : ''}" data-sym="${escapeHtml(h.symbol)}" style="cursor: ${h.isResidualBucket ? 'default' : 'pointer'};">
          <rect x="0" y="${y}" width="${width}" height="${rowH}" fill="transparent" />
          <text x="${badgeX}" y="${y + 18}" text-anchor="end" font-size="11.5" font-weight="700" fill="#0f172a">
            ${escapeHtml(h.symbol)}${h.isOverlapping ? ` (×${h.fundCount})` : ''}
          </text>
          <rect x="${pad.left}" y="${barY}" width="${plotW}" height="${barH}" fill="#f1f5f9" rx="3" />
          ${segs}
          <text x="${(cursorX + 6).toFixed(1)}" y="${y + 18}" text-anchor="start" font-size="11" class="tabular">
            <tspan fill="#0f172a" font-weight="600">${escapeHtml(labelText)}</tspan>
            <tspan fill="#64748b" font-weight="500"> · Σ ${runningTotals[i].toFixed(1)}%</tspan>
          </text>
        </g>
      `;
    })
    .join('');

  container.innerHTML = `
    ${renderLegend(activeFunds)}
    <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Top combined stock holdings across selected ETFs">
      ${barsMarkup}
    </svg>
  `;

  container.querySelectorAll('.ov-bar-row').forEach((g) => {
    const sym = g.getAttribute('data-sym');
    const idx = rows.findIndex((r) => r.symbol === sym);
    const h = idx >= 0 ? rows[idx] : null;
    if (!h) return;

    g.addEventListener('pointermove', (ev) => {
      if (!onHoverTooltip) return;
      const contribRows = h.contributions
        .map(
          (c) => `
          <div class="tt-row">
            <span><span class="tt-dot" style="background:${escapeHtml(c.color)}; margin-right:5px;"></span>${escapeHtml(c.ticker)} (${c.inFundWeightPct.toFixed(2)}%)</span>
            <strong>${c.portfolioWeightPct.toFixed(2)}%${inputMode === 'amount' ? ` · ${escapeHtml(formatCompactDollar(c.dollarAmount))}` : ''}</strong>
          </div>
        `
        )
        .join('');
      onHoverTooltip(
        ev,
        `<div class="tt-title">${escapeHtml(h.symbol)} <span class="tt-sub">${h.isOverlapping ? `Overlaps ${h.fundCount} funds` : 'Single fund'}</span></div>
         <div class="tt-name">${escapeHtml(h.name)} · ${escapeHtml(h.sector)}</div>
         ${contribRows}
         <div class="tt-row tt-muted"><span><strong>Combined Exposure</strong></span><strong>${h.combinedWeightPct.toFixed(2)}%${inputMode === 'amount' ? ` · ${escapeHtml(formatCompactDollar(h.dollarExposure))}` : ''}</strong></div>
         <div class="tt-row"><span>Running Total (#1–#${idx + 1})</span><strong>${runningTotals[idx].toFixed(2)}%</strong></div>
         ${h.isResidualBucket ? '' : '<div class="tt-hint">Click to compare performance →</div>'}`
      );
    });
    g.addEventListener('pointerleave', () => onHoverTooltip?.(null, null));
    g.addEventListener('click', () => {
      if (!h.isResidualBucket) onSelectStock?.(h.symbol);
    });
  });
}

/**
 * Renders combined sector exposure stacked by contributing ETF/ADR.
 */
export function renderOverlapSectorChart(
  container,
  { sectors = [], activeFunds = [], onHoverTooltip }
) {
  if (!sectors.length || !activeFunds.length) {
    container.innerHTML = `<div class="empty-chart"><p>No sector data to display</p></div>`;
    return;
  }

  let rows = sectors.slice(0, 10);
  if (sectors.length > 10) {
    const rest = sectors.slice(10);
    const otherByFund = new Map();
    let otherWeight = 0;
    let otherDollars = 0;
    for (const sec of rest) {
      otherWeight += sec.weightPct;
      otherDollars += sec.dollarExposure;
      for (const c of sec.contributions) {
        const prev = otherByFund.get(c.fundId);
        if (prev) {
          prev.portfolioWeightPct += c.portfolioWeightPct;
          prev.dollarAmount += c.dollarAmount;
        } else {
          otherByFund.set(c.fundId, { ...c });
        }
      }
    }
    rows = [
      ...rows,
      {
        sector: 'Other Sectors',
        weightPct: otherWeight,
        dollarExposure: otherDollars,
        contributions: activeFunds.map((f) => otherByFund.get(f.id)).filter(Boolean),
      },
    ];
  }

  const maxVal = Math.max(...rows.map((r) => r.weightPct), 1);
  const width = 760;
  const rowH = 26;
  const pad = { top: 8, right: 64, bottom: 14, left: 162 };
  const plotW = width - pad.left - pad.right;
  const height = pad.top + rows.length * rowH + pad.bottom;

  const barsMarkup = rows
    .map((sec, i) => {
      const y = pad.top + i * rowH;
      const barY = y + 5;
      const barH = 16;
      let cursorX = pad.left;

      const segs = sec.contributions
        .map((c) => {
          const segW = Math.max(0, (c.portfolioWeightPct / maxVal) * plotW);
          if (segW <= 0.2) return '';
          const rect = `<rect x="${cursorX.toFixed(1)}" y="${barY}" width="${segW.toFixed(1)}" height="${barH}" fill="${escapeHtml(c.color)}" fill-opacity="0.88" rx="2" />`;
          cursorX += segW;
          return rect;
        })
        .join('');

      return `
        <g class="ov-sec-row" data-idx="${i}">
          <rect x="0" y="${y}" width="${width}" height="${rowH}" fill="transparent" />
          <text x="${pad.left - 8}" y="${y + 17}" text-anchor="end" font-size="11" font-weight="600" fill="#334155">
            ${escapeHtml(sec.sector)}
          </text>
          <rect x="${pad.left}" y="${barY}" width="${plotW}" height="${barH}" fill="#f1f5f9" rx="3" />
          ${segs}
          <text x="${(cursorX + 6).toFixed(1)}" y="${y + 17}" text-anchor="start" font-size="11" font-weight="600" fill="#334155" class="tabular">
            ${sec.weightPct.toFixed(1)}%
          </text>
        </g>
      `;
    })
    .join('');

  container.innerHTML = `
    <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Combined sector exposure across selected ETFs">
      ${barsMarkup}
    </svg>
  `;

  container.querySelectorAll('.ov-sec-row').forEach((g) => {
    const idx = Number(g.getAttribute('data-idx'));
    const sec = rows[idx];
    if (!sec) return;
    g.addEventListener('pointermove', (ev) => {
      if (!onHoverTooltip) return;
      const contribRows = sec.contributions
        .map(
          (c) => `
          <div class="tt-row">
            <span><span class="tt-dot" style="background:${escapeHtml(c.color)}; margin-right:5px;"></span>${escapeHtml(c.ticker)}</span>
            <strong>${c.portfolioWeightPct.toFixed(2)}%</strong>
          </div>
        `
        )
        .join('');
      onHoverTooltip(
        ev,
        `<div class="tt-title">${escapeHtml(sec.sector)}</div>
         ${contribRows}
         <div class="tt-row tt-muted"><span><strong>Combined</strong></span><strong>${sec.weightPct.toFixed(2)}%</strong></div>`
      );
    });
    g.addEventListener('pointerleave', () => onHoverTooltip?.(null, null));
  });
}
