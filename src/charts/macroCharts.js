/**
 * Reusable zero-dependency interactive SVG chart renderers for the India Macro Dashboard.
 */

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function niceTicks(minVal, maxVal, targetCount = 4) {
  const span = maxVal - minVal;
  if (!Number.isFinite(span) || span <= 0) {
    return { min: minVal - 1, max: maxVal + 1, ticks: [minVal - 1, minVal, minVal + 1] };
  }
  const rough = span / Math.max(2, targetCount);
  const pow = Math.pow(10, Math.floor(Math.log10(rough)));
  const frac = rough / pow;
  let nice = 1;
  if (frac <= 1) nice = 1;
  else if (frac <= 2) nice = 2;
  else if (frac <= 2.5) nice = 2.5;
  else if (frac <= 5) nice = 5;
  else nice = 10;
  const step = nice * pow;
  const lo = Math.floor(minVal / step) * step;
  const hi = Math.ceil(maxVal / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step * 0.001; v += step) {
    ticks.push(Math.abs(v) < step * 1e-6 ? 0 : Math.round(v * 1000) / 1000);
  }
  return { min: lo, max: hi, ticks };
}

function formatCompactLevel(val, prefix = '', locale = 'en-US') {
  const n = Number(val);
  if (!Number.isFinite(n)) return '—';
  const maxFrac = Math.abs(n) < 200 ? 2 : 0;
  return `${prefix}${n.toLocaleString(locale, {
    minimumFractionDigits: maxFrac,
    maximumFractionDigits: maxFrac,
  })}`;
}

function formatCompactEps(val, prefix = '', locale = 'en-US') {
  const n = Number(val);
  if (!Number.isFinite(n)) return '—';
  const maxFrac = Math.abs(n) < 10 ? 2 : Math.abs(n) < 200 ? 1 : 0;
  return `${prefix}${n.toLocaleString(locale, {
    minimumFractionDigits: maxFrac,
    maximumFractionDigits: maxFrac,
  })}`;
}

/**
 * Dual-axis 3-line valuation chart:
 * - Left Y-axis: P/E Ratio with shaded fair-value band & dashed historical average
 * - Right Y-axis: Index/ETF Level & Implied TTM EPS (both normalized to Base 100)
 *   so the visual gap between Level and EPS directly highlights multiple expansion/compression.
 */
export function renderBandLineChart(container, opts) {
  const {
    points,
    valueKey,
    labelKey = 'label',
    levelKey = null,
    avgValue,
    avgLabel = 'Avg',
    bandLow,
    bandHigh,
    unit = '×',
    color = '#2563eb',
    levelLabel = 'Index',
    levelPrefix = '',
    epsPrefix = '',
    locale = 'en-US',
    wide = false,
    onHoverTooltip,
  } = opts;

  if (!points?.length) {
    container.innerHTML = `<div class="empty-chart"><p>No data</p></div>`;
    return;
  }

  const getRawLevel = (pt) => {
    const v = levelKey ? pt[levelKey] : pt.level ?? pt.nifty;
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  const firstLevel = getRawLevel(points[0]);
  const firstPe = Number(points[0][valueKey]);
  const hasOverlay =
    firstLevel !== null &&
    Number.isFinite(firstPe) &&
    firstPe > 0 &&
    points.every((pt) => getRawLevel(pt) !== null && Number(pt[valueKey]) > 0);

  const levelColor = '#0f172a';
  const epsColor = '#059669';

  const derived = points.map((pt) => {
    const pe = Number(pt[valueKey]);
    const level = getRawLevel(pt);
    const eps = level !== null && pe > 0 ? level / pe : null;
    return { pt, pe, level, eps };
  });

  const level0 = hasOverlay ? derived[0].level : null;
  const eps0 = hasOverlay ? derived[0].eps : null;
  if (hasOverlay) {
    for (const d of derived) {
      d.levelIdx = (d.level / level0) * 100;
      d.epsIdx = (d.eps / eps0) * 100;
    }
  }

  const width = wide ? 960 : 580;
  const height = wide ? 310 : 252;
  const pad = { top: 22, right: hasOverlay ? 46 : 20, bottom: 32, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const peVals = derived.map((d) => d.pe);
  const rawMin = Math.min(...peVals, bandLow ?? Infinity) - 0.8;
  const rawMax = Math.max(...peVals, bandHigh ?? -Infinity) + 0.8;
  const { min: peMin, max: peMax, ticks: peTicks } = niceTicks(rawMin, rawMax, 4);

  const sx = (i) =>
    derived.length <= 1 ? pad.left : pad.left + (i / (derived.length - 1)) * plotW;
  const syPe = (v) => pad.top + ((peMax - v) / (peMax - peMin || 1)) * plotH;

  let idxMin = 0;
  let idxMax = 200;
  let idxTicks = [];
  let syIdx = () => pad.top;
  if (hasOverlay) {
    const idxVals = derived.flatMap((d) => [d.levelIdx, d.epsIdx]);
    const iMin = Math.min(...idxVals) * 0.94;
    const iMax = Math.max(...idxVals) * 1.05;
    const r = niceTicks(iMin, iMax, 4);
    idxMin = r.min;
    idxMax = r.max;
    idxTicks = r.ticks;
    syIdx = (v) => pad.top + ((idxMax - v) / (idxMax - idxMin || 1)) * plotH;
  }

  const makePath = (getter) =>
    derived
      .map((d, i) => `${i === 0 ? 'M' : 'L'}${sx(i).toFixed(1)},${getter(d).toFixed(1)}`)
      .join(' ');

  const pePathD = makePath((d) => syPe(d.pe));
  const levelPathD = hasOverlay ? makePath((d) => syIdx(d.levelIdx)) : '';
  const epsPathD = hasOverlay ? makePath((d) => syIdx(d.epsIdx)) : '';

  const lastIdx = derived.length - 1;
  const lastX = sx(lastIdx);

  const targetXLabels = wide ? 10 : 6;
  const xStep = Math.max(1, Math.ceil(derived.length / targetXLabels));
  const xLabelIndices = [];
  for (let i = 0; i < derived.length; i += xStep) xLabelIndices.push(i);
  if (xLabelIndices[xLabelIndices.length - 1] !== lastIdx) {
    xLabelIndices.push(lastIdx);
  }

  const bandMarkup =
    Number.isFinite(bandLow) && Number.isFinite(bandHigh)
      ? `<rect x="${pad.left}" y="${syPe(bandHigh).toFixed(1)}" width="${plotW}" height="${Math.max(0, syPe(bandLow) - syPe(bandHigh)).toFixed(1)}" fill="#059669" fill-opacity="0.08" />`
      : '';

  const avgMarkup = Number.isFinite(avgValue)
    ? `
      <line x1="${pad.left}" y1="${syPe(avgValue).toFixed(1)}" x2="${width - pad.right}" y2="${syPe(avgValue).toFixed(1)}"
            stroke="${color}" stroke-opacity="0.45" stroke-width="1.2" stroke-dasharray="4 4" />
      <text x="${pad.left + 5}" y="${(syPe(avgValue) - 4).toFixed(1)}" text-anchor="start"
            font-size="9.5" font-weight="600" fill="#64748b">${escapeHtml(avgLabel)} ${avgValue.toFixed(1)}${escapeHtml(unit)}</text>
    `
    : '';

  const legendHtml = hasOverlay
    ? `
      <div class="macro-inline-legend macro-series-legend">
        <button type="button" class="macro-series-toggle" data-series="pe" aria-pressed="true">
          <span class="legend-dot" style="background:${color}"></span>P/E Ratio (Left)
        </button>
        <button type="button" class="macro-series-toggle" data-series="level" aria-pressed="true">
          <span class="legend-dot" style="background:${levelColor}"></span>${escapeHtml(levelLabel)} (Right · Base 100)
        </button>
        <button type="button" class="macro-series-toggle" data-series="eps" aria-pressed="true">
          <span class="legend-line-dashed" style="border-color:${epsColor}"></span>Implied TTM EPS (Right · Base 100)
        </button>
      </div>
    `
    : '';

  const rightAxisMarkup = hasOverlay
    ? `
      <text x="${width - pad.right}" y="${pad.top - 8}" text-anchor="end" class="macro-axis-caption">Base 100</text>
      ${idxTicks
        .map(
          (v) => `
        <text x="${width - pad.right + 7}" y="${(syIdx(v) + 3.5).toFixed(1)}" text-anchor="start" class="axis-label">${Math.round(v)}</text>
      `
        )
        .join('')}
    `
    : '';

  container.innerHTML = `
    ${legendHtml}
    <svg class="chart-svg macro-svg" viewBox="0 0 ${width} ${height}" role="img">
      <g class="macro-layer" data-layer="pe">
        ${bandMarkup}
      </g>
      <g class="grid-lines">
        <text x="${pad.left - 8}" y="${pad.top - 8}" text-anchor="end" class="macro-axis-caption">P/E (${escapeHtml(unit)})</text>
        ${peTicks
          .map(
            (v) => `
          <line x1="${pad.left}" y1="${syPe(v).toFixed(1)}" x2="${width - pad.right}" y2="${syPe(v).toFixed(1)}"
                stroke="#eef1f5" stroke-width="1" />
          <text x="${pad.left - 8}" y="${(syPe(v) + 3.5).toFixed(1)}" text-anchor="end" class="axis-label">${v.toFixed(0)}${escapeHtml(unit)}</text>
        `
          )
          .join('')}
        ${rightAxisMarkup}
        ${xLabelIndices
          .map(
            (i) => `
          <text x="${sx(i).toFixed(1)}" y="${height - 10}" text-anchor="middle" class="axis-label">${escapeHtml(derived[i].pt[labelKey])}</text>
        `
          )
          .join('')}
      </g>
      <g class="macro-layer" data-layer="pe">
        ${avgMarkup}
        <path d="${pePathD}" fill="none" stroke="${color}" stroke-width="${wide ? '2.4' : '2.2'}" stroke-linejoin="round" stroke-linecap="round" />
        <circle cx="${lastX.toFixed(1)}" cy="${syPe(derived[lastIdx].pe).toFixed(1)}" r="3.8" fill="${color}" stroke="#ffffff" stroke-width="1.6" />
      </g>
      ${
        hasOverlay
          ? `
        <g class="macro-layer" data-layer="level">
          <path d="${levelPathD}" fill="none" stroke="${levelColor}" stroke-opacity="0.82" stroke-width="${wide ? '1.9' : '1.65'}" stroke-linejoin="round" stroke-linecap="round" />
          <circle cx="${lastX.toFixed(1)}" cy="${syIdx(derived[lastIdx].levelIdx).toFixed(1)}" r="3.2" fill="${levelColor}" stroke="#ffffff" stroke-width="1.4" />
        </g>
        <g class="macro-layer" data-layer="eps">
          <path d="${epsPathD}" fill="none" stroke="${epsColor}" stroke-width="${wide ? '1.9' : '1.65'}" stroke-dasharray="5 3" stroke-linejoin="round" stroke-linecap="round" />
          <circle cx="${lastX.toFixed(1)}" cy="${syIdx(derived[lastIdx].epsIdx).toFixed(1)}" r="3.2" fill="${epsColor}" stroke="#ffffff" stroke-width="1.4" />
        </g>
      `
          : ''
      }
      <line class="macro-xhair" x1="0" y1="${pad.top}" x2="0" y2="${pad.top + plotH}" stroke="#94a3b8" stroke-width="1" stroke-dasharray="3 3" hidden />
      <circle class="macro-hover-dot" data-dot="pe" r="4.5" fill="${color}" stroke="#ffffff" stroke-width="2" hidden />
      ${hasOverlay ? `<circle class="macro-hover-dot" data-dot="level" r="4" fill="${levelColor}" stroke="#ffffff" stroke-width="1.8" hidden />` : ''}
      ${hasOverlay ? `<circle class="macro-hover-dot" data-dot="eps" r="4" fill="${epsColor}" stroke="#ffffff" stroke-width="1.8" hidden />` : ''}
      <rect class="macro-hit-area" x="${pad.left}" y="${pad.top}" width="${plotW}" height="${plotH}" fill="transparent" style="cursor: crosshair;" />
    </svg>
  `;

  const visible = { pe: true, level: true, eps: true };
  container.querySelectorAll('.macro-series-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-series');
      visible[key] = !visible[key];
      btn.setAttribute('aria-pressed', String(visible[key]));
      btn.classList.toggle('is-off', !visible[key]);
      container.querySelectorAll(`[data-layer="${key}"]`).forEach((g) => {
        g.style.display = visible[key] ? '' : 'none';
      });
    });
  });

  const hitArea = container.querySelector('.macro-hit-area');
  const xhair = container.querySelector('.macro-xhair');
  const dotPe = container.querySelector('[data-dot="pe"]');
  const dotLvl = container.querySelector('[data-dot="level"]');
  const dotEps = container.querySelector('[data-dot="eps"]');

  const hideHover = () => {
    if (xhair) xhair.setAttribute('hidden', '');
    if (dotPe) dotPe.setAttribute('hidden', '');
    if (dotLvl) dotLvl.setAttribute('hidden', '');
    if (dotEps) dotEps.setAttribute('hidden', '');
    onHoverTooltip?.(null, null);
  };

  if (hitArea) {
    hitArea.addEventListener('pointermove', (ev) => {
      const rect = hitArea.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (ev.clientX - rect.left) / (rect.width || 1)));
      const idx = Math.round(ratio * (derived.length - 1));
      const d = derived[idx];
      const cx = sx(idx).toFixed(1);

      if (xhair) {
        xhair.setAttribute('x1', cx);
        xhair.setAttribute('x2', cx);
        xhair.removeAttribute('hidden');
      }
      if (dotPe && visible.pe) {
        dotPe.setAttribute('cx', cx);
        dotPe.setAttribute('cy', syPe(d.pe).toFixed(1));
        dotPe.removeAttribute('hidden');
      } else if (dotPe) {
        dotPe.setAttribute('hidden', '');
      }
      if (dotLvl && hasOverlay && visible.level) {
        dotLvl.setAttribute('cx', cx);
        dotLvl.setAttribute('cy', syIdx(d.levelIdx).toFixed(1));
        dotLvl.removeAttribute('hidden');
      } else if (dotLvl) {
        dotLvl.setAttribute('hidden', '');
      }
      if (dotEps && hasOverlay && visible.eps) {
        dotEps.setAttribute('cx', cx);
        dotEps.setAttribute('cy', syIdx(d.epsIdx).toFixed(1));
        dotEps.removeAttribute('hidden');
      } else if (dotEps) {
        dotEps.setAttribute('hidden', '');
      }

      if (!onHoverTooltip) return;
      const avgDiffRow =
        Number.isFinite(avgValue) && avgValue > 0
          ? (() => {
              const diffPct = ((d.pe / avgValue) - 1) * 100;
              const cls = diffPct > 0.05 ? 'neg' : diffPct < -0.05 ? 'pos' : '';
              const sign = diffPct > 0 ? '+' : '';
              return `<div class="tt-row"><span>vs ${escapeHtml(avgLabel)}</span><strong class="${cls}">${sign}${diffPct.toFixed(1)}%</strong></div>`;
            })()
          : '';
      const overlayRows = hasOverlay
        ? (() => {
            const lvlChg = d.levelIdx - 100;
            const epsChg = d.epsIdx - 100;
            return `
              <div class="tt-row">
                <span><span class="tt-dot" style="background:${levelColor}; margin-right:5px;"></span>${escapeHtml(levelLabel)}</span>
                <strong>${escapeHtml(formatCompactLevel(d.level, levelPrefix, locale))} <span class="${lvlChg >= 0 ? 'pos' : 'neg'}">(${lvlChg >= 0 ? '+' : ''}${lvlChg.toFixed(0)}%)</span></strong>
              </div>
              <div class="tt-row">
                <span><span class="tt-dot" style="background:${epsColor}; margin-right:5px;"></span>TTM EPS</span>
                <strong>${escapeHtml(formatCompactEps(d.eps, epsPrefix, locale))} <span class="${epsChg >= 0 ? 'pos' : 'neg'}">(${epsChg >= 0 ? '+' : ''}${epsChg.toFixed(0)}%)</span></strong>
              </div>
            `;
          })()
        : '';
      const pbRow =
        d.pt.pb !== undefined
          ? `<div class="tt-row"><span>P/B Ratio</span><strong>${d.pt.pb.toFixed(2)}×</strong></div>`
          : '';

      onHoverTooltip(
        ev,
        `<div class="tt-title">${escapeHtml(d.pt[labelKey])}${hasOverlay ? ` <span class="tt-sub">vs ${escapeHtml(derived[0].pt[labelKey])}</span>` : ''}</div>
         <div class="tt-row"><span><span class="tt-dot" style="background:${color}; margin-right:5px;"></span>P/E Ratio</span><strong>${d.pe.toFixed(2)}${escapeHtml(unit)}</strong></div>
         ${avgDiffRow}${overlayRows}${pbRow}`
      );
    });
    hitArea.addEventListener('pointerleave', hideHover);
  }
}

/**
 * Vertical bar chart with optional dashed benchmark line and highlighted latest/FYTD bar.
 */
export function renderBarChart(container, opts) {
  const {
    points,
    valueKey,
    labelKey = 'label',
    subValueKey,
    unitPrefix = '',
    unitSuffix = '',
    benchmarkLine,
    benchmarkLabel,
    barColor = '#2563eb',
    highlightColor = '#059669',
    highlightFlagKey,
    onHoverTooltip,
  } = opts;

  if (!points?.length) {
    container.innerHTML = `<div class="empty-chart"><p>No data</p></div>`;
    return;
  }

  const width = 580;
  const height = 240;
  const pad = { top: 20, right: 18, bottom: 34, left: 52 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const vals = points.map((p) => Number(p[valueKey]));
  const maxVal = Math.max(...vals, benchmarkLine ?? 0) * 1.12;
  const { max, ticks } = niceTicks(0, maxVal, 4);

  const sy = (v) => pad.top + ((max - v) / (max || 1)) * plotH;
  const slotW = plotW / points.length;
  const barW = Math.min(34, Math.max(8, slotW * 0.64));

  const xLabelStep = points.length > 12 ? Math.ceil(points.length / 8) : 1;

  const benchMarkup = Number.isFinite(benchmarkLine)
    ? `
      <line x1="${pad.left}" y1="${sy(benchmarkLine).toFixed(1)}" x2="${width - pad.right}" y2="${sy(benchmarkLine).toFixed(1)}"
            stroke="#0f172a" stroke-width="1.25" stroke-dasharray="4 4" stroke-opacity="0.55" />
      ${
        benchmarkLabel
          ? `<text x="${pad.left + 4}" y="${(sy(benchmarkLine) - 5).toFixed(1)}" font-size="10" font-weight="700" fill="#475569">${escapeHtml(benchmarkLabel)}</text>`
          : ''
      }
    `
    : '';

  container.innerHTML = `
    <svg class="chart-svg macro-svg" viewBox="0 0 ${width} ${height}" role="img">
      <g class="grid-lines">
        ${ticks
          .map(
            (v) => `
          <line x1="${pad.left}" y1="${sy(v).toFixed(1)}" x2="${width - pad.right}" y2="${sy(v).toFixed(1)}"
                stroke="${v === 0 ? '#cbd5e1' : '#eef1f5'}" stroke-width="1" />
          <text x="${pad.left - 8}" y="${(sy(v) + 4).toFixed(1)}" text-anchor="end" class="axis-label">${escapeHtml(unitPrefix)}${v % 1 === 0 ? v.toFixed(0) : v.toFixed(1)}</text>
        `
          )
          .join('')}
      </g>
      ${points
        .map((p, i) => {
          const v = Number(p[valueKey]);
          const cx = pad.left + i * slotW + slotW / 2;
          const x = cx - barW / 2;
          const y = sy(v);
          const h = Math.max(2, sy(0) - y);
          const isHl = highlightFlagKey ? Boolean(p[highlightFlagKey]) : i === points.length - 1;
          const fill = isHl ? highlightColor : barColor;
          const showLbl = i % xLabelStep === 0 || i === points.length - 1;
          return `
            <g class="macro-bar-group" data-idx="${i}" style="cursor: pointer;">
              <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}"
                    rx="4" fill="${fill}" fill-opacity="${isHl ? 0.95 : 0.78}" />
              ${
                showLbl
                  ? `<text x="${cx.toFixed(1)}" y="${height - 12}" text-anchor="middle" class="axis-label">${escapeHtml(p[labelKey])}</text>`
                  : ''
              }
            </g>
          `;
        })
        .join('')}
      ${benchMarkup}
    </svg>
  `;

  container.querySelectorAll('.macro-bar-group').forEach((g) => {
    const idx = Number(g.getAttribute('data-idx'));
    const pt = points[idx];
    g.addEventListener('pointermove', (ev) => {
      if (!onHoverTooltip) return;
      const v = Number(pt[valueKey]);
      const extra =
        subValueKey && pt[subValueKey] !== undefined
          ? `<div class="tt-row"><span>YoY Change</span><strong class="${pt[subValueKey] >= 0 ? 'pos' : 'neg'}">${pt[subValueKey] >= 0 ? '+' : ''}${pt[subValueKey].toFixed(1)}%</strong></div>`
          : '';
      const netRow =
        pt.net !== undefined
          ? `<div class="tt-row"><span>Net (after refunds)</span><strong>${escapeHtml(unitPrefix)}${pt.net.toFixed(2)}${escapeHtml(unitSuffix)}</strong></div>`
          : '';
      onHoverTooltip(
        ev,
        `<div class="tt-title">${escapeHtml(pt[labelKey])}</div>
         <div class="tt-row"><span>Value</span><strong>${escapeHtml(unitPrefix)}${v.toFixed(2)}${escapeHtml(unitSuffix)}</strong></div>
         ${netRow}${extra}`
      );
    });
    g.addEventListener('pointerleave', () => onHoverTooltip?.(null, null));
  });
}

/**
 * Stacked vertical bar chart for Merchandise + Services exports.
 */
export function renderStackedBarChart(container, opts) {
  const {
    points,
    labelKey = 'label',
    seriesKeys,
    colors,
    labels,
    unitPrefix = '$',
    unitSuffix = 'B',
    onHoverTooltip,
  } = opts;

  if (!points?.length) {
    container.innerHTML = `<div class="empty-chart"><p>No data</p></div>`;
    return;
  }

  const width = 580;
  const height = 250;
  const pad = { top: 20, right: 18, bottom: 34, left: 50 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const totals = points.map((p) => seriesKeys.reduce((s, k) => s + Number(p[k] || 0), 0));
  const { max, ticks } = niceTicks(0, Math.max(...totals) * 1.12, 4);
  const sy = (v) => pad.top + ((max - v) / (max || 1)) * plotH;

  const slotW = plotW / points.length;
  const barW = Math.min(30, Math.max(10, slotW * 0.62));
  const xLabelStep = points.length > 10 ? 2 : 1;

  container.innerHTML = `
    <div class="macro-inline-legend">
      ${seriesKeys
        .map(
          (k, i) => `
        <span class="legend-item">
          <span class="legend-dot" style="background:${colors[i]}"></span>
          ${escapeHtml(labels[i])}
        </span>
      `
        )
        .join('')}
    </div>
    <svg class="chart-svg macro-svg" viewBox="0 0 ${width} ${height}" role="img">
      <g class="grid-lines">
        ${ticks
          .map(
            (v) => `
          <line x1="${pad.left}" y1="${sy(v).toFixed(1)}" x2="${width - pad.right}" y2="${sy(v).toFixed(1)}"
                stroke="${v === 0 ? '#cbd5e1' : '#eef1f5'}" stroke-width="1" />
          <text x="${pad.left - 8}" y="${(sy(v) + 4).toFixed(1)}" text-anchor="end" class="axis-label">${escapeHtml(unitPrefix)}${v.toFixed(0)}</text>
        `
          )
          .join('')}
      </g>
      ${points
        .map((p, i) => {
          const cx = pad.left + i * slotW + slotW / 2;
          const x = cx - barW / 2;
          let running = 0;
          const segs = seriesKeys
            .map((k, sIdx) => {
              const val = Number(p[k] || 0);
              const yTop = sy(running + val);
              const yBot = sy(running);
              running += val;
              return `<rect x="${x.toFixed(1)}" y="${yTop.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, yBot - yTop).toFixed(1)}"
                            rx="${sIdx === seriesKeys.length - 1 ? 3 : 0}" fill="${colors[sIdx]}" fill-opacity="${p.isFy27 ? 0.92 : 0.62}" />`;
            })
            .join('');
          const showLbl = i % xLabelStep === 0 || i === points.length - 1;
          return `
            <g class="macro-stack-group" data-idx="${i}" style="cursor: pointer;">
              ${segs}
              ${
                showLbl
                  ? `<text x="${cx.toFixed(1)}" y="${height - 12}" text-anchor="middle" class="axis-label">${escapeHtml(p[labelKey])}</text>`
                  : ''
              }
            </g>
          `;
        })
        .join('')}
    </svg>
  `;

  container.querySelectorAll('.macro-stack-group').forEach((g) => {
    const idx = Number(g.getAttribute('data-idx'));
    const pt = points[idx];
    g.addEventListener('pointermove', (ev) => {
      if (!onHoverTooltip) return;
      const tot = seriesKeys.reduce((s, k) => s + Number(pt[k] || 0), 0);
      const rows = seriesKeys
        .map(
          (k, sIdx) => `
          <div class="tt-row">
            <span><span class="tt-dot" style="background:${colors[sIdx]}; margin-right:5px;"></span>${escapeHtml(labels[sIdx])}</span>
            <strong>${escapeHtml(unitPrefix)}${Number(pt[k]).toFixed(2)}${escapeHtml(unitSuffix)}</strong>
          </div>
        `
        )
        .join('');
      const yoyRow =
        pt.yoyPct !== undefined
          ? `<div class="tt-row tt-muted"><span>YoY Growth</span><strong class="pos">+${pt.yoyPct.toFixed(1)}%</strong></div>`
          : '';
      onHoverTooltip(
        ev,
        `<div class="tt-title">${escapeHtml(pt[labelKey])}</div>
         ${rows}
         <div class="tt-row"><span><strong>Total</strong></span><strong>${escapeHtml(unitPrefix)}${tot.toFixed(2)}${escapeHtml(unitSuffix)}</strong></div>
         ${yoyRow}`
      );
    });
    g.addEventListener('pointerleave', () => onHoverTooltip?.(null, null));
  });
}

/**
 * Compact interactive SVG sparkline (1 or 2 series + optional threshold line)
 * for High-Frequency Indicator cards.
 */
export function renderSparklineChart(container, opts) {
  const {
    series,
    secondarySeries,
    primaryColor = '#2563eb',
    secondaryColor = '#059669',
    threshold,
    thresholdLabel,
    unitSuffix = '',
    primaryLabel = 'Value',
    secondaryLabel = 'Compare',
    onHoverTooltip,
  } = opts;

  if (!series?.length) {
    container.innerHTML = '';
    return;
  }

  const width = 290;
  const height = 74;
  const pad = { top: 10, right: 10, bottom: 16, left: 6 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allVals = [
    ...series.map((d) => d.value),
    ...(secondarySeries ? secondarySeries.map((d) => d.value) : []),
    ...(Number.isFinite(threshold) ? [threshold] : []),
  ];
  const minRaw = Math.min(...allVals);
  const maxRaw = Math.max(...allVals);
  const spanPad = Math.max(0.15, (maxRaw - minRaw) * 0.16);
  const lo = minRaw - spanPad;
  const hi = maxRaw + spanPad;

  const n = series.length;
  const sx = (i) => (n <= 1 ? pad.left : pad.left + (i / (n - 1)) * plotW);
  const sy = (v) => pad.top + ((hi - v) / (hi - lo || 1)) * plotH;

  const pPath = series
    .map((d, i) => `${i === 0 ? 'M' : 'L'}${sx(i).toFixed(1)},${sy(d.value).toFixed(1)}`)
    .join(' ');
  const pArea = `${sx(0).toFixed(1)},${(pad.top + plotH).toFixed(1)} ${series
    .map((d, i) => `${sx(i).toFixed(1)},${sy(d.value).toFixed(1)}`)
    .join(' ')} ${sx(n - 1).toFixed(1)},${(pad.top + plotH).toFixed(1)}`;

  const sPath = secondarySeries
    ? secondarySeries
        .map((d, i) => `${i === 0 ? 'M' : 'L'}${sx(i).toFixed(1)},${sy(d.value).toFixed(1)}`)
        .join(' ')
    : '';

  const thMarkup = Number.isFinite(threshold)
    ? `
      <line x1="${pad.left}" y1="${sy(threshold).toFixed(1)}" x2="${width - pad.right}" y2="${sy(threshold).toFixed(1)}"
            stroke="#94a3b8" stroke-width="1" stroke-dasharray="3 3" />
      ${
        thresholdLabel
          ? `<text x="${pad.left + 2}" y="${(sy(threshold) - 2).toFixed(1)}" font-size="8.5" font-weight="600" fill="#64748b">${escapeHtml(thresholdLabel)}</text>`
          : ''
      }
    `
    : '';

  container.innerHTML = `
    <svg class="chart-svg spark-svg" viewBox="0 0 ${width} ${height}" role="img">
      ${thMarkup}
      ${secondarySeries ? '' : `<polygon points="${pArea}" fill="${primaryColor}" fill-opacity="0.09" />`}
      <path d="${pPath}" fill="none" stroke="${primaryColor}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
      ${
        secondarySeries
          ? `<path d="${sPath}" fill="none" stroke="${secondaryColor}" stroke-width="1.8" stroke-dasharray="4 3" stroke-linejoin="round" stroke-linecap="round" />`
          : ''
      }
      <circle cx="${sx(n - 1).toFixed(1)}" cy="${sy(series[n - 1].value).toFixed(1)}" r="3.2" fill="${primaryColor}" />
      ${
        secondarySeries
          ? `<circle cx="${sx(n - 1).toFixed(1)}" cy="${sy(secondarySeries[n - 1].value).toFixed(1)}" r="2.8" fill="${secondaryColor}" />`
          : ''
      }
      <text x="${pad.left}" y="${height - 2}" font-size="9" fill="#94a3b8">${escapeHtml(series[0].label)}</text>
      <text x="${width - pad.right}" y="${height - 2}" text-anchor="end" font-size="9" fill="#94a3b8">${escapeHtml(series[n - 1].label)}</text>
      <rect class="spark-hit" x="${pad.left}" y="${pad.top}" width="${plotW}" height="${plotH}" fill="transparent" style="cursor: crosshair;" />
    </svg>
  `;

  const hit = container.querySelector('.spark-hit');
  if (hit && onHoverTooltip) {
    hit.addEventListener('pointermove', (ev) => {
      const rect = hit.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (ev.clientX - rect.left) / (rect.width || 1)));
      const idx = Math.round(ratio * (n - 1));
      const p = series[idx];
      const s = secondarySeries?.[idx];
      const sRow = s
        ? `<div class="tt-row"><span><span class="tt-dot" style="background:${secondaryColor}; margin-right:5px;"></span>${escapeHtml(secondaryLabel)}</span><strong>${s.value.toFixed(2)}${escapeHtml(unitSuffix)}</strong></div>`
        : '';
      onHoverTooltip(
        ev,
        `<div class="tt-title">${escapeHtml(p.label)}</div>
         <div class="tt-row"><span><span class="tt-dot" style="background:${primaryColor}; margin-right:5px;"></span>${escapeHtml(primaryLabel)}</span><strong>${p.value.toFixed(2)}${escapeHtml(unitSuffix)}</strong></div>
         ${sRow}`
      );
    });
    hit.addEventListener('pointerleave', () => onHoverTooltip(null, null));
  }
}
