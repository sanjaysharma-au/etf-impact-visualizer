/**
 * Interactive SVG Charts for the India & Australia Retirement Calculator:
 * 1. Stacked Area Wealth Trajectory Chart (with milestone vertical markers)
 * 2. Retirement Cash-Flow Stacked Bar Chart (with annual expense overlay line)
 */

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function niceMax(maxVal) {
  if (!Number.isFinite(maxVal) || maxVal <= 0) return 100;
  const rough = maxVal / 4;
  const pow = Math.pow(10, Math.floor(Math.log10(rough)));
  const frac = rough / pow;
  let nice = 1;
  if (frac <= 1) nice = 1;
  else if (frac <= 2) nice = 2;
  else if (frac <= 2.5) nice = 2.5;
  else if (frac <= 5) nice = 5;
  else nice = 10;
  return Math.ceil(maxVal / (nice * pow)) * (nice * pow);
}

/**
 * Builds an Age Pension rule explanation callout for chart tooltips on milestone ages
 * (kick-in, full pension reached, or age 67 reached while still above the cut-off).
 */
export function buildAgePensionTooltipNote(row, { agePensionInfo, formatMoney } = {}) {
  if (!agePensionInfo?.enabled || !row) return '';
  const {
    minAge,
    fullThreshold,
    cutoffThreshold,
    maxAnnual,
    taperPer1000Annual,
    isCouple,
    isHomeowner,
    startAge,
  } = agePensionInfo;
  const fmt = typeof formatMoney === 'function' ? formatMoney : (v) => String(Math.round(v));
  const statusLabel = `${isCouple ? 'Couple' : 'Single'}, ${isHomeowner ? 'Homeowner' : 'Non-homeowner'}`;
  const assetsScope = isHomeowner
    ? 'Super + Outside + Offset; primary home exempt'
    : 'Super + Outside + Offset';

  if (row.agePensionKicksIn) {
    if ((row.agePensionReal || 0) >= maxAnnual - 1) {
      return `<div class="tt-note"><strong>Age Pension kicks in (Age ${escapeHtml(row.age)} · Full)</strong>Rule: Age ${escapeHtml(minAge)}+ &amp; assessable assets (${escapeHtml(fmt(row.assessableAssetsReal))} real; ${escapeHtml(assetsScope)}) ≤ ${escapeHtml(fmt(fullThreshold))} full threshold → full ${escapeHtml(fmt(maxAnnual))}/yr (${escapeHtml(statusLabel)}).</div>`;
    }
    return `<div class="tt-note"><strong>Age Pension kicks in (Age ${escapeHtml(row.age)})</strong>Rule: Age ${escapeHtml(minAge)}+ &amp; assessable assets (${escapeHtml(fmt(row.assessableAssetsReal))} real; ${escapeHtml(assetsScope)}) fell below ${escapeHtml(fmt(cutoffThreshold))} cut-off (${escapeHtml(statusLabel)}). Tapers $${escapeHtml(taperPer1000Annual)}/yr ($3/fn) per $1k above ${escapeHtml(fmt(fullThreshold))} (full ${escapeHtml(fmt(maxAnnual))}/yr).</div>`;
  }

  if (row.agePensionFullStarts) {
    return `<div class="tt-note"><strong>Full Age Pension reached (Age ${escapeHtml(row.age)})</strong>Assessable assets (${escapeHtml(fmt(row.assessableAssetsReal))} real) reached ≤ ${escapeHtml(fmt(fullThreshold))} → full ${escapeHtml(fmt(maxAnnual))}/yr (${escapeHtml(statusLabel)}).</div>`;
  }

  if (row.age === minAge && (row.agePensionReal || 0) <= 0) {
    const tail = startAge ? `Kicks in at Age ${escapeHtml(startAge)}.` : 'Assets stay above cut-off.';
    return `<div class="tt-note is-muted"><strong>Age ${escapeHtml(minAge)} reached · $0 Age Pension</strong>Assessable assets (${escapeHtml(fmt(row.assessableAssetsReal))} real; ${escapeHtml(assetsScope)}) exceed ${escapeHtml(fmt(cutoffThreshold))} cut-off (${escapeHtml(statusLabel)}). ${tail}</div>`;
  }

  return '';
}

/**
 * Builds a Debt 2 5% slice buyback callout for chart tooltips on buyback years.
 */
export function buildDebt2BuybackTooltipNote(row, { valueMode, formatMoney } = {}) {
  if (!row || !(row.debt2PortionPaidNominal > 1)) return '';
  const fmt = typeof formatMoney === 'function' ? formatMoney : (v) => String(Math.round(v));
  const suffix = valueMode === 'nominal' ? 'Nominal' : 'Real';
  const cost = row[`debt2PortionPaid${suffix}`] || 0;
  const sharePct = Number(row.debt2PortionSharePct || 0)
    .toFixed(1)
    .replace(/\.0$/, '');
  const remPct = Number(row.debt2RemainingSharePct || 0)
    .toFixed(1)
    .replace(/\.0$/, '');
  const remText = remPct === '0' ? 'Debt 2 cleared' : `${escapeHtml(remPct)}% remaining`;
  return `<div class="tt-note is-debt2"><strong>Debt 2 Buyback (−${escapeHtml(sharePct)}% share)</strong>Paid ${escapeHtml(fmt(cost))} to buy back a ${escapeHtml(sharePct)}% portion of property value (${remText}).</div>`;
}

/**
 * Renders the stacked area wealth trajectory chart from current age to life expectancy.
 */
export function renderWealthTrajectoryChart(container, opts) {
  const {
    years,
    buckets,
    valueMode,
    totalKey: customTotalKey,
    debtLine,
    milestones = [],
    agePensionInfo = null,
    formatMoney,
    onHoverTooltip,
  } = opts;
  if (!years?.length || !buckets?.length) {
    container.innerHTML = `<div class="empty-chart"><p>No projection data</p></div>`;
    return;
  }

  const width = 820;
  const height = 300;
  const pad = { top: 26, right: 20, bottom: 38, left: 74 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const suffix = valueMode === 'nominal' ? 'Nominal' : 'Real';
  const totalKey = customTotalKey ? `${customTotalKey}${suffix}` : `total${suffix}`;
  const debtKey = debtLine ? `${debtLine.key}${suffix}` : null;
  const hasDebt = debtKey ? years.some((y) => (y[debtKey] || 0) > 1) : false;

  const peakVal = Math.max(
    ...years.map((y) => {
      const stackSum = buckets.reduce((s, b) => s + Math.max(0, y[`${b.key}${suffix}`] || 0), 0);
      const dVal = hasDebt ? y[debtKey] || 0 : 0;
      return Math.max(stackSum, dVal);
    })
  );
  const maxY = niceMax(peakVal * 1.06);
  const ticks = [0, maxY * 0.25, maxY * 0.5, maxY * 0.75, maxY];

  const n = years.length;
  const sx = (i) => (n <= 1 ? pad.left : pad.left + (i / (n - 1)) * plotW);
  const sy = (v) => pad.top + ((maxY - v) / (maxY || 1)) * plotH;

  // Build stacked area polygons bottom-up
  const baselines = new Array(n).fill(0);
  const areas = buckets.map((b) => {
    const key = `${b.key}${suffix}`;
    const lower = [...baselines];
    const upper = years.map((y, i) => {
      const val = Math.max(0, y[key] || 0);
      baselines[i] = lower[i] + val;
      return baselines[i];
    });
    const topPts = upper.map((v, i) => `${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(' ');
    const botPts = lower
      .map((v, i) => `${sx(i).toFixed(1)},${sy(v).toFixed(1)}`)
      .reverse()
      .join(' ');
    return `<polygon points="${topPts} ${botPts}" fill="${b.color}" fill-opacity="0.78" stroke="${b.color}" stroke-width="1" />`;
  });

  // Top total line for crisp silhouette
  const topLine = baselines
    .map((v, i) => `${i === 0 ? 'M' : 'L'}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`)
    .join(' ');

  const debtPathMarkup = hasDebt
    ? `<path d="${years
        .map((y, i) => `${i === 0 ? 'M' : 'L'}${sx(i).toFixed(1)},${sy(y[debtKey] || 0).toFixed(1)}`)
        .join(' ')}" fill="none" stroke="${debtLine.color || '#dc2626'}" stroke-width="2.2" stroke-dasharray="5 3" stroke-linejoin="round" />`
    : '';

  // Age X ticks
  const xStep = Math.max(1, Math.ceil(n / 10));
  const xIndices = [];
  for (let i = 0; i < n; i += xStep) xIndices.push(i);
  if (xIndices[xIndices.length - 1] !== n - 1) xIndices.push(n - 1);

  const milestoneMarkup = milestones
    .filter((m) => m.age >= years[0].age && m.age <= years[n - 1].age)
    .map((m, mIdx) => {
      const idx = years.findIndex((y) => y.age === m.age);
      if (idx < 0) return '';
      const x = sx(idx);
      const labelY = pad.top - 8 - (mIdx % 2 === 1 ? 10 : 0);
      return `
        <g>
          <line x1="${x.toFixed(1)}" y1="${pad.top}" x2="${x.toFixed(1)}" y2="${height - pad.bottom}"
                stroke="${m.color || '#0f172a'}" stroke-width="1.3" stroke-dasharray="4 3" stroke-opacity="0.75" />
          <text x="${x.toFixed(1)}" y="${Math.max(10, labelY)}" text-anchor="middle"
                font-size="10" font-weight="700" fill="${m.color || '#0f172a'}">${escapeHtml(m.label)}</text>
        </g>
      `;
    })
    .join('');

  container.innerHTML = `
    <div class="macro-inline-legend">
      ${buckets
        .map(
          (b) => `
        <span class="legend-item">
          <span class="legend-dot" style="background:${b.color}"></span>
          ${escapeHtml(b.label)}
        </span>
      `
        )
        .join('')}
      ${
        hasDebt
          ? `<span class="legend-item">
              <span class="legend-swatch dashed" style="background: repeating-linear-gradient(90deg, ${debtLine.color || '#dc2626'} 0 4px, transparent 4px 7px)"></span>
              ${escapeHtml(debtLine.label || 'Pending Debt')}
            </span>`
          : ''
      }
    </div>
    <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Projected retirement wealth trajectory">
      <g class="grid-lines">
        ${ticks
          .map(
            (v) => `
          <line x1="${pad.left}" y1="${sy(v).toFixed(1)}" x2="${width - pad.right}" y2="${sy(v).toFixed(1)}"
                stroke="${v === 0 ? '#cbd5e1' : '#eef1f5'}" stroke-width="1" />
          <text x="${pad.left - 8}" y="${(sy(v) + 4).toFixed(1)}" text-anchor="end" class="axis-label">${escapeHtml(formatMoney(v))}</text>
        `
          )
          .join('')}
        ${xIndices
          .map(
            (i) => `
          <text x="${sx(i).toFixed(1)}" y="${height - 14}" text-anchor="middle" class="axis-label">Age ${years[i].age}</text>
        `
          )
          .join('')}
      </g>
      ${areas.join('')}
      <path d="${topLine}" fill="none" stroke="#0f172a" stroke-width="1.6" stroke-opacity="0.7" />
      ${debtPathMarkup}
      ${milestoneMarkup}
      <line class="ret-crosshair" x1="0" y1="${pad.top}" x2="0" y2="${height - pad.bottom}"
            stroke="#0f172a" stroke-width="1.2" stroke-dasharray="3 3" hidden />
      <rect class="ret-hit" x="${pad.left}" y="${pad.top}" width="${plotW}" height="${plotH}"
            fill="transparent" style="cursor: crosshair;" />
    </svg>
  `;

  const hit = container.querySelector('.ret-hit');
  const crosshair = container.querySelector('.ret-crosshair');
  if (hit && onHoverTooltip) {
    hit.addEventListener('pointermove', (ev) => {
      const rect = hit.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (ev.clientX - rect.left) / (rect.width || 1)));
      const idx = Math.round(ratio * (n - 1));
      const row = years[idx];
      if (!row) return;
      crosshair?.setAttribute('x1', sx(idx).toFixed(1));
      crosshair?.setAttribute('x2', sx(idx).toFixed(1));
      crosshair?.removeAttribute('hidden');

      const bucketRows = buckets
        .slice()
        .reverse()
        .map(
          (b) => `
          <div class="tt-row">
            <span><span class="tt-dot" style="background:${b.color}; margin-right:5px;"></span>${escapeHtml(b.label)}</span>
            <strong>${escapeHtml(formatMoney(row[`${b.key}${suffix}`] || 0))}</strong>
          </div>
        `
        )
        .join('');
      const hasDualDebt =
        row[`debt2${suffix}`] !== undefined && row[`debt2${suffix}`] > 1;
      const debtRow = hasDebt
        ? hasDualDebt
          ? `<div class="tt-row"><span>Debt 1 (Bank Loan)</span><strong class="${row[`debt1${suffix}`] > 1 ? 'neg' : 'pos'}">${escapeHtml(formatMoney(row[`debt1${suffix}`] || 0))}</strong></div>
             <div class="tt-row"><span>Debt 2 (Shared Eq. 0%)</span><strong class="neg">${escapeHtml(formatMoney(row[`debt2${suffix}`] || 0))}</strong></div>
             <div class="tt-row"><span>Total Pending Debt</span><strong class="neg">${escapeHtml(formatMoney(row[debtKey] || 0))}</strong></div>`
          : `<div class="tt-row"><span>Pending Debt</span><strong class="${row[debtKey] > 1 ? 'neg' : 'pos'}">${escapeHtml(formatMoney(row[debtKey] || 0))}</strong></div>`
        : '';
      const equityRow =
        row[`homeEquity${suffix}`] !== undefined && !buckets.some((b) => b.key === 'homeEquity')
          ? `<div class="tt-row"><span>Home Equity</span><span>${escapeHtml(formatMoney(row[`homeEquity${suffix}`] || 0))}</span></div>`
          : '';
      const expRow =
        row.phase !== 'Accumulate'
          ? `<div class="tt-row tt-muted"><span>Living Expense</span><span>${escapeHtml(formatMoney(row[`expense${suffix}`]))}</span></div>`
          : '';
      const pensionRow =
        (row[`agePension${suffix}`] || 0) > 0
          ? `<div class="tt-row"><span>Age Pension</span><strong class="pos">${escapeHtml(formatMoney(row[`agePension${suffix}`]))}</strong></div>`
          : '';
      const pensionNote = buildAgePensionTooltipNote(row, { agePensionInfo, formatMoney });
      const debt2Note = buildDebt2BuybackTooltipNote(row, { valueMode, formatMoney });
      const taperRow =
        Number.isFinite(row.superReturnPct) && Number.isFinite(row.outsideReturnPct)
          ? `<div class="tt-row tt-muted"><span>Tapered Return</span><span>Super ${row.superReturnPct.toFixed(2)}% · Out ${row.outsideReturnPct.toFixed(2)}%</span></div>`
          : '';

      onHoverTooltip(
        ev,
        `<div class="tt-title">Age ${row.age} <span class="tt-sub">${escapeHtml(row.phase)}</span></div>
         ${bucketRows}
         <div class="tt-row tt-muted"><span><strong>${customTotalKey === 'netWorth' ? 'Net Worth' : 'Investable Corpus'}</strong></span><strong>${escapeHtml(formatMoney(row[totalKey]))}</strong></div>
         ${equityRow}${debtRow}${expRow}${pensionRow}${taperRow}${debt2Note}${pensionNote}`
      );
    });
    hit.addEventListener('pointerleave', () => {
      crosshair?.setAttribute('hidden', '');
      onHoverTooltip?.(null, null);
    });
  }
}

/**
 * Renders stacked annual income sources during retirement overlaid with annual expense line.
 */
export function renderCashflowChart(container, opts) {
  const {
    retireYears,
    sources,
    valueMode,
    outflowKey = 'totalOutflow',
    agePensionInfo = null,
    formatMoney,
    onHoverTooltip,
  } = opts;
  if (!retireYears?.length || !sources?.length) {
    container.innerHTML = `<div class="empty-chart"><p>No retirement years to display</p></div>`;
    return;
  }

  const width = 820;
  const height = 250;
  const pad = { top: 20, right: 20, bottom: 34, left: 74 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const suffix = valueMode === 'nominal' ? 'Nominal' : 'Real';
  const lineKey = `${outflowKey}${suffix}`;
  const getOutflow = (y) => (y[lineKey] !== undefined ? y[lineKey] : y[`expense${suffix}`] || 0);
  const maxStack = Math.max(
    ...retireYears.map((y) => {
      const sum = sources.reduce((s, src) => s + Math.max(0, y[`${src.key}${suffix}`] || 0), 0);
      return Math.max(sum, getOutflow(y));
    })
  );
  const maxY = niceMax(maxStack * 1.1);
  const ticks = [0, maxY * 0.25, maxY * 0.5, maxY * 0.75, maxY];

  const n = retireYears.length;
  const slotW = plotW / n;
  const barW = Math.min(26, Math.max(6, slotW * 0.68));
  const sy = (v) => pad.top + ((maxY - v) / (maxY || 1)) * plotH;
  const xStep = Math.max(1, Math.ceil(n / 10));

  const expLine = retireYears
    .map((y, i) => {
      const cx = pad.left + i * slotW + slotW / 2;
      return `${i === 0 ? 'M' : 'L'}${cx.toFixed(1)},${sy(getOutflow(y)).toFixed(1)}`;
    })
    .join(' ');

  container.innerHTML = `
    <div class="macro-inline-legend">
      ${sources
        .map(
          (s) => `
        <span class="legend-item">
          <span class="legend-dot" style="background:${s.color}"></span>
          ${escapeHtml(s.label)}
        </span>
      `
        )
        .join('')}
      <span class="legend-item">
        <span class="legend-swatch" style="background:#0f172a"></span>
        Total Outflow (Living + Debt)
      </span>
    </div>
    <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Retirement annual cash flow breakdown">
      <g class="grid-lines">
        ${ticks
          .map(
            (v) => `
          <line x1="${pad.left}" y1="${sy(v).toFixed(1)}" x2="${width - pad.right}" y2="${sy(v).toFixed(1)}"
                stroke="${v === 0 ? '#cbd5e1' : '#eef1f5'}" stroke-width="1" />
          <text x="${pad.left - 8}" y="${(sy(v) + 4).toFixed(1)}" text-anchor="end" class="axis-label">${escapeHtml(formatMoney(v))}</text>
        `
          )
          .join('')}
      </g>
      ${retireYears
        .map((row, i) => {
          const cx = pad.left + i * slotW + slotW / 2;
          const x = cx - barW / 2;
          let running = 0;
          const segs = sources
            .map((src) => {
              const v = Math.max(0, row[`${src.key}${suffix}`] || 0);
              if (v <= 0) return '';
              const yTop = sy(running + v);
              const yBot = sy(running);
              running += v;
              return `<rect x="${x.toFixed(1)}" y="${yTop.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, yBot - yTop).toFixed(1)}" fill="${src.color}" fill-opacity="0.88" />`;
            })
            .join('');
          const showLbl = i % xStep === 0 || i === n - 1;
          return `
            <g class="cf-bar-group" data-idx="${i}" style="cursor: pointer;">
              <rect x="${(pad.left + i * slotW).toFixed(1)}" y="${pad.top}" width="${slotW.toFixed(1)}" height="${plotH}" fill="transparent" />
              ${segs}
              ${
                showLbl
                  ? `<text x="${cx.toFixed(1)}" y="${height - 12}" text-anchor="middle" class="axis-label">${row.age}</text>`
                  : ''
              }
            </g>
          `;
        })
        .join('')}
      <path d="${expLine}" fill="none" stroke="#0f172a" stroke-width="2" stroke-linejoin="round" pointer-events="none" />
    </svg>
  `;

  container.querySelectorAll('.cf-bar-group').forEach((g) => {
    const idx = Number(g.getAttribute('data-idx'));
    const row = retireYears[idx];
    g.addEventListener('pointermove', (ev) => {
      if (!onHoverTooltip) return;
      const rows = sources
        .map((src) => {
          const v = row[`${src.key}${suffix}`] || 0;
          if (v <= 0 && src.key === 'shortfall') return '';
          return `
            <div class="tt-row">
              <span><span class="tt-dot" style="background:${src.color}; margin-right:5px;"></span>${escapeHtml(src.label)}</span>
              <strong class="${src.key === 'shortfall' && v > 0 ? 'neg' : ''}">${escapeHtml(formatMoney(v))}</strong>
            </div>
          `;
        })
        .join('');
      const mortRow =
        (row[`mortgagePayment${suffix}`] || 0) > 1
          ? `<div class="tt-row"><span>Mortgage Payment</span><strong class="neg">${escapeHtml(formatMoney(row[`mortgagePayment${suffix}`]))}</strong></div>`
          : '';
      const pensionNote = buildAgePensionTooltipNote(row, { agePensionInfo, formatMoney });
      const debt2Note = buildDebt2BuybackTooltipNote(row, { valueMode, formatMoney });
      onHoverTooltip(
        ev,
        `<div class="tt-title">Age ${row.age} <span class="tt-sub">${escapeHtml(row.phase)}</span></div>
         <div class="tt-row"><span>Living Expense</span><strong>${escapeHtml(formatMoney(row[`expense${suffix}`]))}</strong></div>
         ${mortRow}
         ${rows}${debt2Note}${pensionNote}`
      );
    });
    g.addEventListener('pointerleave', () => onHoverTooltip?.(null, null));
  });
}
