/**
 * Interactive multi-series SVG performance comparison chart.
 * Supports:
 * - 'return': Cumulative % return from period start (default)
 * - 'growth': Growth of 10,000 invested at period start
 * - 'price': Actual asset prices (raw or converted to selected currency; auto-log when ranges diverge)
 */

import {
  CURRENCY_META,
  formatAssetPrice,
  formatDateAxis,
  formatDateShort,
  formatMoneyCompact,
  formatPctReturn,
  getFxRate,
} from '../engine/performance.js';

export const SERIES_PALETTE = [
  '#2563eb', // Primary stock (blue)
  '#ea580c', // Comparison 1 (orange)
  '#059669', // Comparison 2 (emerald)
  '#7c3aed', // Comparison 3 (violet)
  '#db2777', // Comparison 4 (pink)
  '#0891b2', // Comparison 5 (cyan)
];

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function niceLinearTicks(minVal, maxVal, targetCount = 5) {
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

  const niceMin = Math.floor(minVal / step) * step;
  const niceMax = Math.ceil(maxVal / step) * step;
  const ticks = [];
  for (let v = niceMin; v <= niceMax + step * 0.001; v += step) {
    const clean = Math.abs(v) < step * 1e-6 ? 0 : Math.round(v * 10000) / 10000;
    ticks.push(clean);
  }
  return { min: niceMin, max: niceMax, ticks };
}

function niceLogTicks(minVal, maxVal) {
  const safeMin = Math.max(minVal, 0.01);
  const safeMax = Math.max(maxVal, safeMin * 2);
  const minExp = Math.floor(Math.log10(safeMin));
  const maxExp = Math.ceil(Math.log10(safeMax));
  const candidates = [];
  for (let e = minExp; e <= maxExp; e += 1) {
    const base = Math.pow(10, e);
    for (const m of [1, 2, 5]) {
      const val = m * base;
      if (val >= safeMin * 0.85 && val <= safeMax * 1.15) {
        candidates.push(val);
      }
    }
  }
  // Downsample if too many ticks
  let ticks = candidates;
  if (ticks.length > 7) {
    const step = Math.ceil(ticks.length / 6);
    ticks = ticks.filter((_, i) => i % step === 0 || i === ticks.length - 1);
  }
  if (ticks.length < 2) {
    ticks = [safeMin, safeMax];
  }
  return {
    min: Math.min(safeMin * 0.92, ticks[0]),
    max: Math.max(safeMax * 1.08, ticks[ticks.length - 1]),
    ticks,
  };
}

function formatYAxisTick(value, scaleMode, currencyMode) {
  if (scaleMode === 'return') {
    if (value === 0) return '0%';
    const dec = Math.abs(value) < 5 && value % 1 !== 0 ? 1 : 0;
    return formatPctReturn(value, dec);
  }
  if (scaleMode === 'growth') {
    if (currencyMode === 'RAW') {
      return `${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`;
    }
    return formatMoneyCompact(value, currencyMode);
  }
  // price scale
  if (currencyMode === 'RAW') {
    if (value >= 1e6) return `${(value / 1e6).toFixed(1)}M`;
    if (value >= 1e4) return `${(value / 1e3).toFixed(0)}k`;
    if (value >= 100) return Math.round(value).toLocaleString('en-US');
    return value.toFixed(value < 10 ? 2 : 0);
  }
  return formatMoneyCompact(value, currencyMode);
}

/**
 * Renders the multi-series performance comparison chart into `container`.
 */
export function renderPerformanceChart(container, opts) {
  const {
    dates,
    fxSlice,
    seriesList, // [{ id, displaySymbol, name, color, isPrimary, isIndex, nativeCurrency, displayCurrency, displayPrices, metrics }]
    currencyMode, // 'RAW' | 'USD' | 'AUD' | 'INR'
    scaleMode, // 'return' | 'growth' | 'price'
    onHoverTooltip,
  } = opts;

  if (!dates.length || !seriesList.length) {
    container.innerHTML = `<div class="empty-chart"><p>No comparison data available</p></div>`;
    return;
  }

  const width = 880;
  const height = 340;
  const pad = { top: 22, right: 86, bottom: 38, left: 68 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const n = dates.length;

  // Determine values per series according to scaleMode
  const plotted = seriesList.map((s) => {
    let values;
    if (scaleMode === 'return') values = s.metrics.returnSeries;
    else if (scaleMode === 'growth') values = s.metrics.growthSeries;
    else values = s.displayPrices;
    return { ...s, values };
  });

  let rawMin = Infinity;
  let rawMax = -Infinity;
  for (const s of plotted) {
    for (const v of s.values) {
      if (Number.isFinite(v)) {
        if (v < rawMin) rawMin = v;
        if (v > rawMax) rawMax = v;
      }
    }
  }

  // Always include baseline 0 in return mode, 10000 in growth mode
  if (scaleMode === 'return') {
    rawMin = Math.min(rawMin, 0);
    rawMax = Math.max(rawMax, 0);
  } else if (scaleMode === 'growth') {
    rawMin = Math.min(rawMin, 10000);
    rawMax = Math.max(rawMax, 10000);
  }

  const useLog = scaleMode === 'price' && rawMin > 0 && rawMax / rawMin > 4.5;

  let yDomain;
  let sy;
  if (useLog) {
    yDomain = niceLogTicks(rawMin, rawMax);
    const logMin = Math.log10(yDomain.min);
    const logMax = Math.log10(yDomain.max);
    sy = (v) => {
      const lv = Math.log10(Math.max(v, yDomain.min));
      return pad.top + ((logMax - lv) / (logMax - logMin || 1)) * plotH;
    };
  } else {
    const padRange = (rawMax - rawMin || 1) * 0.08;
    yDomain = niceLinearTicks(
      scaleMode === 'price' ? Math.max(0, rawMin - padRange) : rawMin - padRange,
      rawMax + padRange,
      5
    );
    sy = (v) => pad.top + ((yDomain.max - v) / (yDomain.max - yDomain.min || 1)) * plotH;
  }

  const sx = (idx) => (n <= 1 ? pad.left : pad.left + (idx / (n - 1)) * plotW);

  // X-axis tick indices (5 to 7 evenly spaced)
  const tickTarget = Math.min(6, n - 1);
  const xTickIndices = [];
  for (let t = 0; t <= tickTarget; t += 1) {
    const idx = Math.round((t / Math.max(1, tickTarget)) * (n - 1));
    if (xTickIndices[xTickIndices.length - 1] !== idx) {
      xTickIndices.push(idx);
    }
  }
  const spanDays =
    (new Date(`${dates[n - 1]}T00:00:00Z`).getTime() - new Date(`${dates[0]}T00:00:00Z`).getTime()) /
    86400000;

  // Build paths and right-edge end badges (with anti-overlap spacing)
  const endLabels = plotted.map((s) => {
    const lastVal = s.values[n - 1];
    let text;
    if (scaleMode === 'return') {
      text = formatPctReturn(lastVal, 1);
    } else if (scaleMode === 'growth') {
      text =
        currencyMode === 'RAW'
          ? Math.round(lastVal).toLocaleString('en-US')
          : formatMoneyCompact(lastVal, currencyMode);
    } else {
      text = formatAssetPrice(lastVal, s.displayCurrency, {
        isIndex: s.isIndex,
        isRawMode: currencyMode === 'RAW',
        decimals: lastVal >= 1000 ? 0 : 2,
      });
    }
    return {
      id: s.id,
      color: s.color,
      isPrimary: s.isPrimary,
      y: sy(lastVal),
      text,
    };
  });

  // Resolve vertical overlaps among right-side end badges
  endLabels.sort((a, b) => a.y - b.y);
  const minGap = 19;
  for (let i = 1; i < endLabels.length; i += 1) {
    if (endLabels[i].y - endLabels[i - 1].y < minGap) {
      endLabels[i].y = endLabels[i - 1].y + minGap;
    }
  }
  // Clamp back inside bottom bound and push upward if needed
  const maxLabelY = pad.top + plotH - 4;
  if (endLabels.length && endLabels[endLabels.length - 1].y > maxLabelY) {
    endLabels[endLabels.length - 1].y = maxLabelY;
    for (let i = endLabels.length - 2; i >= 0; i -= 1) {
      if (endLabels[i + 1].y - endLabels[i].y < minGap) {
        endLabels[i].y = Math.max(pad.top + 8, endLabels[i + 1].y - minGap);
      }
    }
  }

  const baselineVal = scaleMode === 'return' ? 0 : scaleMode === 'growth' ? 10000 : null;

  // Area fill under primary series (only in % return or growth mode for clean visual anchor)
  const primary = plotted[0];
  let primaryAreaMarkup = '';
  if (primary && (scaleMode === 'return' || scaleMode === 'growth')) {
    const pts = primary.values.map((v, i) => `${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(' ');
    const baseY = sy(baselineVal).toFixed(1);
    const polyPts = `${sx(0).toFixed(1)},${baseY} ${pts} ${sx(n - 1).toFixed(1)},${baseY}`;
    primaryAreaMarkup = `<polygon points="${polyPts}" fill="${primary.color}" fill-opacity="0.07" />`;
  }

  const linesMarkup = plotted
    .slice()
    .reverse() // render primary on top
    .map((s) => {
      const d = s.values
        .map((v, i) => `${i === 0 ? 'M' : 'L'}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`)
        .join(' ');
      return `
        <path d="${d}" fill="none" stroke="${s.color}"
              stroke-width="${s.isPrimary ? 2.6 : 2}"
              stroke-opacity="${s.isPrimary ? 1 : 0.88}"
              stroke-linejoin="round" stroke-linecap="round" />
      `;
    })
    .join('');

  const endDotsMarkup = plotted
    .map((s) => {
      const lastVal = s.values[n - 1];
      return `
        <circle cx="${sx(n - 1).toFixed(1)}" cy="${sy(lastVal).toFixed(1)}"
                r="${s.isPrimary ? 4 : 3.2}" fill="${s.color}" stroke="#ffffff" stroke-width="1.5" />
      `;
    })
    .join('');

  const endBadgesMarkup = endLabels
    .map(
      (b) => `
      <g>
        <rect x="${width - pad.right + 8}" y="${(b.y - 9).toFixed(1)}" width="${pad.right - 12}" height="18"
              rx="5" fill="${b.color}" fill-opacity="${b.isPrimary ? 1 : 0.9}" />
        <text x="${width - pad.right + 8 + (pad.right - 12) / 2}" y="${(b.y + 3.5).toFixed(1)}"
              text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="700" class="tabular">
          ${escapeHtml(b.text)}
        </text>
      </g>
    `
    )
    .join('');

  const yAxisTitle =
    scaleMode === 'return'
      ? currencyMode === 'RAW'
        ? 'Return (% Native)'
        : `Return (% in ${currencyMode})`
      : scaleMode === 'growth'
        ? currencyMode === 'RAW'
          ? 'Growth of 10k (Native)'
          : `Growth of ${CURRENCY_META[currencyMode]?.symbol || ''}10k (${currencyMode})`
        : useLog
          ? currencyMode === 'RAW'
            ? 'Price (Native · Log)'
            : `Price (${currencyMode} · Log)`
          : currencyMode === 'RAW'
            ? 'Price (Native)'
            : `Price (${currencyMode})`;

  container.innerHTML = `
    <svg class="chart-svg perf-svg" viewBox="0 0 ${width} ${height}" role="img"
         aria-label="Multi-asset performance comparison chart">
      <!-- Horizontal Gridlines -->
      <g class="grid-lines">
        ${yDomain.ticks
          .map((v) => {
            const y = sy(v);
            const isBase = baselineVal !== null && Math.abs(v - baselineVal) < 1e-6;
            return `
              <line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${width - pad.right}" y2="${y.toFixed(1)}"
                    stroke="${isBase ? '#94a3b8' : '#eef1f5'}"
                    stroke-width="${isBase ? 1.4 : 1}"
                    ${isBase ? 'stroke-dasharray="4 4"' : ''} />
              <text x="${pad.left - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="axis-label">
                ${escapeHtml(formatYAxisTick(v, scaleMode, currencyMode))}
              </text>
            `;
          })
          .join('')}
        ${xTickIndices
          .map((idx) => {
            const x = sx(idx);
            return `
              <line x1="${x.toFixed(1)}" y1="${pad.top}" x2="${x.toFixed(1)}" y2="${height - pad.bottom}"
                    stroke="#f1f4f8" stroke-width="1" />
              <text x="${x.toFixed(1)}" y="${height - pad.bottom + 18}" text-anchor="middle" class="axis-label">
                ${escapeHtml(formatDateAxis(dates[idx], spanDays))}
              </text>
            `;
          })
          .join('')}
      </g>

      <!-- Y Axis Title -->
      <text x="15" y="${pad.top + plotH / 2}" text-anchor="middle" class="axis-title"
            transform="rotate(-90 15 ${pad.top + plotH / 2})">
        ${escapeHtml(yAxisTitle)}
      </text>

      ${primaryAreaMarkup}
      ${linesMarkup}
      ${endDotsMarkup}
      ${endBadgesMarkup}

      <!-- Dynamic Hover Crosshair Group -->
      <g class="perf-hover-group" hidden>
        <line class="perf-crosshair" x1="0" y1="${pad.top}" x2="0" y2="${height - pad.bottom}"
              stroke="#64748b" stroke-width="1.2" stroke-dasharray="3 3" />
        ${plotted
          .map(
            (s, i) => `
          <circle class="perf-hover-dot" data-series-idx="${i}" cx="0" cy="0" r="${s.isPrimary ? 5.2 : 4.2}"
                  fill="${s.color}" stroke="#ffffff" stroke-width="2" />
        `
          )
          .join('')}
      </g>

      <!-- Interactive Hit Area -->
      <rect class="perf-hit" x="${pad.left}" y="${pad.top}" width="${plotW}" height="${plotH}"
            fill="transparent" style="cursor: crosshair;" />
    </svg>
  `;

  container._perfState = {
    dates,
    fxSlice,
    plotted,
    currencyMode,
    scaleMode,
    sx,
    sy,
    pad,
    plotW,
    n,
    onHoverTooltip,
  };

  if (!container._perfBound) {
    container._perfBound = true;

    const handleMove = (ev) => {
      const cur = container._perfState;
      if (!cur) return;
      const hit = container.querySelector('.perf-hit');
      const hoverGroup = container.querySelector('.perf-hover-group');
      if (!hit || !hoverGroup) return;

      const rect = hit.getBoundingClientRect();
      if (
        ev.clientX < rect.left ||
        ev.clientX > rect.right ||
        ev.clientY < rect.top ||
        ev.clientY > rect.bottom
      ) {
        hoverGroup.setAttribute('hidden', '');
        cur.onHoverTooltip?.(null, null);
        return;
      }

      const ratio = Math.min(1, Math.max(0, (ev.clientX - rect.left) / (rect.width || 1)));
      const idx = Math.round(ratio * (cur.n - 1));
      const xPos = cur.sx(idx);

      hoverGroup.removeAttribute('hidden');
      const crosshair = hoverGroup.querySelector('.perf-crosshair');
      crosshair?.setAttribute('x1', xPos.toFixed(1));
      crosshair?.setAttribute('x2', xPos.toFixed(1));

      hoverGroup.querySelectorAll('.perf-hover-dot').forEach((dot) => {
        const sIdx = Number(dot.getAttribute('data-series-idx'));
        const s = cur.plotted[sIdx];
        if (!s) return;
        dot.setAttribute('cx', xPos.toFixed(1));
        dot.setAttribute('cy', cur.sy(s.values[idx]).toFixed(1));
      });

      if (cur.onHoverTooltip) {
        const dateStr = formatDateShort(cur.dates[idx], true);
        const fx = cur.fxSlice[idx];
        const fxSub =
          cur.currencyMode !== 'RAW' && fx
            ? `<div class="tt-name">FX: 1 USD = ₹${fx.usdInr.toFixed(2)} · A$${fx.usdAud.toFixed(2)} · 1 AUD = ₹${getFxRate('AUD', 'INR', fx).toFixed(2)}</div>`
            : `<div class="tt-name">Raw native currencies (no FX conversion)</div>`;

        const rowsHtml = cur.plotted
          .map((s) => {
            const ret = s.metrics.returnSeries[idx];
            const price = s.displayPrices[idx];
            const priceLabel = formatAssetPrice(price, s.displayCurrency, {
              isIndex: s.isIndex,
              isRawMode: cur.currencyMode === 'RAW',
            });
            const curBadge = cur.currencyMode === 'RAW' ? ` ${s.nativeCurrency}` : '';
            return `
              <div class="tt-row tt-perf-row">
                <span class="tt-series-label">
                  <span class="tt-dot" style="background:${s.color}"></span>
                  <strong>${escapeHtml(s.displaySymbol)}</strong>
                </span>
                <span class="tt-perf-vals">
                  <span>${escapeHtml(priceLabel)}${escapeHtml(curBadge)}</span>
                  <strong class="${ret >= 0 ? 'pos' : 'neg'}">${escapeHtml(formatPctReturn(ret, 2))}</strong>
                </span>
              </div>
            `;
          })
          .join('');

        cur.onHoverTooltip(
          ev,
          `<div class="tt-title">${escapeHtml(dateStr)}</div>${fxSub}${rowsHtml}`
        );
      }
    };

    const handleLeave = () => {
      const hoverGroup = container.querySelector('.perf-hover-group');
      hoverGroup?.setAttribute('hidden', '');
      container._perfState?.onHoverTooltip?.(null, null);
    };

    container.addEventListener('pointermove', handleMove);
    container.addEventListener('pointerleave', handleLeave);
  }
}
