import { SECTOR_COLORS as DEFAULT_SECTOR_COLORS } from '../data/funds.js';
import { calcStockImpact, formatNumber, formatSigned } from '../engine/impact.js';

const DEFAULT_FMT = {
  fundName: 'Nifty 50',
  ticker: 'NIFTY 50',
  kindLabel: 'index',
  unitLabel: 'pts',
  minChartY: 25,
  minBarMax: 10,
  sectorColors: DEFAULT_SECTOR_COLORS,
  formatValue: (v, d = 2) => formatNumber(v, d),
  formatDelta: (v, d = 2) => formatSigned(v, d, ' pts'),
  formatDeltaShort: (v) => formatSigned(v, 1, ' pts'),
  formatSens: (v) => `${formatNumber(v, 2)} pts`,
  formatSensSigned: (v) => formatSigned(v, 2, ' pts'),
  formatAxis: (v) => (v === 0 ? '0' : `${v > 0 ? '+' : '−'}${formatNumber(Math.abs(v), 0)}`),
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function niceStep(maxAbs, targetTicks = 4) {
  if (maxAbs <= 0) return 10;
  const rough = maxAbs / targetTicks;
  const pow = Math.pow(10, Math.floor(Math.log10(rough)));
  const frac = rough / pow;
  let nice = 1;
  if (frac <= 1) nice = 1;
  else if (frac <= 2) nice = 2;
  else if (frac <= 2.5) nice = 2.5;
  else if (frac <= 5) nice = 5;
  else nice = 10;
  return nice * pow;
}

/**
 * Renders the interactive sensitivity line chart showing Nifty 50 point impact
 * across stock % change, with optional comparison stock and drag/click scrubbing.
 */
export function renderSensitivityChart(container, opts) {
  const {
    stock,
    compareStock,
    indexLevel,
    totalWeight,
    changePct,
    fmt: rawFmt,
    onChangePct,
    onHoverTooltip,
  } = opts;
  const fmt = rawFmt || DEFAULT_FMT;

  const width = 760;
  const height = 290;
  const pad = { top: 24, right: 28, bottom: 42, left: 62 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const xMax = Math.abs(changePct) > 10 ? 20 : 10;
  const xMin = -xMax;

  const primaryEdge = Math.abs(
    calcStockImpact({ indexLevel, weightPct: stock.weight, changePct: xMax, totalWeight }).deltaPoints
  );
  const compareEdge = compareStock
    ? Math.abs(
        calcStockImpact({
          indexLevel,
          weightPct: compareStock.weight,
          changePct: xMax,
          totalWeight,
        }).deltaPoints
      )
    : 0;

  const rawYMax = Math.max(primaryEdge, compareEdge, fmt.minChartY);
  const yStep = niceStep(rawYMax, 3);
  const yMax = Math.ceil(rawYMax / yStep) * yStep;
  const yMin = -yMax;

  const sx = (x) => pad.left + ((x - xMin) / (xMax - xMin)) * plotW;
  const sy = (y) => pad.top + ((yMax - y) / (yMax - yMin)) * plotH;

  const yTicks = [];
  for (let v = yMin; v <= yMax + yStep * 0.001; v += yStep) {
    yTicks.push(Math.abs(v) < 1e-9 ? 0 : Math.round(v * 10000) / 10000);
  }

  const xStep = xMax === 20 ? 5 : 2;
  const xTicks = [];
  for (let v = xMin; v <= xMax; v += xStep) {
    xTicks.push(v);
  }

  const activeImpact = calcStockImpact({
    indexLevel,
    weightPct: stock.weight,
    changePct,
    totalWeight,
  });

  const pNeg = calcStockImpact({ indexLevel, weightPct: stock.weight, changePct: xMin, totalWeight });
  const pPos = calcStockImpact({ indexLevel, weightPct: stock.weight, changePct: xMax, totalWeight });

  const accent =
    changePct > 0.001 ? '#059669' : changePct < -0.001 ? '#dc2626' : '#2563eb';
  const fillSoft =
    changePct > 0.001
      ? 'rgba(5, 150, 105, 0.14)'
      : changePct < -0.001
        ? 'rgba(220, 38, 38, 0.13)'
        : 'rgba(37, 99, 235, 0.08)';

  let compareMarkup = '';
  let compareDotMarkup = '';
  if (compareStock) {
    const cNeg = calcStockImpact({
      indexLevel,
      weightPct: compareStock.weight,
      changePct: xMin,
      totalWeight,
    });
    const cPos = calcStockImpact({
      indexLevel,
      weightPct: compareStock.weight,
      changePct: xMax,
      totalWeight,
    });
    const cActive = calcStockImpact({
      indexLevel,
      weightPct: compareStock.weight,
      changePct,
      totalWeight,
    });
    compareMarkup = `
      <line x1="${sx(xMin)}" y1="${sy(cNeg.deltaPoints)}" x2="${sx(xMax)}" y2="${sy(cPos.deltaPoints)}"
            stroke="#94a3b8" stroke-width="2" stroke-dasharray="6 5" />
    `;
    compareDotMarkup = `
      <circle cx="${sx(changePct)}" cy="${sy(cActive.deltaPoints)}" r="4.5"
              fill="#ffffff" stroke="#64748b" stroke-width="2" />
    `;
  }

  // Shaded triangle between 0 and active point
  const x0 = sx(0);
  const y0 = sy(0);
  const xa = sx(changePct);
  const ya = sy(activeImpact.deltaPoints);

  // Reference callout box placement (avoid clipping top/sides)
  const labelText = fmt.formatDeltaShort(activeImpact.deltaPoints);
  const labelW = Math.max(76, labelText.length * 7.4 + 18);
  const labelX = Math.min(Math.max(xa - labelW / 2, pad.left + 4), width - pad.right - labelW - 4);
  const placeBelow = ya < pad.top + 38;
  const labelY = placeBelow ? ya + 14 : ya - 34;

  container.innerHTML = `
    <svg class="chart-svg sensitivity-svg" viewBox="0 0 ${width} ${height}" role="img"
         aria-label="Sensitivity curve of ${escapeHtml(fmt.fundName)} change versus ${escapeHtml(stock.symbol)} percentage change">
      <!-- Gridlines -->
      <g class="grid-lines">
        ${yTicks
          .map(
            (v) => `
          <line x1="${pad.left}" y1="${sy(v)}" x2="${width - pad.right}" y2="${sy(v)}"
                stroke="${v === 0 ? '#cbd5e1' : '#eef1f5'}"
                stroke-width="${v === 0 ? 1.5 : 1}" />
          <text x="${pad.left - 10}" y="${sy(v) + 4}" text-anchor="end" class="axis-label">
            ${escapeHtml(fmt.formatAxis(v))}
          </text>
        `
          )
          .join('')}
        ${xTicks
          .map(
            (v) => `
          <line x1="${sx(v)}" y1="${pad.top}" x2="${sx(v)}" y2="${height - pad.bottom}"
                stroke="${v === 0 ? '#cbd5e1' : '#f1f4f8'}"
                stroke-width="${v === 0 ? 1.5 : 1}" />
          <text x="${sx(v)}" y="${height - pad.bottom + 18}" text-anchor="middle" class="axis-label">
            ${v === 0 ? '0%' : `${v > 0 ? '+' : '−'}${Math.abs(v)}%`}
          </text>
        `
          )
          .join('')}
      </g>

      <!-- Axis titles -->
      <text x="${pad.left + plotW / 2}" y="${height - 6}" text-anchor="middle" class="axis-title">
        ${escapeHtml(stock.symbol)} Price Change (%) — click or drag chart to adjust
      </text>
      <text x="15" y="${pad.top + plotH / 2}" text-anchor="middle" class="axis-title"
            transform="rotate(-90 15 ${pad.top + plotH / 2})">
        ${escapeHtml(fmt.fundName)} (${escapeHtml(fmt.unitLabel)})
      </text>

      <!-- Shaded active delta wedge -->
      <polygon points="${x0},${y0} ${xa},${y0} ${xa},${ya}" fill="${fillSoft}" />

      <!-- Positive / negative subtle zone tint on primary line -->
      ${compareMarkup}

      <!-- Primary stock sensitivity line -->
      <line x1="${sx(xMin)}" y1="${sy(pNeg.deltaPoints)}" x2="${x0}" y2="${y0}"
            stroke="#dc2626" stroke-width="2.75" stroke-opacity="0.85" />
      <line x1="${x0}" y1="${y0}" x2="${sx(xMax)}" y2="${sy(pPos.deltaPoints)}"
            stroke="#059669" stroke-width="2.75" stroke-opacity="0.85" />

      <!-- Active guide lines -->
      <line x1="${xa}" y1="${pad.top}" x2="${xa}" y2="${height - pad.bottom}"
            stroke="${accent}" stroke-width="1.25" stroke-dasharray="3 3" stroke-opacity="0.7" />
      <line x1="${pad.left}" y1="${ya}" x2="${xa}" y2="${ya}"
            stroke="${accent}" stroke-width="1.25" stroke-dasharray="3 3" stroke-opacity="0.5" />

      ${compareDotMarkup}

      <!-- Active marker -->
      <circle cx="${xa}" cy="${ya}" r="11" fill="${accent}" fill-opacity="0.14" />
      <circle cx="${xa}" cy="${ya}" r="5.5" fill="${accent}" stroke="#ffffff" stroke-width="2.2" />

      <!-- Active callout pill -->
      <g class="chart-callout">
        <rect x="${labelX}" y="${labelY}" width="${labelW}" height="22" rx="6"
              fill="${accent}" />
        <text x="${labelX + labelW / 2}" y="${labelY + 14.5}" text-anchor="middle"
              fill="#ffffff" font-size="11.5" font-weight="600" class="tabular">
          ${escapeHtml(labelText)}
        </text>
      </g>

      <!-- Invisible interactive hit overlay -->
      <rect class="chart-hit" x="${pad.left}" y="${pad.top}" width="${plotW}" height="${plotH}"
            fill="transparent" style="cursor: ew-resize;" />
    </svg>
  `;

  container._sensOpts = {
    stock,
    compareStock,
    indexLevel,
    totalWeight,
    xMin,
    xMax,
    fmt,
    onChangePct,
    onHoverTooltip,
  };

  if (!container._sensBound) {
    container._sensBound = true;
    let dragging = false;

    const pctFromEvent = (ev) => {
      const hit = container.querySelector('.chart-hit');
      const cur = container._sensOpts;
      if (!hit || !cur) return 0;
      const rect = hit.getBoundingClientRect();
      if (rect.width <= 0) return 0;
      const ratio = Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width));
      const raw = cur.xMin + ratio * (cur.xMax - cur.xMin);
      return Math.round(raw * 10) / 10;
    };

    const isInsideHit = (ev) => {
      const hit = container.querySelector('.chart-hit');
      if (!hit) return false;
      const r = hit.getBoundingClientRect();
      return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
    };

    container.addEventListener('pointerdown', (ev) => {
      if (!isInsideHit(ev)) return;
      dragging = true;
      container.setPointerCapture?.(ev.pointerId);
      container._sensOpts?.onChangePct?.(pctFromEvent(ev));
    });

    container.addEventListener('pointermove', (ev) => {
      const cur = container._sensOpts;
      if (!cur) return;
      if (!dragging && !isInsideHit(ev)) {
        cur.onHoverTooltip?.(null, null);
        return;
      }
      const hoverPct = pctFromEvent(ev);
      if (dragging) {
        cur.onChangePct?.(hoverPct);
      }
      if (cur.onHoverTooltip) {
        const imp = calcStockImpact({
          indexLevel: cur.indexLevel,
          weightPct: cur.stock.weight,
          changePct: hoverPct,
          totalWeight: cur.totalWeight,
        });
        const levelHeading = cur.fmt.kindLabel === 'ETF' ? 'ETF price' : 'Index level';
        let html = `
          <div class="tt-title">${escapeHtml(cur.stock.symbol)} at ${formatSigned(hoverPct, 1, '%')}</div>
          <div class="tt-row"><span>${escapeHtml(cur.fmt.fundName)} impact</span><strong class="${imp.deltaPoints >= 0 ? 'pos' : 'neg'}">${escapeHtml(cur.fmt.formatDelta(imp.deltaPoints))}</strong></div>
          <div class="tt-row"><span>${levelHeading}</span><strong>${escapeHtml(cur.fmt.formatValue(imp.newIndex))}</strong></div>
        `;
        if (cur.compareStock) {
          const cImp = calcStockImpact({
            indexLevel: cur.indexLevel,
            weightPct: cur.compareStock.weight,
            changePct: hoverPct,
            totalWeight: cur.totalWeight,
          });
          html += `<div class="tt-row tt-muted"><span>${escapeHtml(cur.compareStock.symbol)}</span><span>${escapeHtml(cur.fmt.formatDelta(cImp.deltaPoints))}</span></div>`;
        }
        cur.onHoverTooltip(ev, html);
      }
    });

    const endDrag = () => {
      dragging = false;
    };
    container.addEventListener('pointerup', endDrag);
    container.addEventListener('pointercancel', endDrag);
    container.addEventListener('pointerleave', () => {
      if (!dragging) container._sensOpts?.onHoverTooltip?.(null, null);
    });
  }
}

/**
 * Simple squarified treemap layout (Bruls, Huizing, van Wijk).
 */
function squarify(items, x, y, w, h) {
  const rects = [];
  const totalValue = items.reduce((s, it) => s + it.value, 0);
  if (totalValue <= 0 || w <= 0 || h <= 0) return rects;

  const area = w * h;
  const normalized = items
    .filter((it) => it.value > 0)
    .sort((a, b) => b.value - a.value)
    .map((it) => ({ ...it, area: (it.value / totalValue) * area }));

  const worst = (row, side) => {
    if (!row.length || side <= 0) return Infinity;
    let sum = 0;
    let min = Infinity;
    let max = 0;
    for (const r of row) {
      sum += r.area;
      if (r.area < min) min = r.area;
      if (r.area > max) max = r.area;
    }
    const s2 = side * side;
    return Math.max((s2 * max) / (sum * sum), (sum * sum) / (s2 * min));
  };

  let cx = x;
  let cy = y;
  let cw = w;
  let ch = h;
  let row = [];

  const layoutRow = (r) => {
    const sum = r.reduce((s, it) => s + it.area, 0);
    if (cw >= ch) {
      const rw = sum / ch;
      let ry = cy;
      for (const it of r) {
        const rh = it.area / rw;
        rects.push({ ...it, x: cx, y: ry, w: rw, h: rh });
        ry += rh;
      }
      cx += rw;
      cw -= rw;
    } else {
      const rh = sum / cw;
      let rx = cx;
      for (const it of r) {
        const rw = it.area / rh;
        rects.push({ ...it, x: rx, y: cy, w: rw, h: rh });
        rx += rw;
      }
      cy += rh;
      ch -= rh;
    }
  };

  for (const item of normalized) {
    const side = Math.min(cw, ch);
    if (row.length === 0 || worst([...row, item], side) <= worst(row, side)) {
      row.push(item);
    } else {
      layoutRow(row);
      row = [item];
    }
  }
  if (row.length) layoutRow(row);
  return rects;
}

function heatColor(changePct) {
  if (Math.abs(changePct) < 0.001) return '#e9edf2';
  const intensity = Math.min(1, Math.abs(changePct) / 6);
  if (changePct > 0) {
    const r = Math.round(209 - intensity * 195);
    const g = Math.round(250 - intensity * 100);
    const b = Math.round(229 - intensity * 124);
    return `rgb(${r}, ${g}, ${b})`;
  }
  const r = Math.round(254 - intensity * 34);
  const g = Math.round(226 - intensity * 188);
  const b = Math.round(226 - intensity * 188);
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Renders the interactive Nifty 50 Weight / Impact Treemap.
 */
export function renderTreemap(container, opts) {
  const { items, mode, selectedSymbol, fmt: rawFmt, onSelect, onHoverTooltip } = opts;
  const fmt = rawFmt || DEFAULT_FMT;
  const sectorColors = fmt.sectorColors || DEFAULT_SECTOR_COLORS;
  const width = Math.max(320, Math.round(container.clientWidth || 920));
  const height = width < 560 ? 300 : 360;

  const rects = squarify(
    items.map((it) => ({ ...it, value: it.effectiveWeightPct })),
    0,
    0,
    width,
    height
  );

  const tilesMarkup = rects
    .map((r) => {
      const isSelected = r.symbol === selectedSymbol;
      let fill = '#f1f5f9';
      let textColor = '#0f172a';
      let subColor = '#475569';
      let stroke = '#ffffff';
      let strokeW = 2;

      if (mode === 'scenario') {
        fill = heatColor(r.changePct);
        const strong = Math.abs(r.changePct) >= 2.8;
        textColor = strong ? '#ffffff' : '#0f172a';
        subColor = strong ? 'rgba(255,255,255,0.88)' : '#334155';
      } else {
        const baseColor = sectorColors[r.sector] || '#475569';
        fill = isSelected ? baseColor : `${baseColor}1f`;
        textColor = isSelected ? '#ffffff' : '#0f172a';
        subColor = isSelected ? 'rgba(255,255,255,0.88)' : '#475569';
        if (isSelected) {
          stroke = '#0f172a';
          strokeW = 2.5;
        }
      }

      const showSymbol = r.w >= 46 && r.h >= 24;
      const showSub = r.w >= 54 && r.h >= 40;
      const showPts = r.w >= 76 && r.h >= 58;
      const fontSize = Math.min(14, Math.max(9.5, Math.sqrt(r.w * r.h) / 7.2));

      const subText =
        mode === 'scenario' && Math.abs(r.changePct) > 0.001
          ? formatSigned(r.changePct, 1, '%')
          : `${r.effectiveWeightPct.toFixed(2)}%`;

      const ptsText =
        mode === 'scenario' && Math.abs(r.changePct) > 0.001
          ? fmt.formatDeltaShort(r.deltaPoints)
          : `${fmt.formatSens(r.pointsPer1Pct)}/1%`;

      return `
        <g class="treemap-tile ${isSelected ? 'is-selected' : ''}"
           data-symbol="${escapeHtml(r.symbol)}"
           role="button" tabindex="0"
           aria-label="${escapeHtml(r.name)}, weight ${r.effectiveWeightPct.toFixed(2)}%">
          <rect x="${r.x + 1}" y="${r.y + 1}" width="${Math.max(0, r.w - 2)}" height="${Math.max(0, r.h - 2)}"
                rx="5" fill="${fill}" stroke="${stroke}" stroke-width="${strokeW}" />
          ${
            showSymbol
              ? `<text x="${r.x + r.w / 2}" y="${r.y + r.h / 2 + (showSub ? (showPts ? -10 : -4) : 4)}"
                       text-anchor="middle" fill="${textColor}" font-size="${fontSize.toFixed(1)}" font-weight="700"
                       class="tile-sym">${escapeHtml(r.symbol)}</text>`
              : ''
          }
          ${
            showSub
              ? `<text x="${r.x + r.w / 2}" y="${r.y + r.h / 2 + (showPts ? 6 : 11)}"
                       text-anchor="middle" fill="${subColor}" font-size="${Math.max(9, fontSize - 2).toFixed(1)}"
                       font-weight="600" class="tabular">${escapeHtml(subText)}</text>`
              : ''
          }
          ${
            showPts
              ? `<text x="${r.x + r.w / 2}" y="${r.y + r.h / 2 + 21}"
                       text-anchor="middle" fill="${subColor}" font-size="9.5" opacity="0.88"
                       class="tabular">${escapeHtml(ptsText)}</text>`
              : ''
          }
        </g>
      `;
    })
    .join('');

  container.innerHTML = `
    <svg class="chart-svg treemap-svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
      ${tilesMarkup}
    </svg>
  `;

  const bySymbol = new Map(items.map((it) => [it.symbol, it]));

  container.querySelectorAll('.treemap-tile').forEach((el) => {
    const sym = el.getAttribute('data-symbol');
    const item = bySymbol.get(sym);
    if (!item) return;

    const activate = () => onSelect?.(sym);
    el.addEventListener('click', activate);
    el.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        activate();
      }
    });
    el.addEventListener('pointermove', (ev) => {
      if (!onHoverTooltip) return;
      const moveRow =
        mode === 'scenario'
          ? `
            <div class="tt-row"><span>Simulated move</span><strong class="${item.changePct >= 0 ? 'pos' : 'neg'}">${formatSigned(item.changePct, 2, '%')}</strong></div>
            <div class="tt-row"><span>${escapeHtml(fmt.fundName)} impact</span><strong class="${item.deltaPoints >= 0 ? 'pos' : 'neg'}">${escapeHtml(fmt.formatDelta(item.deltaPoints))}</strong></div>
          `
          : '';
      const weightHeading = fmt.kindLabel === 'ETF' ? 'ETF weight' : 'Index weight';
      onHoverTooltip(
        ev,
        `
          <div class="tt-title">${escapeHtml(item.symbol)} <span class="tt-sub">${escapeHtml(item.sector)}</span></div>
          <div class="tt-name">${escapeHtml(item.name)}</div>
          <div class="tt-row"><span>${weightHeading}</span><strong>${item.effectiveWeightPct.toFixed(2)}%</strong></div>
          <div class="tt-row"><span>Per +1% move</span><strong>${escapeHtml(fmt.formatSensSigned(item.pointsPer1Pct))}</strong></div>
          ${moveRow}
          <div class="tt-hint">${mode === 'scenario' ? 'Click to add / edit move' : 'Click to compare performance & currencies'}</div>
        `
      );
    });
    el.addEventListener('pointerleave', () => onHoverTooltip?.(null, null));
  });
}

/**
 * Renders a diverging horizontal bar chart for multi-stock scenario contributions.
 */
export function renderContributionChart(container, { movers, totalDelta, fmt: rawFmt, onSelect }) {
  const fmt = rawFmt || DEFAULT_FMT;
  if (!movers.length) {
    container.innerHTML = `
      <div class="empty-chart">
        <p>No stocks moved yet.</p>
        <span>Pick a preset above, shock a sector, or add a stock to see each constituent's contribution.</span>
      </div>
    `;
    return;
  }

  const shown = movers.slice(0, 14);
  const rest = movers.slice(14);
  const rows = shown.map((m) => ({
    label: m.symbol,
    sub: formatSigned(m.changePct, 1, '%'),
    value: m.deltaPoints,
    symbol: m.symbol,
  }));

  if (rest.length > 0) {
    const restSum = rest.reduce((s, m) => s + m.deltaPoints, 0);
    rows.push({
      label: `+${rest.length} others`,
      sub: '',
      value: restSum,
      symbol: null,
      isOther: true,
    });
  }

  rows.push({
    label: `NET ${fmt.ticker}`,
    sub: 'Total',
    value: totalDelta,
    isTotal: true,
  });

  const maxAbs = Math.max(...rows.map((r) => Math.abs(r.value)), fmt.minBarMax);

  container.innerHTML = `
    <div class="div-bars">
      ${rows
        .map((r) => {
          const pct = Math.min(100, (Math.abs(r.value) / maxAbs) * 100);
          const isPos = r.value >= 0;
          const tone = r.isTotal
            ? isPos
              ? 'total-pos'
              : 'total-neg'
            : isPos
              ? 'pos'
              : 'neg';
          return `
            <div class="div-row ${r.isTotal ? 'is-total' : ''} ${r.symbol ? 'is-clickable' : ''}"
                 ${r.symbol ? `data-symbol="${escapeHtml(r.symbol)}"` : ''}>
              <div class="div-label">
                <span class="div-sym">${escapeHtml(r.label)}</span>
                ${r.sub ? `<span class="div-sub tabular">${escapeHtml(r.sub)}</span>` : ''}
              </div>
              <div class="div-track">
                <div class="div-half left">
                  ${!isPos ? `<div class="div-fill ${tone}" style="width:${pct.toFixed(1)}%"></div>` : ''}
                </div>
                <div class="div-axis"></div>
                <div class="div-half right">
                  ${isPos ? `<div class="div-fill ${tone}" style="width:${pct.toFixed(1)}%"></div>` : ''}
                </div>
              </div>
              <div class="div-val tabular ${isPos ? 'pos' : 'neg'}">
                ${escapeHtml(fmt.formatDelta(r.value))}
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;

  container.querySelectorAll('.div-row[data-symbol]').forEach((el) => {
    el.addEventListener('click', () => onSelect?.(el.getAttribute('data-symbol')));
  });
}
