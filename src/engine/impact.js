/**
 * Pure calculation utilities for free-float market-cap weighted index impact.
 */

export function getTotalWeight(stocks) {
  return stocks.reduce((sum, s) => sum + (Number(s.weight) > 0 ? Number(s.weight) : 0), 0);
}

/**
 * Returns a copy of stocks whose weights sum to exactly 100.00 (up to 2 decimals,
 * placing any rounding remainder on the largest constituent).
 */
export function normalizeWeights(stocks) {
  const total = getTotalWeight(stocks);
  if (total <= 0) return stocks.map((s) => ({ ...s, weight: 0 }));

  const scaled = stocks.map((s) => ({
    ...s,
    weight: Math.round(((Math.max(0, Number(s.weight) || 0) / total) * 100) * 100) / 100,
  }));

  const roundedSum = Math.round(scaled.reduce((a, s) => a + s.weight, 0) * 100) / 100;
  const diff = Math.round((100 - roundedSum) * 100) / 100;
  if (diff !== 0 && scaled.length > 0) {
    let maxIdx = 0;
    for (let i = 1; i < scaled.length; i += 1) {
      if (scaled[i].weight > scaled[maxIdx].weight) maxIdx = i;
    }
    scaled[maxIdx].weight = Math.round((scaled[maxIdx].weight + diff) * 100) / 100;
  }
  return scaled;
}

/**
 * Computes index-level impact when a single constituent moves by changePct (%).
 */
export function calcStockImpact({ indexLevel, weightPct, changePct, totalWeight = 100 }) {
  const base = Number(indexLevel) || 0;
  const denom = totalWeight > 0 ? totalWeight : 100;
  const effectiveWeight = Math.max(0, Number(weightPct) || 0) / denom; // fraction 0..1
  const returnFrac = (Number(changePct) || 0) / 100;

  const deltaPoints = base * effectiveWeight * returnFrac;
  const deltaPct = effectiveWeight * (Number(changePct) || 0);
  const newIndex = base + deltaPoints;
  const pointsPer1Pct = base * effectiveWeight * 0.01;

  const newTotalFrac = 1 + effectiveWeight * returnFrac;
  const newWeightPct =
    newTotalFrac > 0 ? ((effectiveWeight * (1 + returnFrac)) / newTotalFrac) * 100 : effectiveWeight * 100;

  return {
    effectiveWeightPct: effectiveWeight * 100,
    deltaPoints,
    deltaPct,
    newIndex,
    pointsPer1Pct,
    newWeightPct,
  };
}

/**
 * Reverse calculator: required stock % change to produce targetPoints on the index.
 */
export function calcRequiredMove({ indexLevel, weightPct, targetPoints, totalWeight = 100 }) {
  const base = Number(indexLevel) || 0;
  const denom = totalWeight > 0 ? totalWeight : 100;
  const effectiveWeight = Math.max(0, Number(weightPct) || 0) / denom;
  const pointsPer1Pct = base * effectiveWeight * 0.01;
  if (pointsPer1Pct <= 0) return null;
  return (Number(targetPoints) || 0) / pointsPer1Pct;
}

/**
 * Computes combined multi-stock index impact and sector roll-ups.
 * changesMap: plain object or Map mapping symbol -> changePct (%).
 */
export function calcPortfolioSimulation({ indexLevel, stocks, changesMap }) {
  const base = Number(indexLevel) || 0;
  const totalWeight = getTotalWeight(stocks) || 100;
  const getChange = (symbol) => {
    const raw = changesMap instanceof Map ? changesMap.get(symbol) : changesMap?.[symbol];
    const num = Number(raw);
    return Number.isFinite(num) ? num : 0;
  };

  let deltaPoints = 0;
  let up = 0;
  let down = 0;
  let flat = 0;
  const sectorMap = new Map();

  const items = stocks.map((stock) => {
    const changePct = getChange(stock.symbol);
    const effW = Math.max(0, Number(stock.weight) || 0) / totalWeight;
    const pts = base * effW * (changePct / 100);
    const ptsPer1Pct = base * effW * 0.01;

    deltaPoints += pts;
    if (changePct > 0.0001) up += 1;
    else if (changePct < -0.0001) down += 1;
    else flat += 1;

    const prev = sectorMap.get(stock.sector) || {
      sector: stock.sector,
      weightPct: 0,
      pointsPer1Pct: 0,
      deltaPoints: 0,
      count: 0,
      movedCount: 0,
    };
    prev.weightPct += effW * 100;
    prev.pointsPer1Pct += ptsPer1Pct;
    prev.deltaPoints += pts;
    prev.count += 1;
    if (Math.abs(changePct) > 0.0001) prev.movedCount += 1;
    sectorMap.set(stock.sector, prev);

    return {
      ...stock,
      changePct,
      effectiveWeightPct: effW * 100,
      pointsPer1Pct: ptsPer1Pct,
      deltaPoints: pts,
    };
  });

  const deltaPct = base > 0 ? (deltaPoints / base) * 100 : 0;
  const movers = items
    .filter((item) => Math.abs(item.changePct) > 0.0001)
    .sort((a, b) => Math.abs(b.deltaPoints) - Math.abs(a.deltaPoints));

  const sectors = Array.from(sectorMap.values()).sort((a, b) => b.weightPct - a.weightPct);

  return {
    baseIndex: base,
    newIndex: base + deltaPoints,
    deltaPoints,
    deltaPct,
    totalWeight,
    breadth: { up, down, flat },
    items,
    movers,
    sectors,
  };
}

/**
 * Parses CSV lines containing `Symbol, Weight[, Price]` and merges matching
 * records into existingStocks. Accepts optional header row and `%` signs.
 */
export function parseWeightsCsv(csvText, existingStocks) {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const bySymbol = new Map(existingStocks.map((s) => [s.symbol.toUpperCase(), { ...s }]));
  let updatedCount = 0;
  let skippedCount = 0;
  const unknownSymbols = [];

  for (const line of lines) {
    const parts = line.split(',').map((p) => p.replace(/^"|"$/g, '').trim());
    if (parts.length < 2) {
      skippedCount += 1;
      continue;
    }

    const sym = parts[0].toUpperCase();
    if (!sym || sym === 'SYMBOL' || sym === 'TICKER' || sym === 'STOCK') {
      continue;
    }

    const weightRaw = parts[1].replace(/%/g, '').trim();
    const weight = Number(weightRaw);
    if (!Number.isFinite(weight) || weight < 0) {
      skippedCount += 1;
      continue;
    }

    const existing = bySymbol.get(sym);
    if (!existing) {
      unknownSymbols.push(sym);
      continue;
    }

    existing.weight = weight;
    if (parts.length >= 3 && parts[2] !== '') {
      const priceRaw = parts[2].replace(/[₹$,]/g, '').trim();
      const price = Number(priceRaw);
      if (Number.isFinite(price) && price > 0) {
        existing.price = price;
      }
    }
    updatedCount += 1;
  }

  return {
    stocks: existingStocks.map((s) => bySymbol.get(s.symbol.toUpperCase())),
    updatedCount,
    skippedCount,
    unknownSymbols,
  };
}

/**
 * Formats numbers cleanly with Indian-style or standard grouping and explicit signs.
 */
export function formatNumber(value, decimals = 2, locale = 'en-IN') {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return num.toLocaleString(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatSigned(value, decimals = 2, suffix = '', locale = 'en-IN') {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  const rounded = Object.is(num, -0) || Math.abs(num) < Math.pow(10, -decimals) / 2 ? 0 : num;
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '';
  return `${sign}${formatNumber(Math.abs(rounded), decimals, locale)}${suffix}`;
}

export function formatInr(value, decimals = 2) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return `₹${formatNumber(num, decimals)}`;
}

export function toCsv(stocks) {
  const header = 'Symbol,Weight,Price,Sector,Name';
  const rows = stocks.map(
    (s) => `${s.symbol},${s.weight.toFixed(2)},${s.price},"${s.sector}","${s.name}"`
  );
  return [header, ...rows].join('\n');
}
