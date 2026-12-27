/**
 * Pure Retirement Projection Engine for India (EPF, PPF, NPS Tier 1, Equity MF)
 * and Australia (Superannuation 12% SG, Concessional Cap, Preservation Age 60, Age Pension).
 *
 * Statutory parameters reflect FY 2026-27 rules.
 */

export const AUS_RULES = {
  fyLabel: 'FY 2026–27',
  sgRatePct: 12.0,
  concessionalCap: 32500,
  contributionsTaxRate: 0.15,
  preservationAge: 60,
  agePensionAge: 67,
  maxSuperBase: 270830,
  agePensionMaxAnnual: {
    single: 30200,
    couple: 45500,
  },
  agePensionAssetThresholds: {
    single: { homeowner: 333000, nonHomeowner: 600000 },
    couple: { homeowner: 499000, nonHomeowner: 766000 },
  },
  taperPer1000Annual: 78, // $3.00 per fortnight × 26 fortnights
};

export const INDIA_RULES = {
  fyLabel: 'FY 2026–27',
  epfRatePct: 8.25,
  ppfRatePct: 7.1,
  ppfAnnualCap: 150000,
  npsNormalExitAge: 60,
  npsMinAnnuityPctAt60: 40,
  npsMinAnnuityPctEarly: 80,
  npsExtra80ccd1bCap: 50000,
};

export const INDIA_RETIREMENT_PRESETS = [
  {
    id: 'india-standard',
    label: 'Metro Salaried (Retire 60)',
    inputs: {
      currentAge: 32,
      retireAge: 60,
      lifeExpectancy: 88,
      monthlyExpenseToday: 125000,
      inflationPct: 6.0,
      stepUpPct: 8.0,
      epfBalance: 1400000,
      epfMonthly: 24000,
      epfRatePct: 8.25,
      ppfBalance: 650000,
      ppfAnnual: 150000,
      ppfRatePct: 7.1,
      npsBalance: 500000,
      npsMonthly: 10000,
      npsReturnPct: 10.0,
      npsAnnuityPct: 40,
      npsAnnuityYieldPct: 6.5,
      mfBalance: 2200000,
      mfMonthly: 45000,
      mfReturnPct: 11.5,
      postRetireReturnPct: 8.0,
      homeValue: 12000000,
      mortgageBalance: 6500000,
      mortgageRatePct: 8.75,
      mortgageMonthlyEmi: 64000,
      homeGrowthPct: 6.0,
      payoffDebtAtRetirement: false,
    },
  },
  {
    id: 'india-fire',
    label: 'Early FIRE (Retire 48)',
    inputs: {
      currentAge: 30,
      retireAge: 48,
      lifeExpectancy: 90,
      monthlyExpenseToday: 150000,
      inflationPct: 6.0,
      stepUpPct: 10.0,
      epfBalance: 1800000,
      epfMonthly: 35000,
      epfRatePct: 8.25,
      ppfBalance: 800000,
      ppfAnnual: 150000,
      ppfRatePct: 7.1,
      npsBalance: 400000,
      npsMonthly: 8000,
      npsReturnPct: 10.5,
      npsAnnuityPct: 80,
      npsAnnuityYieldPct: 6.5,
      mfBalance: 5500000,
      mfMonthly: 120000,
      mfReturnPct: 12.0,
      postRetireReturnPct: 8.5,
      homeValue: 16000000,
      mortgageBalance: 9000000,
      mortgageRatePct: 8.75,
      mortgageMonthlyEmi: 85000,
      homeGrowthPct: 6.5,
      payoffDebtAtRetirement: false,
    },
  },
  {
    id: 'india-conservative',
    label: 'Conservative (PPF + EPF Heavy)',
    inputs: {
      currentAge: 38,
      retireAge: 60,
      lifeExpectancy: 85,
      monthlyExpenseToday: 95000,
      inflationPct: 5.5,
      stepUpPct: 6.0,
      epfBalance: 2800000,
      epfMonthly: 28000,
      epfRatePct: 8.25,
      ppfBalance: 1400000,
      ppfAnnual: 150000,
      ppfRatePct: 7.1,
      npsBalance: 600000,
      npsMonthly: 8000,
      npsReturnPct: 9.0,
      npsAnnuityPct: 40,
      npsAnnuityYieldPct: 6.2,
      mfBalance: 1200000,
      mfMonthly: 20000,
      mfReturnPct: 10.0,
      postRetireReturnPct: 7.2,
      homeValue: 9500000,
      mortgageBalance: 3500000,
      mortgageRatePct: 8.5,
      mortgageMonthlyEmi: 42000,
      homeGrowthPct: 5.5,
      payoffDebtAtRetirement: false,
    },
  },
];

export const AUS_RETIREMENT_PRESETS = [
  {
    id: 'aus-standard',
    label: 'Couple · $150k (Age 45 → 65)',
    inputs: {
      currentAge: 45,
      retireAge: 65,
      lifeExpectancy: 90,
      annualExpenseToday: 85000,
      inflationPct: 2.8,
      salary: 150000,
      salaryGrowthPct: 3.5,
      sgRatePct: 12.0,
      salarySacrifice: 14000,
      afterTaxSuper: 0,
      superBalance: 140000,
      superReturnPct: 7.5,
      superEndReturnPct: 5.5,
      outsideBalance: 50000,
      outsideContrib: 6000,
      outsideReturnPct: 7.0,
      outsideEndReturnPct: 5.0,
      includeAgePension: true,
      isCouple: true,
      isHomeowner: true,
      homeValue: 720000,
      mortgageBalance: 425000,
      mortgageRatePct: 6.7,
      mortgageYearsRemaining: 28,
      sharedEquityPct: 20,
      offsetBalance: 30000,
      homeGrowthPct: 4.0,
      payoffDebt2In5PctPortions: false,
      debt2PayoffStartAge: 50,
      debt2PayoffEveryYears: 3,
      debt2PayoffMaxPortions: 4,
      payoffDebtAtRetirement: false,
    },
  },
  {
    id: 'aus-fire',
    label: 'Early FIRE (Retire 54 · Bridge)',
    inputs: {
      currentAge: 32,
      retireAge: 54,
      lifeExpectancy: 92,
      annualExpenseToday: 85000,
      inflationPct: 2.8,
      salary: 190000,
      salaryGrowthPct: 3.5,
      sgRatePct: 12.0,
      salarySacrifice: 9700,
      afterTaxSuper: 5000,
      superBalance: 240000,
      superReturnPct: 8.0,
      superEndReturnPct: 5.8,
      outsideBalance: 220000,
      outsideContrib: 40000,
      outsideReturnPct: 7.5,
      outsideEndReturnPct: 5.5,
      includeAgePension: true,
      isCouple: false,
      isHomeowner: true,
      homeValue: 950000,
      mortgageBalance: 520000,
      mortgageRatePct: 6.2,
      mortgageYearsRemaining: 25,
      sharedEquityPct: 0,
      offsetBalance: 40000,
      homeGrowthPct: 4.2,
      payoffDebt2In5PctPortions: false,
      debt2PayoffStartAge: 40,
      debt2PayoffEveryYears: 3,
      debt2PayoffMaxPortions: 4,
      payoffDebtAtRetirement: false,
    },
  },
  {
    id: 'aus-couple',
    label: 'Couple Homeowners (Retire 60)',
    inputs: {
      currentAge: 42,
      retireAge: 60,
      lifeExpectancy: 90,
      annualExpenseToday: 105000,
      inflationPct: 2.8,
      salary: 220000,
      salaryGrowthPct: 3.0,
      sgRatePct: 12.0,
      salarySacrifice: 6000,
      afterTaxSuper: 0,
      superBalance: 520000,
      superReturnPct: 7.5,
      superEndReturnPct: 5.5,
      outsideBalance: 140000,
      outsideContrib: 18000,
      outsideReturnPct: 6.8,
      outsideEndReturnPct: 5.0,
      includeAgePension: true,
      isCouple: true,
      isHomeowner: true,
      homeValue: 1350000,
      mortgageBalance: 480000,
      mortgageRatePct: 6.1,
      mortgageYearsRemaining: 20,
      sharedEquityPct: 0,
      offsetBalance: 60000,
      homeGrowthPct: 4.0,
      payoffDebt2In5PctPortions: false,
      debt2PayoffStartAge: 50,
      debt2PayoffEveryYears: 3,
      debt2PayoffMaxPortions: 4,
      payoffDebtAtRetirement: false,
    },
  },
];

function clampNum(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/**
 * Linearly tapers annual expected return (%) from `startRatePct` at `startAge`
 * to `endRatePct` at `endAge`, clamped outside [startAge, endAge].
 */
export function calcTaperedReturnPct({ startRatePct, endRatePct, age, startAge, endAge }) {
  const start = Number(startRatePct) || 0;
  const end = Number(endRatePct) || 0;
  if (endAge <= startAge || age <= startAge) return start;
  if (age >= endAge) return end;
  const frac = (age - startAge) / (endAge - startAge);
  return start + (end - start) * frac;
}

/**
 * Computes the standard annualized P&I repayment (12 × monthly payment) for a loan.
 */
export function calcRequiredAnnualPayment({ principal, annualRatePct, years }) {
  const p = Math.max(0, Number(principal) || 0);
  const y = Math.max(0, Number(years) || 0);
  if (p <= 0 || y <= 0) return 0;
  const rMonth = Math.max(0, Number(annualRatePct) || 0) / 100 / 12;
  const nMonths = y * 12;
  if (rMonth === 0) return p / y;
  const monthly = (p * rMonth) / (1 - Math.pow(1 + rMonth, -nMonths));
  return monthly * 12;
}

/**
 * Computes one year of mortgage amortization with optional Offset Account balance.
 * Clamps final payment to remaining principal + interest so balance never goes negative.
 */
export function calcAnnualMortgageStep({
  balance,
  annualRatePct,
  annualPayment,
  offsetBalance = 0,
}) {
  const bal = Math.max(0, Number(balance) || 0);
  if (bal <= 0.01) {
    return { interest: 0, payment: 0, principalPaid: 0, endingBalance: 0, interestSaved: 0 };
  }
  const rate = Math.max(0, Number(annualRatePct) || 0) / 100;
  const effectiveOffset = Math.min(bal, Math.max(0, Number(offsetBalance) || 0));
  const interestWithoutOffset = bal * rate;
  const interest = Math.max(0, bal - effectiveOffset) * rate;
  const interestSaved = Math.max(0, interestWithoutOffset - interest);
  const payment = Math.min(bal + interest, Math.max(0, Number(annualPayment) || 0));
  const endingBalance = Math.max(0, bal + interest - payment);
  const principalPaid = bal - endingBalance;
  return { interest, payment, principalPaid, endingBalance, interestSaved };
}

/**
 * Returns the FY 2026-27 Australian Age Pension Assets Test bounds for a given household.
 */
export function getAusAgePensionBounds({ isCouple = false, isHomeowner = true } = {}) {
  const group = isCouple ? 'couple' : 'single';
  const maxAnnual = AUS_RULES.agePensionMaxAnnual[group];
  const fullThreshold =
    AUS_RULES.agePensionAssetThresholds[group][isHomeowner ? 'homeowner' : 'nonHomeowner'];
  const cutoffThreshold = fullThreshold + (maxAnnual / AUS_RULES.taperPer1000Annual) * 1000;
  return {
    minAge: AUS_RULES.agePensionAge,
    maxAnnual,
    fullThreshold,
    cutoffThreshold,
    taperPer1000Annual: AUS_RULES.taperPer1000Annual,
  };
}

/**
 * Calculates annual Australian Age Pension entitlement (today's dollars)
 * using the FY 2026-27 Assets Test thresholds and taper rate.
 */
export function calcAusAgePension({ assessableAssets, isCouple = false, isHomeowner = true }) {
  const assets = Math.max(0, Number(assessableAssets) || 0);
  const { maxAnnual, fullThreshold, taperPer1000Annual } = getAusAgePensionBounds({
    isCouple,
    isHomeowner,
  });

  if (assets <= fullThreshold) {
    return maxAnnual;
  }
  const excessThousands = (assets - fullThreshold) / 1000;
  const reduction = excessThousands * taperPer1000Annual;
  return Math.max(0, maxAnnual - reduction);
}

/**
 * Simulates Australian retirement accumulation & drawdown year-by-year,
 * modeling 12% SG, $32,500 concessional cap, 15% contributions tax,
 * Preservation Age 60 lock-in (requiring outside-super bridge if retiring < 60),
 * and Age Pension assets test from age 67.
 */
export function simulateAustraliaRetirement(raw = {}) {
  const currentAge = Math.round(clampNum(raw.currentAge, 18, 80, 34));
  const retireAge = Math.round(clampNum(raw.retireAge, currentAge + 1, 85, Math.max(currentAge + 1, 65)));
  const lifeExpectancy = Math.round(
    clampNum(raw.lifeExpectancy, retireAge + 1, 105, Math.max(retireAge + 1, 90))
  );

  const inputs = {
    currentAge,
    retireAge,
    lifeExpectancy,
    annualExpenseToday: clampNum(raw.annualExpenseToday, 10000, 1000000, 85000),
    inflationPct: clampNum(raw.inflationPct, 0, 12, 2.8),
    salary: clampNum(raw.salary, 0, 2000000, 150000),
    salaryGrowthPct: clampNum(raw.salaryGrowthPct, 0, 15, 3.5),
    sgRatePct: clampNum(raw.sgRatePct, 0, 25, AUS_RULES.sgRatePct),
    salarySacrifice: clampNum(raw.salarySacrifice, 0, 150000, 14000),
    afterTaxSuper: clampNum(raw.afterTaxSuper, 0, 300000, 0),
    superBalance: clampNum(raw.superBalance, 0, 20000000, 140000),
    superReturnPct: clampNum(raw.superReturnPct, 0, 18, 7.5),
    superEndReturnPct: clampNum(
      raw.superEndReturnPct ?? raw.postRetireReturnPct,
      0,
      18,
      5.5
    ),
    outsideBalance: clampNum(raw.outsideBalance, 0, 20000000, 50000),
    outsideContrib: clampNum(raw.outsideContrib, 0, 500000, 6000),
    outsideReturnPct: clampNum(raw.outsideReturnPct, 0, 18, 7.0),
    outsideEndReturnPct: clampNum(
      raw.outsideEndReturnPct ?? raw.postRetireReturnPct,
      0,
      18,
      5.0
    ),
    includeAgePension: raw.includeAgePension !== undefined ? Boolean(raw.includeAgePension) : true,
    isCouple: raw.isCouple !== undefined ? Boolean(raw.isCouple) : true,
    isHomeowner: raw.isHomeowner !== undefined ? Boolean(raw.isHomeowner) : true,
    homeValue: clampNum(raw.homeValue, 0, 50000000, 0),
    mortgageBalance: clampNum(raw.mortgageBalance, 0, 30000000, 0),
    mortgageRatePct: clampNum(raw.mortgageRatePct, 0, 18, 6.7),
    mortgageYearsRemaining: clampNum(raw.mortgageYearsRemaining, 0, 40, 28),
    mortgageAnnualPayment:
      raw.mortgageAnnualPayment !== undefined ? clampNum(raw.mortgageAnnualPayment, 0, 2000000, 0) : undefined,
    sharedEquityPct: clampNum(raw.sharedEquityPct, 0, 50, 0),
    offsetBalance: clampNum(raw.offsetBalance, 0, 20000000, 0),
    homeGrowthPct: clampNum(raw.homeGrowthPct, -5, 15, 4.0),
    payoffDebt2In5PctPortions: Boolean(raw.payoffDebt2In5PctPortions),
    debt2PayoffStartAge: Math.round(
      clampNum(
        raw.debt2PayoffStartAge,
        currentAge + 1,
        lifeExpectancy,
        Math.min(lifeExpectancy, currentAge + 5)
      )
    ),
    debt2PayoffEveryYears: Math.round(clampNum(raw.debt2PayoffEveryYears, 1, 20, 3)),
    debt2PayoffMaxPortions: Math.round(
      clampNum(
        raw.debt2PayoffMaxPortions,
        1,
        10,
        Math.max(1, Math.ceil(clampNum(raw.sharedEquityPct, 0, 50, 0) / 5))
      )
    ),
    payoffDebtAtRetirement: Boolean(raw.payoffDebtAtRetirement),
  };

  const useExplicitAnnualPayment =
    raw.mortgageAnnualPayment !== undefined && raw.mortgageYearsRemaining === undefined;
  const scheduledAnnualPayment = useExplicitAnnualPayment
    ? inputs.mortgageAnnualPayment
    : calcRequiredAnnualPayment({
        principal: inputs.mortgageBalance,
        annualRatePct: inputs.mortgageRatePct,
        years: inputs.mortgageYearsRemaining,
      });

  const inflRate = inputs.inflationPct / 100;
  const salGrowth = inputs.salaryGrowthPct / 100;
  const homeGrowthRate = inputs.homeGrowthPct / 100;

  // Current-year concessional cap check
  const currentSg = Math.min(inputs.salary, AUS_RULES.maxSuperBase) * (inputs.sgRatePct / 100);
  const concessionalTotal = currentSg + inputs.salarySacrifice;
  const concessionalHeadroom = AUS_RULES.concessionalCap - concessionalTotal;
  const overConcessionalCap = concessionalTotal > AUS_RULES.concessionalCap + 0.01;

  let superBal = inputs.superBalance;
  let outsideBal = inputs.outsideBalance;
  let offsetBal = inputs.offsetBalance;
  let homeVal = inputs.homeValue;
  let debt1Bal = inputs.mortgageBalance; // Amortizing bank loan
  let sharedEquityShare = inputs.sharedEquityPct / 100; // 0% shared equity loan (% of property price)
  let salary = inputs.salary;
  let outsideContrib = inputs.outsideContrib;

  const years = [];
  let corpusAtRetirementNominal = 0;
  let corpusAtRetirementReal = 0;
  let superAtRetirementReal = 0;
  let outsideAtRetirementReal = 0;
  let offsetAtRetirementReal = 0;
  let debt1AtRetirementNominal = 0;
  let debt1AtRetirementReal = 0;
  let debt2AtRetirementNominal = 0;
  let debt2AtRetirementReal = 0;
  let debtAtRetirementNominal = 0;
  let debtAtRetirementReal = 0;
  let homeEquityAtRetirementNominal = 0;
  let homeEquityAtRetirementReal = 0;
  let netWorthAtRetirementNominal = 0;
  let netWorthAtRetirementReal = 0;
  let firstYearExpenseNominal = 0;
  let depletionAge = null;
  let bridgeShortfallBefore60 = 0;
  const agePensionBounds = getAusAgePensionBounds({
    isCouple: inputs.isCouple,
    isHomeowner: inputs.isHomeowner,
  });

  let agePensionAt67Real = 0;
  let peakAgePensionReal = 0;
  let agePensionStartAge = null;
  let agePensionStartAmountReal = 0;
  let agePensionFullAge = null;
  let totalOffsetInterestSaved = 0;
  let debt2PortionsPaid = 0;
  let lastDebt2PortionAge = null;
  let debt2TotalBuybackNominal = 0;
  let debt2TotalBuybackReal = 0;
  const debt2PayoffEvents = [];
  let debt1FreeAge = debt1Bal <= 1 ? currentAge : null;
  let debt2FreeAge = sharedEquityShare <= 1e-6 ? currentAge : null;
  let debtFreeAge = debt1Bal + homeVal * sharedEquityShare <= 1 ? currentAge : null;
  let retirementStartCaptured = false;

  const tryPayDebt2Portion = (age, inflFactor, { allowSuper }) => {
    if (!inputs.payoffDebt2In5PctPortions) {
      return { paidNominal: 0, paidSharePct: 0, fromOutside: 0, fromSuper: 0 };
    }
    if (!(sharedEquityShare > 1e-6 && homeVal > 0)) {
      return { paidNominal: 0, paidSharePct: 0, fromOutside: 0, fromSuper: 0 };
    }
    if (debt2PortionsPaid >= inputs.debt2PayoffMaxPortions) {
      return { paidNominal: 0, paidSharePct: 0, fromOutside: 0, fromSuper: 0 };
    }
    const due =
      lastDebt2PortionAge === null
        ? age >= inputs.debt2PayoffStartAge
        : age - lastDebt2PortionAge >= inputs.debt2PayoffEveryYears;
    if (!due) {
      return { paidNominal: 0, paidSharePct: 0, fromOutside: 0, fromSuper: 0 };
    }

    const chunkShare = Math.min(0.05, sharedEquityShare);
    const chunkCost = homeVal * chunkShare;
    const availableFunds = outsideBal + offsetBal + (allowSuper ? superBal : 0);
    if (availableFunds + 0.01 < chunkCost) {
      return { paidNominal: 0, paidSharePct: 0, fromOutside: 0, fromSuper: 0 };
    }

    // Funding priority: Outside Super -> Super (60+ only) -> Offset (preserves 6.7% interest savings longest)
    let remaining = chunkCost;
    const fromOutside = Math.min(outsideBal, remaining);
    outsideBal -= fromOutside;
    remaining -= fromOutside;

    let fromSuper = 0;
    if (allowSuper && remaining > 0) {
      fromSuper = Math.min(superBal, remaining);
      superBal -= fromSuper;
      remaining -= fromSuper;
    }

    const fromOffset = Math.min(offsetBal, remaining);
    offsetBal -= fromOffset;
    remaining -= fromOffset;

    sharedEquityShare = Math.max(0, sharedEquityShare - chunkShare);
    if (sharedEquityShare <= 1e-6) sharedEquityShare = 0;
    debt2PortionsPaid += 1;
    lastDebt2PortionAge = age;
    debt2TotalBuybackNominal += chunkCost;
    debt2TotalBuybackReal += chunkCost / inflFactor;
    const paidSharePct = chunkShare * 100;
    debt2PayoffEvents.push({
      age,
      sharePct: paidSharePct,
      costNominal: chunkCost,
      costReal: chunkCost / inflFactor,
      remainingSharePct: sharedEquityShare * 100,
    });
    if (debt2FreeAge === null && sharedEquityShare <= 1e-6) debt2FreeAge = age;
    return {
      paidNominal: chunkCost,
      paidSharePct,
      fromOutside: fromOutside + fromOffset,
      fromSuper,
    };
  };

  for (let age = currentAge; age <= lifeExpectancy; age += 1) {
    const t = age - currentAge;
    const inflFactor = Math.pow(1 + inflRate, t);
    const isStart = t === 0;
    const isAccumulating = age > currentAge && age <= retireAge;
    const isRetired = age > retireAge;
    const superRatePct = calcTaperedReturnPct({
      startRatePct: inputs.superReturnPct,
      endRatePct: inputs.superEndReturnPct,
      age,
      startAge: currentAge,
      endAge: lifeExpectancy,
    });
    const outsideRatePct = calcTaperedReturnPct({
      startRatePct: inputs.outsideReturnPct,
      endRatePct: inputs.outsideEndReturnPct,
      age,
      startAge: currentAge,
      endAge: lifeExpectancy,
    });
    const superRate = superRatePct / 100;
    const outsideRate = outsideRatePct / 100;

    let expenseNominal = 0;
    let mortgagePaymentNominal = 0;
    let debt2PortionPaidNominal = 0;
    let debt2PortionSharePct = 0;
    let agePensionNominal = 0;
    let assessableAssetsNominal = 0;
    let assessableAssetsReal = 0;
    let agePensionKicksIn = false;
    let agePensionFullStarts = false;
    let superDraw = 0;
    let outsideDraw = 0;
    let shortfall = 0;

    if (isStart) {
      // Starting snapshot at currentAge (before any year's growth or contributions)
    } else if (isAccumulating) {
      // Accumulation year (runs through age === retireAge inclusive)
      const sgAnnual = Math.min(salary, AUS_RULES.maxSuperBase) * (inputs.sgRatePct / 100);
      const concessional = sgAnnual + inputs.salarySacrifice;
      const netConcessional = concessional * (1 - AUS_RULES.contributionsTaxRate);
      superBal = superBal * (1 + superRate) + netConcessional + inputs.afterTaxSuper;
      outsideBal = outsideBal * (1 + outsideRate) + outsideContrib;

      homeVal *= 1 + homeGrowthRate;
      const mortStep = calcAnnualMortgageStep({
        balance: debt1Bal,
        annualRatePct: inputs.mortgageRatePct,
        annualPayment: scheduledAnnualPayment,
        offsetBalance: offsetBal,
      });
      debt1Bal = mortStep.endingBalance;
      totalOffsetInterestSaved += mortStep.interestSaved;
      mortgagePaymentNominal = mortStep.payment;
      if (debt1FreeAge === null && debt1Bal <= 1) debt1FreeAge = age;
      const d2Buy = tryPayDebt2Portion(age, inflFactor, { allowSuper: false });
      mortgagePaymentNominal += d2Buy.paidNominal;
      debt2PortionPaidNominal = d2Buy.paidNominal;
      debt2PortionSharePct = d2Buy.paidSharePct;
      const currentDebt2 = homeVal * sharedEquityShare;
      if (debtFreeAge === null && debt1Bal + currentDebt2 <= 1) debtFreeAge = age;

      salary *= 1 + salGrowth;
      outsideContrib *= 1 + inflRate;

      if (age === retireAge && !retirementStartCaptured) {
        retirementStartCaptured = true;
        const d2Nom = homeVal * sharedEquityShare;
        const dTotNom = debt1Bal + d2Nom;
        // Capture pre-payoff snapshot at end of final accumulation year so KPIs match retireAge row 1-to-1
        corpusAtRetirementNominal = superBal + outsideBal + offsetBal;
        corpusAtRetirementReal = corpusAtRetirementNominal / inflFactor;
        superAtRetirementReal = superBal / inflFactor;
        outsideAtRetirementReal = outsideBal / inflFactor;
        offsetAtRetirementReal = offsetBal / inflFactor;
        debt1AtRetirementNominal = debt1Bal;
        debt1AtRetirementReal = debt1Bal / inflFactor;
        debt2AtRetirementNominal = d2Nom;
        debt2AtRetirementReal = d2Nom / inflFactor;
        debtAtRetirementNominal = dTotNom;
        debtAtRetirementReal = dTotNom / inflFactor;
        homeEquityAtRetirementNominal = homeVal - dTotNom;
        homeEquityAtRetirementReal = homeEquityAtRetirementNominal / inflFactor;
        netWorthAtRetirementNominal = corpusAtRetirementNominal + homeEquityAtRetirementNominal;
        netWorthAtRetirementReal = netWorthAtRetirementNominal / inflFactor;
        firstYearExpenseNominal = inputs.annualExpenseToday * inflFactor;
      }
    } else {
      // Drawdown year (retireAge + 1 .. lifeExpectancy)
      // Super in retirement phase (age >= 60) is tax-free; offset earns outsideRate once Debt 1 is cleared
      superBal *= 1 + superRate;
      outsideBal *= 1 + outsideRate;
      if (debt1Bal <= 1) {
        offsetBal *= 1 + outsideRate;
      }
      homeVal *= 1 + homeGrowthRate;

      // Optional lump-sum payoff at retirement: clear Debt 1 (offset -> super 60+ -> outside), then Debt 2 (shared equity)
      let payoffUsed = 0;
      if (inputs.payoffDebtAtRetirement && debt1Bal > 1) {
        if (offsetBal > 0) {
          const fromOffset = Math.min(offsetBal, debt1Bal);
          offsetBal -= fromOffset;
          debt1Bal -= fromOffset;
          outsideDraw += fromOffset;
          payoffUsed += fromOffset;
        }
        if (debt1Bal > 1 && age >= AUS_RULES.preservationAge) {
          const fromSuper = Math.min(superBal, debt1Bal);
          superBal -= fromSuper;
          debt1Bal -= fromSuper;
          superDraw += fromSuper;
          payoffUsed += fromSuper;
        }
        if (debt1Bal > 1) {
          const fromOutside = Math.min(outsideBal, debt1Bal);
          outsideBal -= fromOutside;
          debt1Bal -= fromOutside;
          outsideDraw += fromOutside;
          payoffUsed += fromOutside;
        }
        if (debt1FreeAge === null && debt1Bal <= 1) debt1FreeAge = age;
      }

      if (inputs.payoffDebtAtRetirement && sharedEquityShare > 1e-6 && homeVal > 0) {
        let debt2Now = homeVal * sharedEquityShare;
        const payFromBucket = (avail) => {
          const amt = Math.min(avail, debt2Now);
          debt2Now -= amt;
          payoffUsed += amt;
          return amt;
        };
        if (debt2Now > 1 && age >= AUS_RULES.preservationAge) {
          const fromSuper = payFromBucket(superBal);
          superBal -= fromSuper;
          superDraw += fromSuper;
        }
        if (debt2Now > 1) {
          const fromOutside = payFromBucket(outsideBal);
          outsideBal -= fromOutside;
          outsideDraw += fromOutside;
        }
        if (debt2Now > 1) {
          const fromOffset = payFromBucket(offsetBal);
          offsetBal -= fromOffset;
          outsideDraw += fromOffset;
        }
        sharedEquityShare = debt2Now <= 1 ? 0 : debt2Now / homeVal;
        if (debt2FreeAge === null && sharedEquityShare <= 1e-6) debt2FreeAge = age;
      }

      const d2Buy = tryPayDebt2Portion(age, inflFactor, {
        allowSuper: age >= AUS_RULES.preservationAge,
      });
      payoffUsed += d2Buy.paidNominal;
      outsideDraw += d2Buy.fromOutside;
      superDraw += d2Buy.fromSuper;
      debt2PortionPaidNominal = d2Buy.paidNominal;
      debt2PortionSharePct = d2Buy.paidSharePct;

      const mortStep = calcAnnualMortgageStep({
        balance: debt1Bal,
        annualRatePct: inputs.mortgageRatePct,
        annualPayment: scheduledAnnualPayment,
        offsetBalance: offsetBal,
      });
      debt1Bal = mortStep.endingBalance;
      totalOffsetInterestSaved += mortStep.interestSaved;
      mortgagePaymentNominal = mortStep.payment + payoffUsed;
      if (debt1FreeAge === null && debt1Bal <= 1) debt1FreeAge = age;
      const currentDebt2 = homeVal * sharedEquityShare;
      if (debtFreeAge === null && debt1Bal + currentDebt2 <= 1) debtFreeAge = age;

      expenseNominal = inputs.annualExpenseToday * inflFactor;
      const totalOutflowNeeded = expenseNominal + mortStep.payment;

      assessableAssetsNominal = superBal + outsideBal + offsetBal;
      assessableAssetsReal = assessableAssetsNominal / inflFactor;

      if (inputs.includeAgePension && age >= AUS_RULES.agePensionAge) {
        // Primary home is exempt from Age Pension assets test when homeowner; offset cash is assessable
        const realPension = calcAusAgePension({
          assessableAssets: assessableAssetsReal,
          isCouple: inputs.isCouple,
          isHomeowner: inputs.isHomeowner,
        });
        agePensionNominal = realPension * inflFactor;
        if (age === AUS_RULES.agePensionAge) agePensionAt67Real = realPension;
        if (realPension > peakAgePensionReal) peakAgePensionReal = realPension;
        if (realPension > 0 && agePensionStartAge === null) {
          agePensionStartAge = age;
          agePensionStartAmountReal = realPension;
          agePensionKicksIn = true;
        }
        if (realPension >= agePensionBounds.maxAnnual - 0.01 && agePensionFullAge === null) {
          agePensionFullAge = age;
          agePensionFullStarts = true;
        }
      }

      let remainingNeed = Math.max(0, totalOutflowNeeded - agePensionNominal);

      if (age < AUS_RULES.preservationAge) {
        // Preservation Age 60 lock-in: Super cannot be accessed!
        const oDraw = Math.min(outsideBal, remainingNeed);
        outsideBal -= oDraw;
        outsideDraw += oDraw;
        remainingNeed -= oDraw;
        if (remainingNeed > 0 && debt1Bal <= 1) {
          const offDraw = Math.min(offsetBal, remainingNeed);
          offsetBal -= offDraw;
          outsideDraw += offDraw;
          remainingNeed -= offDraw;
        }
        if (remainingNeed > 1) {
          shortfall = remainingNeed;
          bridgeShortfallBefore60 += shortfall / inflFactor;
        }
      } else {
        // Age 60+: draw Super first (tax-free pension phase), then outside-super, then offset (once Debt 1 cleared)
        const sDraw = Math.min(superBal, remainingNeed);
        superBal -= sDraw;
        superDraw += sDraw;
        remainingNeed -= sDraw;

        if (remainingNeed > 0) {
          const oDraw = Math.min(outsideBal, remainingNeed);
          outsideBal -= oDraw;
          outsideDraw += oDraw;
          remainingNeed -= oDraw;
        }
        if (remainingNeed > 0 && offsetBal > 0) {
          const offDraw = Math.min(offsetBal, remainingNeed);
          offsetBal -= offDraw;
          outsideDraw += offDraw;
          remainingNeed -= offDraw;
        }
        if (remainingNeed > 1) {
          shortfall = remainingNeed;
        }
      }

      if (depletionAge === null && shortfall > 1 && age >= AUS_RULES.preservationAge) {
        depletionAge = age;
      }
    }

    const debt2Nominal = homeVal * sharedEquityShare;
    const totalDebtNominal = debt1Bal + debt2Nominal;
    const totalNominal = superBal + outsideBal + offsetBal;
    const homeEquityNominal = homeVal - totalDebtNominal;
    const netWorthNominal = totalNominal + homeEquityNominal;
    const totalOutflowNominal = expenseNominal + mortgagePaymentNominal;

    years.push({
      age,
      yearIndex: t,
      inflFactor,
      phase: isRetired ? (age < AUS_RULES.preservationAge ? 'Bridge' : 'Retired') : 'Accumulate',
      superReturnPct: superRatePct,
      outsideReturnPct: outsideRatePct,
      // Nominal balances
      superNominal: superBal,
      outsideNominal: outsideBal,
      offsetNominal: offsetBal,
      totalNominal,
      homeValueNominal: homeVal,
      debt1Nominal: debt1Bal,
      debt2Nominal,
      debtNominal: totalDebtNominal,
      homeEquityNominal,
      netWorthNominal,
      expenseNominal,
      mortgagePaymentNominal,
      debt2PortionPaidNominal,
      debt2PortionSharePct,
      debt2RemainingSharePct: sharedEquityShare * 100,
      totalOutflowNominal,
      agePensionNominal,
      assessableAssetsNominal,
      agePensionKicksIn,
      agePensionFullStarts,
      superDrawNominal: superDraw,
      outsideDrawNominal: outsideDraw,
      shortfallNominal: shortfall,
      // Real (Today's dollars)
      superReal: superBal / inflFactor,
      outsideReal: outsideBal / inflFactor,
      offsetReal: offsetBal / inflFactor,
      totalReal: totalNominal / inflFactor,
      homeValueReal: homeVal / inflFactor,
      debt1Real: debt1Bal / inflFactor,
      debt2Real: debt2Nominal / inflFactor,
      debtReal: totalDebtNominal / inflFactor,
      homeEquityReal: homeEquityNominal / inflFactor,
      netWorthReal: netWorthNominal / inflFactor,
      expenseReal: expenseNominal / inflFactor,
      mortgagePaymentReal: mortgagePaymentNominal / inflFactor,
      debt2PortionPaidReal: debt2PortionPaidNominal / inflFactor,
      totalOutflowReal: totalOutflowNominal / inflFactor,
      agePensionReal: agePensionNominal / inflFactor,
      assessableAssetsReal,
      superDrawReal: superDraw / inflFactor,
      outsideDrawReal: outsideDraw / inflFactor,
      shortfallReal: shortfall / inflFactor,
    });
  }

  const finalRow = years[years.length - 1];
  const initialWithdrawalRatePct =
    corpusAtRetirementNominal > 0 ? (firstYearExpenseNominal / corpusAtRetirementNominal) * 100 : 0;

  // Approximate sustainable monthly income in today's dollars via 4% rule on investable corpus
  const sustainableMonthlyReal = (corpusAtRetirementReal * 0.04) / 12;

  return {
    country: 'aus',
    inputs,
    years,
    summary: {
      corpusAtRetirementNominal,
      corpusAtRetirementReal,
      superAtRetirementReal,
      outsideAtRetirementReal,
      offsetAtRetirementReal,
      debt1AtRetirementNominal,
      debt1AtRetirementReal,
      debt2AtRetirementNominal,
      debt2AtRetirementReal,
      debtAtRetirementNominal,
      debtAtRetirementReal,
      homeEquityAtRetirementNominal,
      homeEquityAtRetirementReal,
      netWorthAtRetirementNominal,
      netWorthAtRetirementReal,
      scheduledAnnualPayment,
      totalOffsetInterestSaved,
      debt2PortionsPaid,
      debt2PayoffEvents,
      debt2TotalBuybackNominal,
      debt2TotalBuybackReal,
      debt1FreeAge,
      debt2FreeAge,
      debtFreeAge,
      isDebtFreeByRetirement: debtAtRetirementNominal <= 1,
      firstYearExpenseNominal,
      initialWithdrawalRatePct,
      sustainableMonthlyReal,
      depletionAge,
      survivesToLifeExpectancy: depletionAge === null && bridgeShortfallBefore60 < 1,
      bridgeShortfallBefore60,
      needsBridge: retireAge < AUS_RULES.preservationAge,
      bridgeYears: Math.max(0, AUS_RULES.preservationAge - retireAge),
      agePensionAt67Real,
      peakAgePensionReal,
      agePensionStartAge,
      agePensionStartAmountReal,
      agePensionFullAge,
      agePensionBounds,
      concessionalTotal,
      concessionalHeadroom,
      overConcessionalCap,
      finalCorpusReal: finalRow ? finalRow.totalReal : 0,
      finalCorpusNominal: finalRow ? finalRow.totalNominal : 0,
    },
  };
}

/**
 * Simulates Indian retirement accumulation & drawdown year-by-year across
 * EPF (8.25% default), PPF (7.1%, ₹1.5L cap), NPS Tier 1 (60/40 or pre-60 20/80 annuity rule),
 * and Equity Mutual Funds / SIPs.
 */
export function simulateIndiaRetirement(raw = {}) {
  const currentAge = Math.round(clampNum(raw.currentAge, 18, 80, 32));
  const retireAge = Math.round(clampNum(raw.retireAge, currentAge + 1, 85, Math.max(currentAge + 1, 60)));
  const lifeExpectancy = Math.round(
    clampNum(raw.lifeExpectancy, retireAge + 1, 105, Math.max(retireAge + 1, 88))
  );

  const minNpsAnnuityPct =
    retireAge < INDIA_RULES.npsNormalExitAge
      ? INDIA_RULES.npsMinAnnuityPctEarly
      : INDIA_RULES.npsMinAnnuityPctAt60;
  const requestedAnnuityPct = clampNum(raw.npsAnnuityPct, 0, 100, minNpsAnnuityPct);
  const effectiveNpsAnnuityPct = Math.max(requestedAnnuityPct, minNpsAnnuityPct);

  const inputs = {
    currentAge,
    retireAge,
    lifeExpectancy,
    monthlyExpenseToday: clampNum(raw.monthlyExpenseToday, 5000, 5000000, 125000),
    inflationPct: clampNum(raw.inflationPct, 0, 15, 6.0),
    stepUpPct: clampNum(raw.stepUpPct, 0, 20, 8.0),
    epfBalance: clampNum(raw.epfBalance, 0, 5e9, 1400000),
    epfMonthly: clampNum(raw.epfMonthly, 0, 1000000, 24000),
    epfRatePct: clampNum(raw.epfRatePct, 0, 15, INDIA_RULES.epfRatePct),
    ppfBalance: clampNum(raw.ppfBalance, 0, 5e9, 650000),
    ppfAnnual: clampNum(raw.ppfAnnual, 0, 1000000, 150000),
    ppfRatePct: clampNum(raw.ppfRatePct, 0, 12, INDIA_RULES.ppfRatePct),
    npsBalance: clampNum(raw.npsBalance, 0, 5e9, 500000),
    npsMonthly: clampNum(raw.npsMonthly, 0, 1000000, 10000),
    npsReturnPct: clampNum(raw.npsReturnPct, 0, 18, 10.0),
    npsAnnuityPct: requestedAnnuityPct,
    effectiveNpsAnnuityPct,
    npsAnnuityYieldPct: clampNum(raw.npsAnnuityYieldPct, 2, 12, 6.5),
    mfBalance: clampNum(raw.mfBalance, 0, 1e10, 2200000),
    mfMonthly: clampNum(raw.mfMonthly, 0, 5000000, 45000),
    mfReturnPct: clampNum(raw.mfReturnPct, 0, 22, 11.5),
    postRetireReturnPct: clampNum(raw.postRetireReturnPct, 0, 15, 8.0),
    homeValue: clampNum(raw.homeValue, 0, 1e10, 0),
    mortgageBalance: clampNum(raw.mortgageBalance, 0, 1e10, 0),
    mortgageRatePct: clampNum(raw.mortgageRatePct, 0, 20, 8.75),
    mortgageMonthlyEmi: clampNum(raw.mortgageMonthlyEmi, 0, 1e8, 0),
    homeGrowthPct: clampNum(raw.homeGrowthPct, -5, 18, 6.0),
    payoffDebtAtRetirement: Boolean(raw.payoffDebtAtRetirement),
  };

  const inflRate = inputs.inflationPct / 100;
  const stepUpRate = inputs.stepUpPct / 100;
  const epfRate = inputs.epfRatePct / 100;
  const ppfRate = inputs.ppfRatePct / 100;
  const npsRate = inputs.npsReturnPct / 100;
  const mfRate = inputs.mfReturnPct / 100;
  const postRate = inputs.postRetireReturnPct / 100;
  const homeGrowthRate = inputs.homeGrowthPct / 100;
  const overPpfCap = inputs.ppfAnnual > INDIA_RULES.ppfAnnualCap + 0.01;

  let epfBal = inputs.epfBalance;
  let ppfBal = inputs.ppfBalance;
  let npsBal = inputs.npsBalance;
  let mfBal = inputs.mfBalance;
  let homeVal = inputs.homeValue;
  let debtBal = inputs.mortgageBalance;

  let epfMonthly = inputs.epfMonthly;
  let npsMonthly = inputs.npsMonthly;
  let mfMonthly = inputs.mfMonthly;

  let npsAnnuityLockedNominal = 0;
  let npsAnnualPensionNominal = 0;
  let npsLumpSumBal = 0;

  let corpusAtRetirementNominal = 0;
  let corpusAtRetirementReal = 0;
  let liquidCorpusAtRetireReal = 0;
  let npsAnnuityCorpusReal = 0;
  let debtAtRetirementNominal = 0;
  let debtAtRetirementReal = 0;
  let homeEquityAtRetirementNominal = 0;
  let homeEquityAtRetirementReal = 0;
  let netWorthAtRetirementNominal = 0;
  let netWorthAtRetirementReal = 0;
  let firstYearExpenseNominal = 0;
  let eeeTaxFreeSharePct = 0;
  let depletionAge = null;
  let debtFreeAge = debtBal <= 1 ? currentAge : null;
  let retirementStartCaptured = false;

  const years = [];

  for (let age = currentAge; age <= lifeExpectancy; age += 1) {
    const t = age - currentAge;
    const inflFactor = Math.pow(1 + inflRate, t);
    const isStart = t === 0;
    const isAccumulating = age > currentAge && age <= retireAge;
    const isRetired = age > retireAge;

    let expenseNominal = 0;
    let mortgagePaymentNominal = 0;
    let pensionNominal = 0;
    let portfolioDraw = 0;
    let shortfall = 0;

    if (isStart) {
      // Starting snapshot at currentAge (before any year's growth or contributions)
    } else if (isAccumulating) {
      epfBal = epfBal * (1 + epfRate) + epfMonthly * 12;
      ppfBal = ppfBal * (1 + ppfRate) + inputs.ppfAnnual;
      npsBal = npsBal * (1 + npsRate) + npsMonthly * 12;
      mfBal = mfBal * (1 + mfRate) + mfMonthly * 12;

      homeVal *= 1 + homeGrowthRate;
      const mortStep = calcAnnualMortgageStep({
        balance: debtBal,
        annualRatePct: inputs.mortgageRatePct,
        annualPayment: inputs.mortgageMonthlyEmi * 12,
      });
      debtBal = mortStep.endingBalance;
      mortgagePaymentNominal = mortStep.payment;
      if (debtFreeAge === null && debtBal <= 1) debtFreeAge = age;

      epfMonthly *= 1 + stepUpRate;
      npsMonthly *= 1 + stepUpRate;
      mfMonthly *= 1 + stepUpRate;

      if (age === retireAge && !retirementStartCaptured) {
        retirementStartCaptured = true;
        // Split NPS corpus at end of final accumulation year per 60/40 (or early exit 20/80) rule
        npsAnnuityLockedNominal = npsBal * (effectiveNpsAnnuityPct / 100);
        npsLumpSumBal = npsBal - npsAnnuityLockedNominal;
        npsAnnualPensionNominal = npsAnnuityLockedNominal * (inputs.npsAnnuityYieldPct / 100);
        npsBal = 0;

        const liquidTotal = epfBal + ppfBal + mfBal + npsLumpSumBal;
        corpusAtRetirementNominal = liquidTotal + npsAnnuityLockedNominal;
        corpusAtRetirementReal = corpusAtRetirementNominal / inflFactor;
        liquidCorpusAtRetireReal = liquidTotal / inflFactor;
        npsAnnuityCorpusReal = npsAnnuityLockedNominal / inflFactor;
        debtAtRetirementNominal = debtBal;
        debtAtRetirementReal = debtBal / inflFactor;
        homeEquityAtRetirementNominal = homeVal - debtBal;
        homeEquityAtRetirementReal = homeEquityAtRetirementNominal / inflFactor;
        netWorthAtRetirementNominal = corpusAtRetirementNominal + homeEquityAtRetirementNominal;
        netWorthAtRetirementReal = netWorthAtRetirementNominal / inflFactor;
        firstYearExpenseNominal = inputs.monthlyExpenseToday * 12 * inflFactor;
        eeeTaxFreeSharePct =
          corpusAtRetirementNominal > 0
            ? ((epfBal + ppfBal + npsLumpSumBal) / corpusAtRetirementNominal) * 100
            : 0;
      }
    } else {
      // Drawdown year (retireAge + 1 .. lifeExpectancy)
      // Grow liquid buckets and home in retirement
      epfBal *= 1 + postRate;
      ppfBal *= 1 + postRate;
      mfBal *= 1 + postRate;
      npsLumpSumBal *= 1 + postRate;
      homeVal *= 1 + homeGrowthRate;

      // Optional lump-sum mortgage payoff at retirement from liquid buckets
      let payoffUsed = 0;
      if (inputs.payoffDebtAtRetirement && debtBal > 1) {
        const availLiquid = epfBal + ppfBal + mfBal + npsLumpSumBal;
        if (availLiquid > 0) {
          payoffUsed = Math.min(availLiquid, debtBal);
          const keepRatio = Math.max(0, 1 - payoffUsed / availLiquid);
          epfBal *= keepRatio;
          ppfBal *= keepRatio;
          mfBal *= keepRatio;
          npsLumpSumBal *= keepRatio;
          debtBal -= payoffUsed;
          portfolioDraw += payoffUsed;
        }
        if (debtFreeAge === null && debtBal <= 1) debtFreeAge = age;
      }

      const mortStep = calcAnnualMortgageStep({
        balance: debtBal,
        annualRatePct: inputs.mortgageRatePct,
        annualPayment: inputs.mortgageMonthlyEmi * 12,
      });
      debtBal = mortStep.endingBalance;
      mortgagePaymentNominal = mortStep.payment + payoffUsed;
      if (debtFreeAge === null && debtBal <= 1) debtFreeAge = age;

      expenseNominal = inputs.monthlyExpenseToday * 12 * inflFactor;
      const totalOutflowNeeded = expenseNominal + mortStep.payment;
      pensionNominal = npsAnnualPensionNominal; // Fixed nominal annuity payout

      let remainingNeed = Math.max(0, totalOutflowNeeded - pensionNominal);
      const liquidTotal = epfBal + ppfBal + mfBal + npsLumpSumBal;

      if (liquidTotal > 0 && remainingNeed > 0) {
        const drawNow = Math.min(liquidTotal, remainingNeed);
        const keepRatio = Math.max(0, 1 - drawNow / liquidTotal);
        epfBal *= keepRatio;
        ppfBal *= keepRatio;
        mfBal *= keepRatio;
        npsLumpSumBal *= keepRatio;
        portfolioDraw += drawNow;
        remainingNeed -= drawNow;
      }

      if (remainingNeed > 1) {
        shortfall = remainingNeed;
        if (depletionAge === null) depletionAge = age;
      }
    }

    const npsDisplayNominal =
      isRetired || (age === retireAge && retirementStartCaptured)
        ? npsLumpSumBal + npsAnnuityLockedNominal
        : npsBal;
    const totalNominal = epfBal + ppfBal + mfBal + npsDisplayNominal;
    const homeEquityNominal = homeVal - debtBal;
    const netWorthNominal = totalNominal + homeEquityNominal;
    const totalOutflowNominal = expenseNominal + mortgagePaymentNominal;

    years.push({
      age,
      yearIndex: t,
      inflFactor,
      phase: isRetired ? 'Retired' : 'Accumulate',
      // Nominal
      epfNominal: epfBal,
      ppfNominal: ppfBal,
      npsNominal: npsDisplayNominal,
      mfNominal: mfBal,
      totalNominal,
      homeValueNominal: homeVal,
      debtNominal: debtBal,
      homeEquityNominal,
      netWorthNominal,
      expenseNominal,
      mortgagePaymentNominal,
      totalOutflowNominal,
      pensionNominal,
      portfolioDrawNominal: portfolioDraw,
      shortfallNominal: shortfall,
      // Real (Today's ₹)
      epfReal: epfBal / inflFactor,
      ppfReal: ppfBal / inflFactor,
      npsReal: npsDisplayNominal / inflFactor,
      mfReal: mfBal / inflFactor,
      totalReal: totalNominal / inflFactor,
      homeValueReal: homeVal / inflFactor,
      debtReal: debtBal / inflFactor,
      homeEquityReal: homeEquityNominal / inflFactor,
      netWorthReal: netWorthNominal / inflFactor,
      expenseReal: expenseNominal / inflFactor,
      mortgagePaymentReal: mortgagePaymentNominal / inflFactor,
      totalOutflowReal: totalOutflowNominal / inflFactor,
      pensionReal: pensionNominal / inflFactor,
      portfolioDrawReal: portfolioDraw / inflFactor,
      shortfallReal: shortfall / inflFactor,
    });
  }

  const finalRow = years[years.length - 1];
  const initialWithdrawalRatePct =
    liquidCorpusAtRetireReal > 0
      ? ((inputs.monthlyExpenseToday * 12) / liquidCorpusAtRetireReal) * 100
      : 0;
  const retireInflFactor = Math.pow(1 + inflRate, retireAge - currentAge);
  const npsMonthlyPensionNominal = npsAnnualPensionNominal / 12;
  const npsMonthlyPensionReal = npsMonthlyPensionNominal / retireInflFactor;
  // Sustainable monthly income in today's ₹ (3.5% India SWR on liquid + initial real NPS annuity)
  const sustainableMonthlyReal = (liquidCorpusAtRetireReal * 0.035) / 12 + npsMonthlyPensionReal;

  return {
    country: 'india',
    inputs,
    years,
    summary: {
      corpusAtRetirementNominal,
      corpusAtRetirementReal,
      liquidCorpusAtRetireReal,
      npsAnnuityCorpusReal,
      debtAtRetirementNominal,
      debtAtRetirementReal,
      homeEquityAtRetirementNominal,
      homeEquityAtRetirementReal,
      netWorthAtRetirementNominal,
      netWorthAtRetirementReal,
      debtFreeAge,
      isDebtFreeByRetirement: debtAtRetirementNominal <= 1,
      npsMonthlyPensionNominal,
      npsMonthlyPensionReal,
      effectiveNpsAnnuityPct,
      minNpsAnnuityPct,
      annuityFloorApplied: effectiveNpsAnnuityPct > requestedAnnuityPct,
      eeeTaxFreeSharePct,
      firstYearExpenseNominal,
      initialWithdrawalRatePct,
      sustainableMonthlyReal,
      overPpfCap,
      depletionAge,
      survivesToLifeExpectancy: depletionAge === null,
      finalCorpusReal: finalRow ? finalRow.totalReal : 0,
      finalCorpusNominal: finalRow ? finalRow.totalNominal : 0,
    },
  };
}

/**
 * Formats INR values compactly: ₹14.25 Cr, ₹68.4 L, ₹85,000.
 */
export function formatInrCompact(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  const sign = num < 0 ? '−' : '';
  const abs = Math.abs(num);
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(abs >= 1e9 ? 1 : 2)} Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(1)} L`;
  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
}

/**
 * Formats AUD values compactly: A$1.85M, A$642k, A$8,400.
 */
export function formatAudCompact(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  const sign = num < 0 ? '−' : '';
  const abs = Math.abs(num);
  if (abs >= 1e6) return `${sign}A$${(abs / 1e6).toFixed(abs >= 1e7 ? 1 : 2)}M`;
  if (abs >= 1e3) return `${sign}A$${(abs / 1e3).toFixed(0)}k`;
  return `${sign}A$${Math.round(abs).toLocaleString('en-AU')}`;
}
