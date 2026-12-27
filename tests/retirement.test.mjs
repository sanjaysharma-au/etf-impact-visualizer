import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AUS_RETIREMENT_PRESETS,
  AUS_RULES,
  INDIA_RETIREMENT_PRESETS,
  calcAnnualMortgageStep,
  calcAusAgePension,
  calcRequiredAnnualPayment,
  calcTaperedReturnPct,
  formatAudCompact,
  formatInrCompact,
  getAusAgePensionBounds,
  simulateAustraliaRetirement,
  simulateIndiaRetirement,
} from '../src/engine/retirement.js';
import {
  buildAgePensionTooltipNote,
  buildDebt2BuybackTooltipNote,
} from '../src/charts/retirementCharts.js';

describe('Australia Age Pension Assets Test (FY 2026–27)', () => {
  it('pays full pension at or below the full threshold', () => {
    assert.equal(
      calcAusAgePension({ assessableAssets: 300000, isCouple: false, isHomeowner: true }),
      AUS_RULES.agePensionMaxAnnual.single
    );
    assert.equal(
      calcAusAgePension({ assessableAssets: 499000, isCouple: true, isHomeowner: true }),
      AUS_RULES.agePensionMaxAnnual.couple
    );
  });

  it('tapers at $78/yr per $1,000 excess and reaches $0 above cut-off', () => {
    const tapered = calcAusAgePension({
      assessableAssets: 433000, // 100k above 333k single homeowner threshold
      isCouple: false,
      isHomeowner: true,
    });
    assert.equal(tapered, AUS_RULES.agePensionMaxAnnual.single - 7800);

    const zeroSingle = calcAusAgePension({
      assessableAssets: 900000,
      isCouple: false,
      isHomeowner: true,
    });
    assert.equal(zeroSingle, 0);

    const nonHome = calcAusAgePension({
      assessableAssets: 600000,
      isCouple: false,
      isHomeowner: false,
    });
    assert.equal(nonHome, AUS_RULES.agePensionMaxAnnual.single);
  });

  it('computes exact Assets Test cut-off bounds for each household type', () => {
    const coupleHome = getAusAgePensionBounds({ isCouple: true, isHomeowner: true });
    assert.equal(coupleHome.fullThreshold, 499000);
    assert.equal(Math.round(coupleHome.cutoffThreshold), 1082333);

    const coupleNonHome = getAusAgePensionBounds({ isCouple: true, isHomeowner: false });
    assert.equal(coupleNonHome.fullThreshold, 766000);
    assert.equal(Math.round(coupleNonHome.cutoffThreshold), 1349333);

    const singleHome = getAusAgePensionBounds({ isCouple: false, isHomeowner: true });
    assert.equal(singleHome.fullThreshold, 333000);
    assert.equal(Math.round(singleHome.cutoffThreshold), 720179);

    const singleNonHome = getAusAgePensionBounds({ isCouple: false, isHomeowner: false });
    assert.equal(singleNonHome.fullThreshold, 600000);
    assert.equal(Math.round(singleNonHome.cutoffThreshold), 987179);
  });

  it('tracks Age Pension kick-in milestone and builds tooltip rule notes accurately', () => {
    const def = AUS_RETIREMENT_PRESETS[0].inputs;
    const sim = simulateAustraliaRetirement(def);
    assert.equal(sim.summary.agePensionStartAge, 71);
    const kickInRows = sim.years.filter((y) => y.agePensionKicksIn);
    assert.equal(kickInRows.length, 1);
    assert.equal(kickInRows[0].age, 71);
    assert.ok(kickInRows[0].assessableAssetsReal < sim.summary.agePensionBounds.cutoffThreshold);

    const info = {
      enabled: true,
      ...sim.summary.agePensionBounds,
      isCouple: def.isCouple,
      isHomeowner: def.isHomeowner,
      startAge: sim.summary.agePensionStartAge,
    };

    const note71 = buildAgePensionTooltipNote(kickInRows[0], {
      agePensionInfo: info,
      formatMoney: formatAudCompact,
    });
    assert.match(note71, /Age Pension kicks in \(Age 71\)/);
    assert.match(note71, /Age 67\+/);
    assert.match(note71, /cut-off/);
    assert.match(note71, /\$78\/yr/);
    assert.match(note71, /primary home exempt/);

    const row67 = sim.years.find((y) => y.age === 67);
    const note67 = buildAgePensionTooltipNote(row67, {
      agePensionInfo: info,
      formatMoney: formatAudCompact,
    });
    assert.match(note67, /Age 67 reached · \$0 Age Pension/);
    assert.match(note67, /Kicks in at Age 71\./);

    const fullRow = sim.years.find((y) => y.age === sim.summary.agePensionFullAge);
    assert.ok(fullRow);
    const noteFull = buildAgePensionTooltipNote(fullRow, {
      agePensionInfo: info,
      formatMoney: formatAudCompact,
    });
    assert.match(noteFull, /Full Age Pension reached/);

    const row69 = sim.years.find((y) => y.age === 69);
    assert.equal(
      buildAgePensionTooltipNote(row69, { agePensionInfo: info, formatMoney: formatAudCompact }),
      ''
    );
    assert.equal(
      buildAgePensionTooltipNote(kickInRows[0], {
        agePensionInfo: { ...info, enabled: false },
        formatMoney: formatAudCompact,
      }),
      ''
    );
  });
});

describe('Australia retirement simulation', () => {
  it('flags concessional cap overflow accurately at A$32,500', () => {
    const over = simulateAustraliaRetirement({
      salary: 200000, // 12% SG = 24,000
      sgRatePct: 12,
      salarySacrifice: 12000, // Total 36,000 > 32,500
    });
    assert.equal(over.summary.overConcessionalCap, true);
    assert.ok(Math.abs(over.summary.concessionalHeadroom - -3500) < 1e-6);

    const under = simulateAustraliaRetirement({
      salary: 145000, // 12% SG = 17,400
      sgRatePct: 12,
      salarySacrifice: 10000, // Total 27,400 < 32,500
    });
    assert.equal(under.summary.overConcessionalCap, false);
    assert.ok(Math.abs(under.summary.concessionalHeadroom - 5100) < 1e-6);
  });

  it('enforces Preservation Age 60 lock-in for early retirement', () => {
    const noBridge = simulateAustraliaRetirement({
      currentAge: 40,
      retireAge: 52,
      lifeExpectancy: 90,
      annualExpenseToday: 80000,
      superBalance: 1500000,
      outsideBalance: 0,
      outsideContrib: 0,
      includeAgePension: false,
    });
    assert.equal(noBridge.summary.needsBridge, true);
    assert.ok(noBridge.summary.bridgeShortfallBefore60 > 0);
    assert.equal(noBridge.summary.survivesToLifeExpectancy, false);

    const fundedBridge = simulateAustraliaRetirement({
      ...AUS_RETIREMENT_PRESETS[1].inputs,
      outsideBalance: 900000,
    });
    assert.equal(fundedBridge.summary.bridgeShortfallBefore60, 0);
  });

  it('activates Age Pension at age 67 only when enabled and eligible', () => {
    const base = {
      currentAge: 60,
      retireAge: 65,
      lifeExpectancy: 85,
      annualExpenseToday: 60000,
      superBalance: 250000,
      outsideBalance: 20000,
      salary: 0,
      salarySacrifice: 0,
      outsideContrib: 0,
    };
    const withPension = simulateAustraliaRetirement({ ...base, includeAgePension: true });
    const withoutPension = simulateAustraliaRetirement({ ...base, includeAgePension: false });
    assert.ok(withPension.summary.agePensionAt67Real > 0);
    assert.equal(withoutPension.summary.agePensionAt67Real, 0);
  });

  it('tapers Super and Outside-Super returns linearly from currentAge to lifeExpectancy', () => {
    assert.equal(
      calcTaperedReturnPct({ startRatePct: 8, endRatePct: 4, age: 40, startAge: 40, endAge: 80 }),
      8
    );
    assert.equal(
      calcTaperedReturnPct({ startRatePct: 8, endRatePct: 4, age: 60, startAge: 40, endAge: 80 }),
      6
    );
    assert.equal(
      calcTaperedReturnPct({ startRatePct: 8, endRatePct: 4, age: 80, startAge: 40, endAge: 80 }),
      4
    );
    assert.equal(
      calcTaperedReturnPct({ startRatePct: 8, endRatePct: 4, age: 30, startAge: 40, endAge: 80 }),
      8
    );
    assert.equal(
      calcTaperedReturnPct({ startRatePct: 8, endRatePct: 4, age: 95, startAge: 40, endAge: 80 }),
      4
    );

    const tapered = simulateAustraliaRetirement({
      currentAge: 40,
      retireAge: 60,
      lifeExpectancy: 80,
      salary: 0,
      salarySacrifice: 0,
      outsideContrib: 0,
      annualExpenseToday: 10000,
      superBalance: 100000,
      superReturnPct: 8,
      superEndReturnPct: 4,
      outsideBalance: 100000,
      outsideReturnPct: 7,
      outsideEndReturnPct: 3,
      includeAgePension: false,
    });
    assert.equal(tapered.years[0].superReturnPct, 8);
    assert.equal(tapered.years.find((y) => y.age === 60).superReturnPct, 6);
    assert.equal(tapered.years.at(-1).superReturnPct, 4);
    assert.equal(tapered.years[0].outsideReturnPct, 7);
    assert.equal(tapered.years.find((y) => y.age === 60).outsideReturnPct, 5);
    assert.equal(tapered.years.at(-1).outsideReturnPct, 3);
    for (let i = 1; i < tapered.years.length; i += 1) {
      assert.ok(tapered.years[i].superReturnPct < tapered.years[i - 1].superReturnPct);
      assert.ok(tapered.years[i].outsideReturnPct < tapered.years[i - 1].outsideReturnPct);
    }

    const flatHigh = simulateAustraliaRetirement({
      currentAge: 40,
      retireAge: 60,
      lifeExpectancy: 80,
      salary: 0,
      salarySacrifice: 0,
      outsideContrib: 0,
      annualExpenseToday: 10000,
      superBalance: 100000,
      superReturnPct: 8,
      superEndReturnPct: 8,
      outsideBalance: 100000,
      outsideReturnPct: 7,
      outsideEndReturnPct: 7,
      includeAgePension: false,
    });
    assert.ok(tapered.summary.corpusAtRetirementNominal < flatHigh.summary.corpusAtRetirementNominal);
  });
});

describe('India retirement simulation', () => {
  it('enforces NPS 60/40 rule at 60 and mandatory 80% annuity floor before 60', () => {
    const at60 = simulateIndiaRetirement({
      ...INDIA_RETIREMENT_PRESETS[0].inputs,
      retireAge: 60,
      npsAnnuityPct: 40,
    });
    assert.equal(at60.summary.effectiveNpsAnnuityPct, 40);
    assert.equal(at60.summary.annuityFloorApplied, false);

    const early50 = simulateIndiaRetirement({
      ...INDIA_RETIREMENT_PRESETS[0].inputs,
      retireAge: 50,
      npsAnnuityPct: 40,
    });
    assert.equal(early50.summary.effectiveNpsAnnuityPct, 80);
    assert.equal(early50.summary.annuityFloorApplied, true);
  });

  it('flags PPF annual contributions exceeding ₹1.5L and reconciles real vs nominal', () => {
    const sim = simulateIndiaRetirement({
      ...INDIA_RETIREMENT_PRESETS[0].inputs,
      ppfAnnual: 200000,
    });
    assert.equal(sim.summary.overPpfCap, true);

    const last = sim.years[sim.years.length - 1];
    assert.ok(Math.abs(last.totalReal * last.inflFactor - last.totalNominal) < 1e-4);
    assert.ok(sim.summary.corpusAtRetirementReal > 0);
  });
});

describe('Compact currency formatters', () => {
  it('formats INR (Cr/L) and AUD (M/k) cleanly', () => {
    assert.equal(formatInrCompact(142500000), '₹14.25 Cr');
    assert.equal(formatInrCompact(6840000), '₹68.4 L');
    assert.equal(formatAudCompact(1850000), 'A$1.85M');
    assert.equal(formatAudCompact(642000), 'A$642k');
  });
});

describe('Home equity, mortgage debt & updated Australia defaults', () => {
  it('sets Australia default preset to exact personal and dual-debt house defaults', () => {
    const def = AUS_RETIREMENT_PRESETS[0].inputs;
    assert.equal(def.isCouple, true);
    assert.equal(def.salary, 150000);
    assert.equal(def.salarySacrifice, 14000);
    assert.equal(def.superBalance, 140000);
    assert.equal(def.currentAge, 45);
    assert.equal(def.homeValue, 720000);
    assert.equal(def.mortgageYearsRemaining, 28);
    assert.equal(def.mortgageBalance, 425000);
    assert.equal(def.mortgageRatePct, 6.7);
    assert.equal(def.sharedEquityPct, 20);
    assert.equal(def.offsetBalance, 30000);

    const sim = simulateAustraliaRetirement(def);
    // 12% of $150k = $18k SG + $14k extra = $32k (just $500 under $32,500 cap!)
    assert.equal(sim.summary.concessionalTotal, 32000);
    assert.equal(sim.summary.concessionalHeadroom, 500);
    assert.equal(sim.summary.overConcessionalCap, false);
    assert.ok(sim.summary.totalOffsetInterestSaved > 0);
    assert.equal(sim.years[0].debt1Nominal, 425000);
    assert.equal(sim.years[0].debt2Nominal, 144000); // 20% of 720k
    assert.equal(sim.years[0].offsetNominal, 30000);
  });

  it('computes P&I payment from years remaining and applies offset account savings', () => {
    const ann = calcRequiredAnnualPayment({ principal: 425000, annualRatePct: 6.7, years: 28 });
    assert.ok(ann > 33000 && ann < 34500, `Unexpected P&I: ${ann}`);

    const withOffset = calcAnnualMortgageStep({
      balance: 425000,
      annualRatePct: 6.7,
      annualPayment: ann,
      offsetBalance: 30000,
    });
    assert.ok(Math.abs(withOffset.interestSaved - 2010) < 1e-6);

    const noOffsetSim = simulateAustraliaRetirement({
      ...AUS_RETIREMENT_PRESETS[0].inputs,
      offsetBalance: 0,
    });
    const withOffsetSim = simulateAustraliaRetirement(AUS_RETIREMENT_PRESETS[0].inputs);
    assert.ok(withOffsetSim.summary.debt1AtRetirementNominal < noOffsetSim.summary.debt1AtRetirementNominal);
  });

  it('tracks 0% shared equity debt as exact % of property price and clears on payoff', () => {
    const sim = simulateAustraliaRetirement(AUS_RETIREMENT_PRESETS[0].inputs);
    const r65 = sim.years.find((y) => y.age === 65);
    assert.ok(Math.abs(r65.debt2Nominal - r65.homeValueNominal * 0.2) < 1e-6);

    const paidOff = simulateAustraliaRetirement({
      ...AUS_RETIREMENT_PRESETS[0].inputs,
      payoffDebtAtRetirement: true,
    });
    assert.equal(paidOff.years.find((y) => y.age === 66).debt1Nominal, 0);
    assert.equal(paidOff.years.find((y) => y.age === 66).debt2Nominal, 0);
  });

  it('pays off Debt 2 in 5% property-value portions with schedule, cap, and partial support', () => {
    const base = AUS_RETIREMENT_PRESETS[0].inputs;
    const buybackSim = simulateAustraliaRetirement({
      ...base,
      payoffDebt2In5PctPortions: true,
      debt2PayoffStartAge: 50,
      debt2PayoffEveryYears: 3,
      debt2PayoffMaxPortions: 4,
    });
    assert.equal(buybackSim.summary.debt2PortionsPaid, 4);
    assert.deepEqual(
      buybackSim.summary.debt2PayoffEvents.map((e) => e.age),
      [50, 53, 56, 59]
    );
    assert.equal(buybackSim.summary.debt2FreeAge, 59);
    assert.equal(buybackSim.years.find((y) => y.age === 59).debt2Nominal, 0);
    assert.equal(buybackSim.summary.debt2AtRetirementNominal, 0);

    // Pre-retirement buybacks must match 5% of property value and never draw Super
    const noBuyback = simulateAustraliaRetirement(base);
    const ev50 = buybackSim.summary.debt2PayoffEvents[0];
    const row50 = buybackSim.years.find((y) => y.age === 50);
    assert.ok(Math.abs(ev50.costNominal - row50.homeValueNominal * 0.05) < 1e-6);
    assert.equal(row50.superNominal, noBuyback.years.find((y) => y.age === 50).superNominal);

    // Tooltip note appears on buyback year and is empty otherwise
    const note50 = buildDebt2BuybackTooltipNote(row50, {
      valueMode: 'real',
      formatMoney: formatAudCompact,
    });
    assert.match(note50, /Debt 2 Buyback \(−5% share\)/);
    assert.match(note50, /15% remaining/);
    const note59 = buildDebt2BuybackTooltipNote(buybackSim.years.find((y) => y.age === 59), {
      valueMode: 'real',
      formatMoney: formatAudCompact,
    });
    assert.match(note59, /Debt 2 cleared/);
    assert.equal(
      buildDebt2BuybackTooltipNote(buybackSim.years.find((y) => y.age === 51), {
        valueMode: 'real',
        formatMoney: formatAudCompact,
      }),
      ''
    );

    // Partial buyback (2 × 5%) leaves 10% remaining
    const partial = simulateAustraliaRetirement({
      ...base,
      payoffDebt2In5PctPortions: true,
      debt2PayoffStartAge: 50,
      debt2PayoffEveryYears: 3,
      debt2PayoffMaxPortions: 2,
    });
    assert.equal(partial.summary.debt2PortionsPaid, 2);
    const p65 = partial.years.find((y) => y.age === 65);
    assert.ok(Math.abs(p65.debt2Nominal - p65.homeValueNominal * 0.1) < 1e-6);

    // Non-multiple-of-5 shared equity buys back 5%, 5%, then final 2%
    const oddShare = simulateAustraliaRetirement({
      ...base,
      sharedEquityPct: 12,
      payoffDebt2In5PctPortions: true,
      debt2PayoffStartAge: 50,
      debt2PayoffEveryYears: 2,
      debt2PayoffMaxPortions: 3,
    });
    assert.deepEqual(
      oddShare.summary.debt2PayoffEvents.map((e) => Math.round(e.sharePct)),
      [5, 5, 2]
    );
    assert.equal(oddShare.summary.debt2FreeAge, 54);
  });

  it('funds Debt 2 5% portions from Super after 60 in retirement and retries when affordable', () => {
    const retireBuyback = simulateAustraliaRetirement({
      ...AUS_RETIREMENT_PRESETS[0].inputs,
      outsideBalance: 0,
      outsideContrib: 0,
      offsetBalance: 0,
      payoffDebt2In5PctPortions: true,
      debt2PayoffStartAge: 60, // Cannot afford pre-retirement with $0 outside & $0 offset
      debt2PayoffEveryYears: 2,
      debt2PayoffMaxPortions: 2,
    });
    // Retries at age 66 (first retired year >= 60 where Super is accessible), then age 68
    assert.deepEqual(
      retireBuyback.summary.debt2PayoffEvents.map((e) => e.age),
      [66, 68]
    );
    assert.equal(retireBuyback.summary.debt2PortionsPaid, 2);
    const r66 = retireBuyback.years.find((y) => y.age === 66);
    assert.ok(r66.superDrawNominal >= r66.debt2PortionPaidNominal);
  });

  it('amortizes mortgage debt accurately and clamps final payoff year', () => {
    const step1 = calcAnnualMortgageStep({ balance: 100000, annualRatePct: 6, annualPayment: 20000 });
    assert.equal(step1.interest, 6000);
    assert.equal(step1.payment, 20000);
    assert.equal(step1.endingBalance, 86000);

    const finalStep = calcAnnualMortgageStep({ balance: 10000, annualRatePct: 6, annualPayment: 20000 });
    assert.equal(finalStep.payment, 10600);
    assert.equal(finalStep.endingBalance, 0);
  });

  it('tracks pending debt into retirement and supports lump-sum payoff at retirement', () => {
    const ongoing = simulateAustraliaRetirement({
      currentAge: 55,
      retireAge: 62,
      lifeExpectancy: 85,
      annualExpenseToday: 70000,
      salary: 150000,
      salarySacrifice: 14000,
      superBalance: 600000,
      outsideBalance: 100000,
      homeValue: 1100000,
      mortgageBalance: 450000,
      mortgageRatePct: 6.0,
      mortgageAnnualPayment: 36000,
      payoffDebtAtRetirement: false,
      includeAgePension: false,
    });
    assert.equal(ongoing.summary.isDebtFreeByRetirement, false);
    assert.ok(ongoing.summary.debtAtRetirementNominal > 0);
    const retireRow = ongoing.years.find((y) => y.age === 63);
    assert.ok(retireRow.mortgagePaymentNominal > 0);
    assert.ok(Math.abs(retireRow.totalOutflowNominal - (retireRow.expenseNominal + retireRow.mortgagePaymentNominal)) < 1);

    const paidOff = simulateAustraliaRetirement({
      currentAge: 55,
      retireAge: 62,
      lifeExpectancy: 85,
      annualExpenseToday: 70000,
      salary: 150000,
      salarySacrifice: 14000,
      superBalance: 600000,
      outsideBalance: 100000,
      homeValue: 1100000,
      mortgageBalance: 450000,
      mortgageRatePct: 6.0,
      mortgageAnnualPayment: 36000,
      payoffDebtAtRetirement: true,
      includeAgePension: false,
    });
    assert.equal(paidOff.summary.debtFreeAge, 63);
    assert.equal(paidOff.years.find((y) => y.age === 63).debtNominal, 0);
  });

  it('accumulates through retireAge and matches retireAge row to KPI summary', () => {
    const aus = simulateAustraliaRetirement(AUS_RETIREMENT_PRESETS[0].inputs);
    assert.equal(aus.years[0].age, 45);
    assert.equal(aus.years[0].superNominal, 140000);
    assert.equal(aus.years[0].outsideNominal, 50000);
    const ausPrev = aus.years.find((y) => y.age === 64);
    const ausRetire = aus.years.find((y) => y.age === 65);
    const ausFirstDraw = aus.years.find((y) => y.age === 66);
    assert.equal(ausRetire.phase, 'Accumulate');
    assert.ok(ausRetire.totalNominal > ausPrev.totalNominal);
    assert.ok(Math.abs(ausRetire.totalReal - aus.summary.corpusAtRetirementReal) < 1e-6);
    assert.ok(Math.abs(ausRetire.debtReal - aus.summary.debtAtRetirementReal) < 1e-6);
    assert.equal(ausFirstDraw.phase, 'Retired');
    assert.ok(ausFirstDraw.expenseNominal > 0);

    const ind = simulateIndiaRetirement(INDIA_RETIREMENT_PRESETS[0].inputs);
    assert.equal(ind.years[0].age, 32);
    assert.equal(ind.years[0].epfNominal, INDIA_RETIREMENT_PRESETS[0].inputs.epfBalance);
    const indPrev = ind.years.find((y) => y.age === 59);
    const indRetire = ind.years.find((y) => y.age === 60);
    const indFirstDraw = ind.years.find((y) => y.age === 61);
    assert.equal(indRetire.phase, 'Accumulate');
    assert.ok(indRetire.totalNominal > indPrev.totalNominal);
    assert.ok(Math.abs(indRetire.totalReal - ind.summary.corpusAtRetirementReal) < 1e-6);
    assert.ok(Math.abs(indRetire.debtReal - ind.summary.debtAtRetirementReal) < 1e-6);
    assert.equal(indFirstDraw.phase, 'Retired');
    assert.ok(indFirstDraw.expenseNominal > 0);
  });

  it('keeps primary home equity exempt from Australian Age Pension assets test', () => {
    const smallHome = simulateAustraliaRetirement({
      currentAge: 65,
      retireAge: 66,
      lifeExpectancy: 75,
      annualExpenseToday: 55000,
      superBalance: 300000,
      outsideBalance: 50000,
      isCouple: true,
      isHomeowner: true,
      includeAgePension: true,
      homeValue: 800000,
      mortgageBalance: 0,
    });
    const bigHome = simulateAustraliaRetirement({
      currentAge: 65,
      retireAge: 66,
      lifeExpectancy: 75,
      annualExpenseToday: 55000,
      superBalance: 300000,
      outsideBalance: 50000,
      isCouple: true,
      isHomeowner: true,
      includeAgePension: true,
      homeValue: 3500000,
      mortgageBalance: 0,
    });
    assert.equal(smallHome.summary.agePensionAt67Real, bigHome.summary.agePensionAt67Real);
  });

  it('tracks India home equity and mortgage EMI debt into retirement', () => {
    const indSim = simulateIndiaRetirement({
      ...INDIA_RETIREMENT_PRESETS[0].inputs,
      currentAge: 45,
      retireAge: 55,
      homeValue: 15000000,
      mortgageBalance: 9000000,
      mortgageRatePct: 8.75,
      mortgageMonthlyEmi: 80000,
      payoffDebtAtRetirement: false,
    });
    assert.equal(indSim.summary.isDebtFreeByRetirement, false);
    assert.ok(indSim.summary.debtAtRetirementNominal > 0);
    assert.ok(indSim.summary.homeEquityAtRetirementNominal > 0);
  });
});
