/**
 * Annual Net Worth Calculator Engine (Australia FY 2026–27).
 *
 * Models year-by-year assets, dual property debt + other loan, income tax + Medicare levy,
 * mandatory SG + salary sacrifice super contributions, calculated savings from salary & expenses,
 * Preservation Age 60 lock-in, and flexible retirement age (55–75).
 */

import { AUS_RULES, calcAnnualMortgageStep, formatAudCompact } from './retirement.js';

export const NET_WORTH_DEFAULTS = {
  currentAge: 45,
  retireAge: 65,
  projectToAge: 80,
  superBalance: 140000,
  salary: 150000,
  salaryGrowthPct: 3.0,
  sgRatePct: AUS_RULES.sgRatePct,
  salarySacrifice: 14000,
  superReturnPct: 7.5,
  monthlyExpenses: 3333,
  homeRepaymentWeekly: 670,
  otherLoanWeekly: 135,
  otherLoanYearsRemaining: 5.5,
  otherLoanRatePct: 0,
  homeValue: 720000,
  homeGrowthPct: 4.0,
  debt1Balance: 452000,
  debt1RatePct: 6.5,
  debt2SharePct: 25,
  debtTermYears: 28,
  investBalance: 0,
  offsetBalance: 30000,
  investReturnPct: 7.0,
  postRetireReturnPct: 6.0,
  inflationPct: 2.8,
  annualSavingsOverride: null, // null = auto-calculate; number = override every working year
  surplusStrategy: 'invest_all', // 'invest_all' | 'offset_then_invest' | 'split_50_50'
  debt2Strategy: 'at_term', // 'at_term' | 'early_slices' | 'at_retirement'
};

export const NET_WORTH_PRESETS = [
  {
    id: 'user-default',
    label: 'My Baseline · Retire 65',
    inputs: { ...NET_WORTH_DEFAULTS },
  },
  {
    id: 'early-retire-55',
    label: 'Early Retire 55 · Offset First',
    inputs: {
      ...NET_WORTH_DEFAULTS,
      retireAge: 55,
      debt2Strategy: 'early_slices',
    },
  },
  {
    id: 'flex-retire-70',
    label: 'Work to 70 · Max Compounding',
    inputs: {
      ...NET_WORTH_DEFAULTS,
      retireAge: 70,
      debt2Strategy: 'early_slices',
    },
  },
];

function clampNum(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/**
 * FY 2026–27 Australian resident Stage 3 income tax + 2% Medicare Levy.
 * Thresholds scale with `inflFactor` for future years.
 */
export function calcAusIncomeTax(taxableIncome, inflFactor = 1) {
  const income = Math.max(0, Number(taxableIncome) || 0);
  const scale = Math.max(0.1, Number(inflFactor) || 1);
  const b1 = 18200 * scale;
  const b2 = 45000 * scale;
  const b3 = 135000 * scale;
  const b4 = 190000 * scale;

  let incomeTax = 0;
  if (income > b4) {
    incomeTax += (income - b4) * 0.45;
    incomeTax += (b4 - b3) * 0.37;
    incomeTax += (b3 - b2) * 0.3;
    incomeTax += (b2 - b1) * 0.16;
  } else if (income > b3) {
    incomeTax += (income - b3) * 0.37;
    incomeTax += (b3 - b2) * 0.3;
    incomeTax += (b2 - b1) * 0.16;
  } else if (income > b2) {
    incomeTax += (income - b2) * 0.3;
    incomeTax += (b2 - b1) * 0.16;
  } else if (income > b1) {
    incomeTax += (income - b1) * 0.16;
  }

  const medicareLevy = income * 0.02;
  const totalTax = incomeTax + medicareLevy;
  const effectiveRatePct = income > 0 ? (totalTax / income) * 100 : 0;

  return {
    incomeTax,
    medicareLevy,
    totalTax,
    effectiveRatePct,
  };
}

/**
 * Starting principal balance implied by a weekly loan repayment and remaining term.
 */
export function calcOtherLoanInitialBalance({ weeklyPayment, yearsRemaining, annualRatePct = 0 }) {
  const pmt = Math.max(0, Number(weeklyPayment) || 0);
  const yrs = Math.max(0, Number(yearsRemaining) || 0);
  if (pmt <= 0 || yrs <= 0) return 0;
  const rate = Math.max(0, Number(annualRatePct) || 0);
  const nWeeks = yrs * 52;
  if (rate <= 0) {
    return pmt * nWeeks;
  }
  const rWeek = rate / 100 / 52;
  return pmt * ((1 - Math.pow(1 + rWeek, -nWeeks)) / rWeek);
}

/**
 * Projects annual net worth, assets, liabilities, cash flows, and calculated savings
 * from `currentAge` (Year 0 starting balance sheet) through `projectToAge`.
 */
export function simulateNetWorth(rawInputs = {}) {
  const currentAge = Math.round(clampNum(rawInputs.currentAge, 18, 80, NET_WORTH_DEFAULTS.currentAge));
  const minRetire = Math.max(currentAge + 1, 55);
  const maxRetire = Math.max(minRetire, 75);
  const rawRetire =
    rawInputs.retireAge !== undefined ? Number(rawInputs.retireAge) : NET_WORTH_DEFAULTS.retireAge;
  const retireAge = Math.round(
    clampNum(rawRetire, currentAge + 1, 85, Math.min(maxRetire, Math.max(minRetire, 65)))
  );
  const minProject = Math.max(retireAge + 1, 75);
  const projectToAge = Math.round(
    clampNum(
      rawInputs.projectToAge,
      minProject,
      105,
      Math.max(NET_WORTH_DEFAULTS.projectToAge, retireAge + 5)
    )
  );

  const surplusStrategy = ['offset_then_invest', 'invest_all', 'split_50_50'].includes(
    rawInputs.surplusStrategy
  )
    ? rawInputs.surplusStrategy
    : NET_WORTH_DEFAULTS.surplusStrategy;

  const debt2Strategy = ['at_term', 'early_slices', 'at_retirement'].includes(
    rawInputs.debt2Strategy
  )
    ? rawInputs.debt2Strategy
    : NET_WORTH_DEFAULTS.debt2Strategy;

  const rawOverride = rawInputs.annualSavingsOverride;
  const hasSavingsOverride =
    rawOverride !== null &&
    rawOverride !== undefined &&
    String(rawOverride).trim() !== '' &&
    Number.isFinite(Number(rawOverride));
  const annualSavingsOverride = hasSavingsOverride
    ? clampNum(rawOverride, -500000, 5000000, 0)
    : null;

  const inputs = {
    currentAge,
    retireAge,
    projectToAge,
    superBalance: clampNum(rawInputs.superBalance, 0, 50000000, NET_WORTH_DEFAULTS.superBalance),
    salary: clampNum(rawInputs.salary, 0, 5000000, NET_WORTH_DEFAULTS.salary),
    salaryGrowthPct: clampNum(rawInputs.salaryGrowthPct, 0, 15, NET_WORTH_DEFAULTS.salaryGrowthPct),
    sgRatePct: clampNum(rawInputs.sgRatePct, 0, 25, NET_WORTH_DEFAULTS.sgRatePct),
    salarySacrifice: clampNum(rawInputs.salarySacrifice, 0, 200000, NET_WORTH_DEFAULTS.salarySacrifice),
    superReturnPct: clampNum(rawInputs.superReturnPct, 0, 18, NET_WORTH_DEFAULTS.superReturnPct),
    monthlyExpenses: clampNum(rawInputs.monthlyExpenses, 0, 200000, NET_WORTH_DEFAULTS.monthlyExpenses),
    homeRepaymentWeekly: clampNum(
      rawInputs.homeRepaymentWeekly,
      0,
      50000,
      NET_WORTH_DEFAULTS.homeRepaymentWeekly
    ),
    otherLoanWeekly: clampNum(rawInputs.otherLoanWeekly, 0, 50000, NET_WORTH_DEFAULTS.otherLoanWeekly),
    otherLoanYearsRemaining: clampNum(
      rawInputs.otherLoanYearsRemaining,
      0,
      40,
      NET_WORTH_DEFAULTS.otherLoanYearsRemaining
    ),
    otherLoanRatePct: clampNum(rawInputs.otherLoanRatePct, 0, 25, NET_WORTH_DEFAULTS.otherLoanRatePct),
    homeValue: clampNum(rawInputs.homeValue, 0, 50000000, NET_WORTH_DEFAULTS.homeValue),
    homeGrowthPct: clampNum(rawInputs.homeGrowthPct, -5, 15, NET_WORTH_DEFAULTS.homeGrowthPct),
    debt1Balance: clampNum(rawInputs.debt1Balance, 0, 30000000, NET_WORTH_DEFAULTS.debt1Balance),
    debt1RatePct: clampNum(rawInputs.debt1RatePct, 0, 20, NET_WORTH_DEFAULTS.debt1RatePct),
    debt2SharePct: clampNum(rawInputs.debt2SharePct, 0, 60, NET_WORTH_DEFAULTS.debt2SharePct),
    debtTermYears: Math.round(clampNum(rawInputs.debtTermYears, 1, 45, NET_WORTH_DEFAULTS.debtTermYears)),
    investBalance: clampNum(rawInputs.investBalance, 0, 50000000, NET_WORTH_DEFAULTS.investBalance),
    offsetBalance: clampNum(rawInputs.offsetBalance, 0, 30000000, NET_WORTH_DEFAULTS.offsetBalance),
    investReturnPct: clampNum(rawInputs.investReturnPct, 0, 18, NET_WORTH_DEFAULTS.investReturnPct),
    postRetireReturnPct: clampNum(
      rawInputs.postRetireReturnPct,
      0,
      14,
      NET_WORTH_DEFAULTS.postRetireReturnPct
    ),
    inflationPct: clampNum(rawInputs.inflationPct, 0, 12, NET_WORTH_DEFAULTS.inflationPct),
    annualSavingsOverride,
    surplusStrategy,
    debt2Strategy,
  };

  const baseYear = new Date().getFullYear();
  const inflRate = inputs.inflationPct / 100;
  const salGrowth = inputs.salaryGrowthPct / 100;
  const superAccRate = inputs.superReturnPct / 100;
  const investAccRate = inputs.investReturnPct / 100;
  const postRate = inputs.postRetireReturnPct / 100;
  const homeGrowthRate = inputs.homeGrowthPct / 100;

  let homeValue = inputs.homeValue;
  let superBal = inputs.superBalance;
  let investBal = inputs.investBalance;
  let offsetBal = inputs.offsetBalance;
  let debt1Bal = inputs.debt1Balance;
  let debt2Share = inputs.debt2SharePct;
  let otherLoanBal = calcOtherLoanInitialBalance({
    weeklyPayment: inputs.otherLoanWeekly,
    yearsRemaining: inputs.otherLoanYearsRemaining,
    annualRatePct: inputs.otherLoanRatePct,
  });
  let otherLoanRemYears = inputs.otherLoanYearsRemaining;

  const homeAnnualRepayment = inputs.homeRepaymentWeekly * 52;
  const otherAnnualRepayment = inputs.otherLoanWeekly * 52;

  const years = [];

  const pushSnapshot = (yearIndex, age, phase, flows = {}, prevNetWorthNom = null, prevNetWorthReal = null) => {
    const realFactor = Math.pow(1 + inflRate, yearIndex);
    const debt2Bal = homeValue * (debt2Share / 100);
    const totalAssetsNom = homeValue + superBal + investBal + offsetBal;
    const totalDebtNom = debt1Bal + debt2Bal + otherLoanBal;
    const homeEquityNom = homeValue - debt1Bal - debt2Bal;
    const netWorthNom = totalAssetsNom - totalDebtNom;

    const totalAssetsReal = totalAssetsNom / realFactor;
    const totalDebtReal = totalDebtNom / realFactor;
    const homeEquityReal = homeEquityNom / realFactor;
    const netWorthReal = netWorthNom / realFactor;

    const yoyNetWorthNominal = prevNetWorthNom !== null ? netWorthNom - prevNetWorthNom : 0;
    const yoyNetWorthReal = prevNetWorthReal !== null ? netWorthReal - prevNetWorthReal : 0;
    const yoyNetWorthPctNominal =
      prevNetWorthNom !== null && Math.abs(prevNetWorthNom) > 1
        ? (yoyNetWorthNominal / Math.abs(prevNetWorthNom)) * 100
        : 0;
    const yoyNetWorthPctReal =
      prevNetWorthReal !== null && Math.abs(prevNetWorthReal) > 1
        ? (yoyNetWorthReal / Math.abs(prevNetWorthReal)) * 100
        : 0;

    const flowRealFactor = yearIndex > 0 ? Math.pow(1 + inflRate, yearIndex - 1) : 1;
    const toReal = (v) => (Number(v) || 0) / flowRealFactor;

    years.push({
      yearIndex,
      year: baseYear + yearIndex,
      age,
      phase,
      homeValueNominal: homeValue,
      homeValueReal: homeValue / realFactor,
      superNominal: superBal,
      superReal: superBal / realFactor,
      investmentsNominal: investBal,
      investmentsReal: investBal / realFactor,
      offsetNominal: offsetBal,
      offsetReal: offsetBal / realFactor,
      investAndOffsetNominal: investBal + offsetBal,
      investAndOffsetReal: (investBal + offsetBal) / realFactor,
      totalAssetsNominal: totalAssetsNom,
      totalAssetsReal,
      debt1Nominal: debt1Bal,
      debt1Real: debt1Bal / realFactor,
      debt2Nominal: debt2Bal,
      debt2Real: debt2Bal / realFactor,
      debt2SharePct: debt2Share,
      otherLoanNominal: otherLoanBal,
      otherLoanReal: otherLoanBal / realFactor,
      totalDebtNominal: totalDebtNom,
      totalDebtReal,
      homeEquityNominal: homeEquityNom,
      homeEquityReal,
      netWorthNominal: netWorthNom,
      netWorthReal,
      yoyNetWorthNominal,
      yoyNetWorthReal,
      yoyNetWorthPctNominal,
      yoyNetWorthPctReal,
      grossSalaryNominal: flows.grossSalary || 0,
      grossSalaryReal: toReal(flows.grossSalary),
      salarySacrificeNominal: flows.salarySacrifice || 0,
      salarySacrificeReal: toReal(flows.salarySacrifice),
      totalTaxNominal: flows.totalTax || 0,
      totalTaxReal: toReal(flows.totalTax),
      netTakeHomeNominal: flows.netTakeHome || 0,
      netTakeHomeReal: toReal(flows.netTakeHome),
      livingExpensesNominal: flows.livingExpenses || 0,
      livingExpensesReal: toReal(flows.livingExpenses),
      debt1PaymentNominal: flows.debt1Payment || 0,
      debt1PaymentReal: toReal(flows.debt1Payment),
      debt1InterestNominal: flows.debt1Interest || 0,
      debt1InterestSavedNominal: flows.debt1InterestSaved || 0,
      offsetInterestNominal: flows.offsetInterest || 0,
      offsetInterestReal: toReal(flows.offsetInterest),
      otherLoanPaymentNominal: flows.otherLoanPayment || 0,
      otherLoanPaymentReal: toReal(flows.otherLoanPayment),
      debt2PayoffNominal: flows.debt2Payoff || 0,
      debt2PayoffReal: toReal(flows.debt2Payoff),
      calculatedSavingsNominal: flows.calculatedSavings || 0,
      calculatedSavingsReal: toReal(flows.calculatedSavings),
      superContribNetNominal: flows.superContribNet || 0,
      superContribNetReal: toReal(flows.superContribNet),
      drawdownNominal: flows.drawdown || 0,
      drawdownReal: toReal(flows.drawdown),
      shortfallNominal: flows.shortfall || 0,
      shortfallReal: toReal(flows.shortfall),
    });
  };

  // Year 0 starting balance sheet (today)
  pushSnapshot(0, currentAge, 'Start');

  let otherLoanClearAge = otherLoanBal <= 0.01 ? currentAge : null;
  let debt1ClearAge = debt1Bal <= 0.01 ? currentAge : null;
  let debt2ClearAge = debt2Share <= 0.001 ? currentAge : null;
  let totalInterestSavedNom = 0;
  let bridgeShortfallYears = 0;
  let year1Summary = null;
  let retiredOnce = false;

  const totalYears = projectToAge - currentAge;
  for (let yearIndex = 1; yearIndex <= totalYears; yearIndex += 1) {
    const age = currentAge + yearIndex;
    const isWorking = age <= retireAge;
    // Year 1 cash flows use today's exact dollars (flowInfl = 1)
    const flowInfl = Math.pow(1 + inflRate, yearIndex - 1);
    const prevRow = years[years.length - 1];

    // 1. Property & balance growth
    homeValue *= 1 + homeGrowthRate;
    if (isWorking) {
      superBal *= 1 + superAccRate;
      investBal *= 1 + investAccRate;
    } else {
      superBal *= 1 + postRate;
      investBal *= 1 + postRate;
    }

    // 2. Debt 1 amortization (on full balance — NO offset subtraction here so benefit isn't double-counted)
    // Offset is kept separate and credited Debt 1's interest rate on min(offsetBal, debt1Bal).
    const offsetInterest =
      debt1Bal > 0.01 && offsetBal > 0.01
        ? Math.min(offsetBal, debt1Bal) * (inputs.debt1RatePct / 100)
        : 0;
    const debt1Step = calcAnnualMortgageStep({
      balance: debt1Bal,
      annualRatePct: inputs.debt1RatePct,
      annualPayment: homeAnnualRepayment,
      offsetBalance: 0,
    });
    debt1Bal = debt1Step.endingBalance;
    offsetBal += offsetInterest;
    totalInterestSavedNom += offsetInterest;

    // 3. Other Loan amortization (pro-rated partial final year, e.g. 5.5 yrs)
    let otherLoanPayment = 0;
    if (otherLoanBal > 0.01 && otherLoanRemYears > 0) {
      const rate = inputs.otherLoanRatePct / 100;
      const interest = otherLoanBal * rate;
      const scheduled =
        otherLoanRemYears >= 1 ? otherAnnualRepayment : otherAnnualRepayment * otherLoanRemYears;
      otherLoanPayment = Math.min(otherLoanBal + interest, scheduled);
      otherLoanBal = Math.max(0, otherLoanBal + interest - otherLoanPayment);
      otherLoanRemYears = Math.max(0, otherLoanRemYears - 1);
      if (otherLoanRemYears <= 0.001 && otherLoanBal > 0.01) {
        // Clear any rounding residue on final year
        otherLoanPayment += otherLoanBal;
        otherLoanBal = 0;
      }
    }

    let grossSalary = 0;
    let salarySacrifice = 0;
    let totalTax = 0;
    let netTakeHome = 0;
    let superContribNet = 0;
    const livingExpenses = inputs.monthlyExpenses * 12 * flowInfl;
    let calculatedSavings = 0;
    let debt2Payoff = 0;
    let drawdown = 0;
    let shortfall = 0;

    if (isWorking) {
      grossSalary = inputs.salary * Math.pow(1 + salGrowth, yearIndex - 1);
      salarySacrifice = inputs.salarySacrifice * flowInfl;
      const taxableIncome = Math.max(0, grossSalary - salarySacrifice);
      const tax = calcAusIncomeTax(taxableIncome, flowInfl);
      totalTax = tax.totalTax;
      netTakeHome = taxableIncome - totalTax;

      const sgContrib =
        Math.min(grossSalary, AUS_RULES.maxSuperBase * flowInfl) * (inputs.sgRatePct / 100);
      const concessionalTotal = sgContrib + salarySacrifice;
      superContribNet = concessionalTotal * (1 - AUS_RULES.contributionsTaxRate);
      superBal += superContribNet;

      const autoCalculatedSavings =
        netTakeHome - livingExpenses - debt1Step.payment - otherLoanPayment;
      calculatedSavings =
        inputs.annualSavingsOverride !== null
          ? inputs.annualSavingsOverride
          : autoCalculatedSavings;

      if (yearIndex === 1) {
        year1Summary = {
          grossSalary,
          salarySacrifice,
          taxableIncome,
          incomeTax: tax.incomeTax,
          medicareLevy: tax.medicareLevy,
          totalTax,
          effectiveTaxRatePct: tax.effectiveRatePct,
          netTakeHome,
          livingExpenses,
          debt1Payment: debt1Step.payment,
          otherLoanPayment,
          autoCalculatedSavings,
          isSavingsOverridden: inputs.annualSavingsOverride !== null,
          calculatedSavings,
          sgContrib,
          concessionalTotal,
          concessionalCap: AUS_RULES.concessionalCap,
          concessionalHeadroom: AUS_RULES.concessionalCap - concessionalTotal,
          overConcessionalCap: concessionalTotal > AUS_RULES.concessionalCap + 0.01,
        };
      }

      if (calculatedSavings >= 0) {
        if (surplusStrategy === 'invest_all') {
          investBal += calculatedSavings;
        } else if (surplusStrategy === 'split_50_50') {
          const half = calculatedSavings * 0.5;
          const offsetSpace = Math.max(0, debt1Bal - offsetBal);
          const toOffset = Math.min(half, offsetSpace);
          offsetBal += toOffset;
          investBal += calculatedSavings - toOffset;
        } else {
          // offset_then_invest
          const offsetSpace = Math.max(0, debt1Bal - offsetBal);
          const toOffset = Math.min(calculatedSavings, offsetSpace);
          offsetBal += toOffset;
          investBal += calculatedSavings - toOffset;
        }
      } else {
        let deficit = Math.abs(calculatedSavings);
        const fromInv = Math.min(investBal, deficit);
        investBal -= fromInv;
        deficit -= fromInv;
        const fromOff = Math.min(offsetBal, deficit);
        offsetBal -= fromOff;
        deficit -= fromOff;
        if (deficit > 0) shortfall += deficit;
      }

      // Optional early Debt 2 buyback in 5% slices once Debt 1 is cleared
      if (debt2Strategy === 'early_slices' && debt1Bal <= 1 && debt2Share > 0.001) {
        const slicePct = Math.min(5, debt2Share);
        const sliceCost = homeValue * (slicePct / 100);
        if (investBal >= sliceCost) {
          investBal -= sliceCost;
          debt2Share = Math.max(0, debt2Share - slicePct);
          debt2Payoff += sliceCost;
        }
      }
    } else {
      // Retirement phase
      const isFirstRetireYear = !retiredOnce;
      retiredOnce = true;

      let totalOutflow = livingExpenses + debt1Step.payment + otherLoanPayment;
      drawdown += totalOutflow;

      // Fund outflow: Investments -> Offset (free cash) -> Super (only at Age 60+)
      const fromInv = Math.min(investBal, totalOutflow);
      investBal -= fromInv;
      totalOutflow -= fromInv;

      if (totalOutflow > 0) {
        const fromOff = Math.min(offsetBal, totalOutflow);
        offsetBal -= fromOff;
        totalOutflow -= fromOff;
      }

      if (totalOutflow > 0 && age >= AUS_RULES.preservationAge) {
        const fromSuper = Math.min(superBal, totalOutflow);
        superBal -= fromSuper;
        totalOutflow -= fromSuper;
      }

      if (totalOutflow > 1) {
        shortfall += totalOutflow;
      }

      // Pay off Debt 2 at retirement if selected
      if (debt2Strategy === 'at_retirement' && isFirstRetireYear && debt2Share > 0.001) {
        let debt2Cost = homeValue * (debt2Share / 100);
        const origCost = debt2Cost;
        const payInv = Math.min(investBal, debt2Cost);
        investBal -= payInv;
        debt2Cost -= payInv;
        if (debt2Cost > 0 && age >= AUS_RULES.preservationAge) {
          const paySup = Math.min(superBal, debt2Cost);
          superBal -= paySup;
          debt2Cost -= paySup;
        }
        const paid = origCost - debt2Cost;
        if (paid > 0) {
          debt2Payoff += paid;
          debt2Share = Math.max(0, debt2Share - (paid / homeValue) * 100);
          if (debt2Share < 0.01) debt2Share = 0;
        }
      }
    }

    // 4. Enforce 28-year term deadline for both Debt 1 & Debt 2
    if (yearIndex === inputs.debtTermYears) {
      if (debt1Bal > 0.01) {
        let rem1 = debt1Bal;
        const fromOff = Math.min(offsetBal, rem1);
        offsetBal -= fromOff;
        rem1 -= fromOff;
        const fromInv = Math.min(investBal, rem1);
        investBal -= fromInv;
        rem1 -= fromInv;
        if (rem1 > 0 && age >= AUS_RULES.preservationAge) {
          const fromSup = Math.min(superBal, rem1);
          superBal -= fromSup;
          rem1 -= fromSup;
        }
        if (rem1 > 1) shortfall += rem1;
        debt1Bal = 0;
      }

      if (debt2Share > 0.001) {
        let rem2 = homeValue * (debt2Share / 100);
        const paidStart = rem2;
        const fromOff = Math.min(offsetBal, rem2);
        offsetBal -= fromOff;
        rem2 -= fromOff;
        const fromInv = Math.min(investBal, rem2);
        investBal -= fromInv;
        rem2 -= fromInv;
        if (rem2 > 0 && age >= AUS_RULES.preservationAge) {
          const fromSup = Math.min(superBal, rem2);
          superBal -= fromSup;
          rem2 -= fromSup;
        }
        if (rem2 > 1) shortfall += rem2;
        debt2Payoff += paidStart;
        debt2Share = 0;
      }
    }

    if (otherLoanClearAge === null && otherLoanBal <= 0.01) otherLoanClearAge = age;
    if (debt1ClearAge === null && debt1Bal <= 0.01) debt1ClearAge = age;
    if (debt2ClearAge === null && debt2Share <= 0.001) debt2ClearAge = age;
    if (shortfall > 1) bridgeShortfallYears += 1;

    pushSnapshot(
      yearIndex,
      age,
      isWorking ? 'Working' : 'Retired',
      {
        grossSalary,
        salarySacrifice,
        totalTax,
        netTakeHome,
        livingExpenses,
        debt1Payment: debt1Step.payment,
        debt1Interest: debt1Step.interest,
        debt1InterestSaved: offsetInterest,
        offsetInterest,
        otherLoanPayment,
        debt2Payoff,
        calculatedSavings,
        superContribNet,
        drawdown,
        shortfall,
      },
      prevRow.netWorthNominal,
      prevRow.netWorthReal
    );
  }

  const startRow = years[0];
  const retireRow = years.find((y) => y.age === retireAge) || years[years.length - 1];
  const age75Row = years.find((y) => y.age === 75) || years[years.length - 1];

  let peakNetWorthReal = -Infinity;
  let peakNetWorthAge = currentAge;
  for (const y of years) {
    if (y.netWorthReal > peakNetWorthReal) {
      peakNetWorthReal = y.netWorthReal;
      peakNetWorthAge = y.age;
    }
  }

  const clearAges = [otherLoanClearAge, debt1ClearAge, debt2ClearAge].filter((v) => v !== null);
  const debtFreeAge =
    otherLoanClearAge !== null && debt1ClearAge !== null && debt2ClearAge !== null
      ? Math.max(...clearAges)
      : null;

  return {
    inputs,
    years,
    summary: {
      startingNetWorth: startRow.netWorthNominal,
      startingAssets: startRow.totalAssetsNominal,
      startingDebt: startRow.totalDebtNominal,
      startingHomeEquity: startRow.homeEquityNominal,
      year1: year1Summary,
      netWorthAtRetireReal: retireRow.netWorthReal,
      netWorthAtRetireNominal: retireRow.netWorthNominal,
      superAtRetireReal: retireRow.superReal,
      superAtRetireNominal: retireRow.superNominal,
      homeEquityAtRetireReal: retireRow.homeEquityReal,
      debtAtRetireReal: retireRow.totalDebtReal,
      netWorthAt75Real: age75Row.netWorthReal,
      netWorthAt75Nominal: age75Row.netWorthNominal,
      age75RefAge: age75Row.age,
      livingExpensesAtRetireNominal: retireRow.livingExpensesNominal,
      livingExpensesAtEndNominal: years[years.length - 1].livingExpensesNominal,
      otherLoanClearAge,
      debt1ClearAge,
      debt2ClearAge,
      debtFreeAge,
      bridgeShortfallYears,
      totalOffsetInterestNominal: totalInterestSavedNom,
      totalInterestSavedNominal: totalInterestSavedNom,
      peakNetWorthReal,
      peakNetWorthAge,
    },
  };
}

/**
 * Compares net worth outcomes across flexible retirement ages (default 55, 60, 65, 70, 75).
 */
export function compareRetirementAges(rawInputs = {}, ages = [55, 60, 65, 70, 75]) {
  const currentAge = Math.round(
    clampNum(rawInputs.currentAge, 18, 80, NET_WORTH_DEFAULTS.currentAge)
  );
  return ages
    .filter((a) => a > currentAge)
    .map((retireAge) => {
      const sim = simulateNetWorth({
        ...rawInputs,
        retireAge,
        projectToAge: Math.max(Number(rawInputs.projectToAge) || NET_WORTH_DEFAULTS.projectToAge, retireAge + 5, 75),
      });
      return {
        retireAge,
        netWorthAtRetireReal: sim.summary.netWorthAtRetireReal,
        netWorthAtRetireNominal: sim.summary.netWorthAtRetireNominal,
        netWorthAt75Real: sim.summary.netWorthAt75Real,
        netWorthAt75Nominal: sim.summary.netWorthAt75Nominal,
        age75RefAge: sim.summary.age75RefAge,
        superAtRetireReal: sim.summary.superAtRetireReal,
        superAtRetireNominal: sim.summary.superAtRetireNominal,
        debtAtRetireReal: sim.summary.debtAtRetireReal,
        debtFreeAge: sim.summary.debtFreeAge,
        bridgeShortfallYears: sim.summary.bridgeShortfallYears,
      };
    });
}

export { formatAudCompact };
