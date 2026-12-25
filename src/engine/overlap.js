/**
 * Pure Multi-ETF & ADR Portfolio Overlap / Look-Through X-Ray Engine.
 *
 * Canonicalizes demerged / alias tickers (e.g. TATAMOTORS -> TMPV) so holdings
 * across NIFTY 50, INCO, IIND, and NYSE ADRs aggregate accurately.
 */

import { buildOverlapInstrumentCatalog } from '../data/etfHoldings.js';

export const SYMBOL_ALIASES = {
  TATAMOTORS: 'TMPV',
};

export function canonicalizeSymbol(symbol) {
  const sym = String(symbol || '').trim().toUpperCase();
  return SYMBOL_ALIASES[sym] || sym;
}

/**
 * Attaches cumulative `runningTotalPct` sequentially across a list of holdings.
 */
export function withRunningTotal(holdings = []) {
  let running = 0;
  return holdings.map((h) => {
    running += Number(h?.combinedWeightPct) || 0;
    return { ...h, runningTotalPct: running };
  });
}

/**
 * Computes combined stock-level exposure, sector breakdown, pairwise ETF overlap,
 * and blended MER across any combination of ETFs and single-stock ADRs.
 */
export function computePortfolioOverlap({
  allocations = [],
  funds = null,
  fundStates = null,
} = {}) {
  const catalog = funds || buildOverlapInstrumentCatalog(fundStates);
  const fundMap = new Map(catalog.map((f) => [f.id, f]));

  // Aggregate duplicate fund rows defensively and keep only positive amounts
  const allocTotals = new Map();
  for (const row of allocations) {
    const id = String(row?.fundId || '').trim();
    const amt = Number(row?.amount);
    if (!id || !fundMap.has(id) || !Number.isFinite(amt) || amt <= 0) continue;
    allocTotals.set(id, (allocTotals.get(id) || 0) + amt);
  }

  const totalAmount = Array.from(allocTotals.values()).reduce((sum, v) => sum + v, 0);
  if (totalAmount <= 0 || allocTotals.size === 0) {
    return {
      activeFunds: [],
      holdings: [],
      sectors: [],
      pairwiseOverlaps: [],
      summary: {
        totalAmount: 0,
        activeFundCount: 0,
        blendedMerPct: 0,
        uniqueStockCount: 0,
        overlapStockCount: 0,
        tripleOverlapCount: 0,
        overlapWeightPct: 0,
        topStock: null,
        top10WeightPct: 0,
      },
    };
  }

  const activeFunds = [];
  const weightsByFund = new Map(); // fundId -> Map(canonicalSymbol -> normalizedPct)
  const stockMap = new Map(); // canonicalSymbol -> aggregated holding
  let blendedMerPct = 0;

  for (const [fundId, amount] of allocTotals.entries()) {
    const fund = fundMap.get(fundId);
    const allocationPct = (amount / totalAmount) * 100;
    const fundShare = amount / totalAmount;
    blendedMerPct += fundShare * (Number(fund.merPct) || 0);

    const rawHoldings = (fund.getHoldings(fundStates) || []).filter(
      (h) => h && h.symbol && Number(h.weight) > 0
    );
    const rawWeightSum = rawHoldings.reduce((s, h) => s + Number(h.weight), 0);
    if (rawWeightSum <= 0) continue;

    activeFunds.push({
      id: fund.id,
      ticker: fund.ticker,
      name: fund.name,
      exchange: fund.exchange,
      currency: fund.currency,
      merPct: Number(fund.merPct) || 0,
      color: fund.color,
      kind: fund.kind,
      snapshotNote: fund.snapshotNote,
      amount,
      allocationPct,
      holdingCount: rawHoldings.length,
    });

    const fWeights = new Map();
    for (const h of rawHoldings) {
      const sym = canonicalizeSymbol(h.symbol);
      const normW = (Number(h.weight) / rawWeightSum) * 100;
      fWeights.set(sym, (fWeights.get(sym) || 0) + normW);

      const portfolioWeightPct = fundShare * normW;
      const dollarAmount = amount * (normW / 100);

      if (!stockMap.has(sym)) {
        stockMap.set(sym, {
          symbol: sym,
          name: h.name || sym,
          sector: h.sector || 'Other',
          combinedWeightPct: 0,
          dollarExposure: 0,
          contributionsByFund: new Map(),
        });
      }

      const entry = stockMap.get(sym);
      // Prefer more specific descriptive names (e.g. TMPV over older alias if present)
      if (h.symbol === sym && h.name) {
        entry.name = h.name;
      }
      entry.combinedWeightPct += portfolioWeightPct;
      entry.dollarExposure += dollarAmount;

      const prevContrib = entry.contributionsByFund.get(fund.id);
      if (prevContrib) {
        prevContrib.inFundWeightPct += normW;
        prevContrib.portfolioWeightPct += portfolioWeightPct;
        prevContrib.dollarAmount += dollarAmount;
      } else {
        entry.contributionsByFund.set(fund.id, {
          fundId: fund.id,
          ticker: fund.ticker,
          color: fund.color,
          inFundWeightPct: normW,
          portfolioWeightPct,
          dollarAmount,
        });
      }
    }

    weightsByFund.set(fund.id, fWeights);
  }

  // Finalize holdings list (sorted by combined weight descending) with cumulative running total
  let runningSum = 0;
  const holdings = Array.from(stockMap.values())
    .map((entry) => {
      const contributions = Array.from(entry.contributionsByFund.values()).sort(
        (a, b) => b.portfolioWeightPct - a.portfolioWeightPct
      );
      const fundCount = contributions.length;
      return {
        symbol: entry.symbol,
        name: entry.name,
        sector: entry.sector,
        combinedWeightPct: entry.combinedWeightPct,
        dollarExposure: entry.dollarExposure,
        fundCount,
        isOverlapping: fundCount >= 2,
        isResidualBucket: entry.symbol.startsWith('OTHER_'),
        contributions,
      };
    })
    .sort((a, b) => b.combinedWeightPct - a.combinedWeightPct || a.symbol.localeCompare(b.symbol))
    .map((entry) => {
      runningSum += entry.combinedWeightPct;
      return { ...entry, cumulativeWeightPct: runningSum };
    });

  // Aggregate combined sector exposure stacked by contributing ETF
  const sectorMap = new Map();
  for (const h of holdings) {
    if (!sectorMap.has(h.sector)) {
      sectorMap.set(h.sector, {
        sector: h.sector,
        weightPct: 0,
        dollarExposure: 0,
        contributionsByFund: new Map(),
      });
    }
    const sec = sectorMap.get(h.sector);
    sec.weightPct += h.combinedWeightPct;
    sec.dollarExposure += h.dollarExposure;
    for (const c of h.contributions) {
      const prev = sec.contributionsByFund.get(c.fundId);
      if (prev) {
        prev.portfolioWeightPct += c.portfolioWeightPct;
        prev.dollarAmount += c.dollarAmount;
      } else {
        sec.contributionsByFund.set(c.fundId, {
          fundId: c.fundId,
          ticker: c.ticker,
          color: c.color,
          portfolioWeightPct: c.portfolioWeightPct,
          dollarAmount: c.dollarAmount,
        });
      }
    }
  }

  const sectors = Array.from(sectorMap.values())
    .map((sec) => ({
      sector: sec.sector,
      weightPct: sec.weightPct,
      dollarExposure: sec.dollarExposure,
      contributions: activeFunds
        .map((f) => sec.contributionsByFund.get(f.id))
        .filter(Boolean),
    }))
    .sort((a, b) => b.weightPct - a.weightPct);

  // Pairwise ETF overlap % = sum(min(w_A, w_B)) across shared stocks
  const pairwiseOverlaps = [];
  for (let i = 0; i < activeFunds.length; i += 1) {
    for (let j = i + 1; j < activeFunds.length; j += 1) {
      const fa = activeFunds[i];
      const fb = activeFunds[j];
      const wa = weightsByFund.get(fa.id);
      const wb = weightsByFund.get(fb.id);
      if (!wa || !wb) continue;

      let overlapPct = 0;
      const shared = [];
      for (const [sym, aPct] of wa.entries()) {
        if (!wb.has(sym)) continue;
        const bPct = wb.get(sym);
        const minPct = Math.min(aPct, bPct);
        overlapPct += minPct;
        shared.push({ symbol: sym, minPct, aPct, bPct });
      }
      shared.sort((a, b) => b.minPct - a.minPct);

      pairwiseOverlaps.push({
        fundA: fa,
        fundB: fb,
        sharedCount: shared.length,
        overlapPct,
        topShared: shared.slice(0, 5),
      });
    }
  }

  const overlappingHoldings = holdings.filter((h) => h.isOverlapping);
  const tripleOverlapCount = holdings.filter((h) => h.fundCount >= 3).length;
  const overlapWeightPct = overlappingHoldings.reduce((s, h) => s + h.combinedWeightPct, 0);
  const top10WeightPct = holdings.slice(0, 10).reduce((s, h) => s + h.combinedWeightPct, 0);

  return {
    activeFunds,
    holdings,
    sectors,
    pairwiseOverlaps,
    summary: {
      totalAmount,
      activeFundCount: activeFunds.length,
      blendedMerPct,
      uniqueStockCount: holdings.length,
      overlapStockCount: overlappingHoldings.length,
      tripleOverlapCount,
      overlapWeightPct,
      topStock: holdings[0] || null,
      top10WeightPct,
    },
  };
}
