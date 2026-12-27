import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  NET_WORTH_DEFAULTS,
  NET_WORTH_PRESETS,
  SUPER_ACCESS_AGE,
  calcAusIncomeTax,
  calcOtherLoanInitialBalance,
  compareRetirementAges,
  simulateNetWorth,
} from '../src/engine/netWorth.js';

describe('FY 2026–27 Australian income tax & Medicare levy', () => {
  it('computes exact Stage 3 tax across every bracket', () => {
    assert.equal(calcAusIncomeTax(18200).incomeTax, 0);
    assert.equal(calcAusIncomeTax(18200).medicareLevy, 364);

    assert.equal(calcAusIncomeTax(45000).incomeTax, (45000 - 18200) * 0.16);
    assert.equal(calcAusIncomeTax(135000).incomeTax, 4288 + 90000 * 0.3);

    // $136,000 ($150k gross - $14k salary sacrifice)
    const t136 = calcAusIncomeTax(136000);
    assert.ok(Math.abs(t136.incomeTax - 31658) < 1e-6);
    assert.ok(Math.abs(t136.medicareLevy - 2720) < 1e-6);
    assert.ok(Math.abs(t136.totalTax - 34378) < 1e-6);

    const t190 = calcAusIncomeTax(190000);
    assert.ok(Math.abs(t190.incomeTax - (4288 + 27000 + 55000 * 0.37)) < 1e-6);

    const t250 = calcAusIncomeTax(250000);
    assert.ok(Math.abs(t250.incomeTax - (4288 + 27000 + 20350 + 60000 * 0.45)) < 1e-6);
  });
});

describe('Annual Net Worth Calculator defaults & cash flows', () => {
  it('matches exact user-specified starting balance sheet & Year-1 calculated savings', () => {
    const res = simulateNetWorth(NET_WORTH_DEFAULTS);
    const start = res.years[0];

    assert.equal(start.age, 45);
    assert.equal(start.phase, 'Start');
    assert.equal(start.homeValueNominal, 720000);
    assert.equal(start.superNominal, 140000);
    assert.equal(start.offsetNominal, 30000);
    assert.equal(start.debt1Nominal, 452000);
    assert.equal(start.debt2Nominal, 180000); // 25% of $720k
    assert.equal(start.otherLoanNominal, 38610); // $135 * 52 * 5.5
    assert.equal(start.totalAssetsNominal, 890000); // $720k + $140k + $30k offset
    assert.equal(start.totalDebtNominal, 670610);
    assert.equal(start.netWorthNominal, 219390);
    assert.equal(start.homeEquityNominal, 88000);
    // Year 1: Offset ($30k) stays cash and reduces Debt 1 interest (6.5%) directly by $1,950,
    // accelerating Debt 1 payoff (never double-counted or added to offset balance).
    const y1Row = res.years[1];
    assert.ok(Math.abs(y1Row.debt1InterestSavedNominal - 1950) < 1e-6);
    assert.ok(Math.abs(y1Row.offsetInterestNominal - 1950) < 1e-6);
    assert.equal(y1Row.offsetNominal, 30000);
    assert.ok(Math.abs(y1Row.investmentsNominal - 19766) < 1e-6);
    assert.ok(Math.abs(y1Row.debt1Nominal - 444590) < 1e-6); // 452,000 + (452,000 - 30,000) * 0.065 - 34,840
    assert.ok(Math.abs(y1Row.netWorthNominal - 319186) < 1e-4); // +$6,300 from Super @ 12% vs 7.5% on $140k
    assert.equal(y1Row.superReturnPct, 12);
    assert.equal(y1Row.investReturnPct, 12);
    assert.equal(res.years.at(-1).superReturnPct, 6);
    assert.equal(res.years.at(-1).investReturnPct, 6);

    const y1 = res.summary.year1;
    assert.equal(y1.grossSalary, 150000);
    assert.equal(y1.salarySacrifice, 14000);
    assert.equal(y1.taxableIncome, 136000);
    assert.ok(Math.abs(y1.totalTax - 34378) < 1e-6);
    assert.ok(Math.abs(y1.netTakeHome - 101622) < 1e-6);
    assert.equal(y1.livingExpenses, 39996); // $3,333 * 12
    assert.equal(y1.debt1Payment, 34840); // $670 * 52
    assert.equal(y1.otherLoanPayment, 7020); // $135 * 52
    // Calculated savings = 101,622 - 39,996 - 34,840 - 7,020 = 19,766
    assert.ok(Math.abs(y1.calculatedSavings - 19766) < 1e-6);
    assert.equal(y1.sgContrib, 18000);
    assert.equal(y1.concessionalTotal, 32000);
    assert.equal(y1.overConcessionalCap, false);
  });

  it('pays off the 5.5-year other loan across yrs 1–5 (full), yr 6 (half), then $0', () => {
    const startBal = calcOtherLoanInitialBalance({
      weeklyPayment: 135,
      yearsRemaining: 5.5,
      annualRatePct: 0,
    });
    assert.equal(startBal, 38610);

    const res = simulateNetWorth(NET_WORTH_DEFAULTS);
    for (let yr = 1; yr <= 5; yr += 1) {
      assert.ok(Math.abs(res.years[yr].otherLoanPaymentNominal - 7020) < 1e-6);
    }
    assert.ok(Math.abs(res.years[6].otherLoanPaymentNominal - 3510) < 1e-6);
    assert.equal(res.years[6].otherLoanNominal, 0);
    assert.equal(res.years[7].otherLoanPaymentNominal, 0);
    assert.equal(res.summary.otherLoanClearAge, 51);
  });

  it('maintains exact balance-sheet identity totalAssets - totalDebt === netWorth every year', () => {
    for (const preset of NET_WORTH_PRESETS) {
      const res = simulateNetWorth(preset.inputs);
      for (const y of res.years) {
        assert.ok(
          Math.abs(y.totalAssetsNominal - y.totalDebtNominal - y.netWorthNominal) < 1e-4,
          `${preset.id} age ${y.age} nominal identity mismatch`
        );
        assert.ok(
          Math.abs(y.totalAssetsReal - y.totalDebtReal - y.netWorthReal) < 1e-4,
          `${preset.id} age ${y.age} real identity mismatch`
        );
        if (y.yearIndex > 0 && res.years[y.yearIndex - 1].debt1Nominal <= 0.01) {
          assert.equal(
            y.offsetInterestNominal,
            0,
            `${preset.id} age ${y.age} offset should not save Debt 1 interest after Debt 1 is paid`
          );
        }
      }
    }
  });

  it('clears both Debt 1 and Debt 2 by the 28-year term (Age 73) and supports early 5% slices', () => {
    const atTerm = simulateNetWorth({ ...NET_WORTH_DEFAULTS, debt2Strategy: 'at_term' });
    const age73 = atTerm.years.find((y) => y.age === 73);
    assert.ok(age73);
    assert.equal(age73.debt1Nominal, 0);
    assert.equal(age73.debt2Nominal, 0);
    assert.ok(atTerm.summary.debtFreeAge <= 73);

    const early = simulateNetWorth({
      ...NET_WORTH_DEFAULTS,
      retireAge: 70,
      debt2Strategy: 'early_slices',
    });
    assert.ok(early.summary.debt2ClearAge <= atTerm.summary.debt2ClearAge);
  });

  it('compares flexible retirement ages [55, 60, 65, 70, 75] monotonically at age 75', () => {
    const rows = compareRetirementAges(NET_WORTH_DEFAULTS, [55, 60, 65, 70, 75]);
    assert.equal(rows.length, 5);
    assert.deepEqual(rows.map((r) => r.retireAge), [55, 60, 65, 70, 75]);
    for (let i = 1; i < rows.length; i += 1) {
      assert.ok(
        rows[i].netWorthAt75Real > rows[i - 1].netWorthAt75Real,
        `Expected working to ${rows[i].retireAge} to beat ${rows[i - 1].retireAge}`
      );
      assert.ok(rows[i].superAtRetireNominal > 0);
    }
  });

  it('compounds living expenses by exact annual inflation across working and retired years', () => {
    const res = simulateNetWorth(NET_WORTH_DEFAULTS);
    const rate = NET_WORTH_DEFAULTS.inflationPct / 100;
    const baseAnnual = NET_WORTH_DEFAULTS.monthlyExpenses * 12;

    for (let yr = 1; yr < res.years.length; yr += 1) {
      const row = res.years[yr];
      const expectedNom = baseAnnual * Math.pow(1 + rate, yr - 1);
      assert.ok(
        Math.abs(row.livingExpensesNominal - expectedNom) < 1e-4,
        `Year ${yr} (age ${row.age}) nominal expense mismatch: ${row.livingExpensesNominal} vs ${expectedNom}`
      );
      assert.ok(
        Math.abs(row.livingExpensesReal - baseAnnual) < 1e-4,
        `Year ${yr} (age ${row.age}) real expense mismatch: ${row.livingExpensesReal} vs ${baseAnnual}`
      );
    }

    const expectedAtRetire = baseAnnual * Math.pow(1 + rate, NET_WORTH_DEFAULTS.retireAge - NET_WORTH_DEFAULTS.currentAge - 1);
    assert.ok(Math.abs(res.summary.livingExpensesAtRetireNominal - expectedAtRetire) < 1e-4);
  });

  it('supports optional manual annualSavingsOverride including 0 while blank uses auto', () => {
    const autoNull = simulateNetWorth({ ...NET_WORTH_DEFAULTS, annualSavingsOverride: null });
    const autoEmpty = simulateNetWorth({ ...NET_WORTH_DEFAULTS, annualSavingsOverride: '' });
    assert.equal(autoNull.summary.year1.isSavingsOverridden, false);
    assert.ok(Math.abs(autoNull.summary.year1.calculatedSavings - 19766) < 1e-6);
    assert.ok(Math.abs(autoEmpty.summary.year1.calculatedSavings - 19766) < 1e-6);

    const ov30 = simulateNetWorth({ ...NET_WORTH_DEFAULTS, annualSavingsOverride: 30000 });
    assert.equal(ov30.summary.year1.isSavingsOverridden, true);
    assert.equal(ov30.summary.year1.calculatedSavings, 30000);
    assert.ok(Math.abs(ov30.summary.year1.autoCalculatedSavings - 19766) < 1e-6);
    for (const row of ov30.years) {
      if (row.phase === 'Working') assert.equal(row.calculatedSavingsNominal, 30000);
      if (row.phase === 'Retired') assert.equal(row.calculatedSavingsNominal, 0);
    }

    const ovZero = simulateNetWorth({ ...NET_WORTH_DEFAULTS, annualSavingsOverride: 0 });
    assert.equal(ovZero.summary.year1.isSavingsOverridden, true);
    assert.equal(ovZero.summary.year1.calculatedSavings, 0);
    assert.equal(ovZero.years[1].investmentsNominal, 0);
  });

  it('tapers Super and Outside returns linearly from Year 1 to projectToAge', () => {
    const tapered = simulateNetWorth({
      ...NET_WORTH_DEFAULTS,
      superReturnPct: 7.5,
      superEndReturnPct: 5.5,
      investReturnPct: 7.0,
      investEndReturnPct: 5.0,
    });
    assert.equal(tapered.years[1].superReturnPct, 7.5);
    assert.equal(tapered.years.at(-1).superReturnPct, 5.5);
    assert.equal(tapered.years[1].investReturnPct, 7.0);
    assert.equal(tapered.years.at(-1).investReturnPct, 5.0);
    for (let i = 2; i < tapered.years.length; i += 1) {
      assert.ok(tapered.years[i].superReturnPct < tapered.years[i - 1].superReturnPct);
      assert.ok(tapered.years[i].investReturnPct < tapered.years[i - 1].investReturnPct);
    }

    const flatHigh = simulateNetWorth({
      ...NET_WORTH_DEFAULTS,
      superReturnPct: 7.5,
      superEndReturnPct: 7.5,
      investReturnPct: 7.0,
      investEndReturnPct: 7.0,
    });
    assert.ok(tapered.years.at(-1).netWorthNominal < flatHigh.years.at(-1).netWorthNominal);
  });

  it('reduces Debt 1 term and lowers Debt 1 balance when offset is held', () => {
    const withOffset = simulateNetWorth({ ...NET_WORTH_DEFAULTS, offsetBalance: 30000 });
    const noOffset = simulateNetWorth({ ...NET_WORTH_DEFAULTS, offsetBalance: 0 });
    assert.ok(withOffset.summary.debt1ClearAge < noOffset.summary.debt1ClearAge);
    assert.ok(withOffset.years[1].debt1Nominal < noOffset.years[1].debt1Nominal);
    assert.equal(withOffset.years[1].offsetNominal, 30000);
    assert.ok(withOffset.summary.totalOffsetInterestNominal > 0);
  });

  it('supports Debt 1 payoff strategies (at_retirement and at_super_access age 65)', () => {
    assert.equal(SUPER_ACCESS_AGE, 65);

    const d1Ret60 = simulateNetWorth({
      ...NET_WORTH_DEFAULTS,
      retireAge: 60,
      debt1Strategy: 'at_retirement',
    });
    assert.equal(d1Ret60.summary.debt1ClearAge, 60);
    assert.equal(d1Ret60.years.find((y) => y.age === 60).debt1Nominal, 0);
    assert.ok(d1Ret60.years.find((y) => y.age === 60).debt1PayoffNominal > 0);

    const d1Ret65 = simulateNetWorth({
      ...NET_WORTH_DEFAULTS,
      retireAge: 65,
      debt1Strategy: 'at_retirement',
    });
    assert.equal(d1Ret65.summary.debt1ClearAge, 65);
    assert.equal(d1Ret65.years.find((y) => y.age === 65).debt1Nominal, 0);

    // At Super Access Age 65 even while still working (retireAge 70)
    const d1Sup65 = simulateNetWorth({
      ...NET_WORTH_DEFAULTS,
      retireAge: 70,
      debt1Strategy: 'at_super_access',
    });
    assert.equal(d1Sup65.years.find((y) => y.age === 65).phase, 'Working');
    assert.equal(d1Sup65.summary.debt1ClearAge, 65);
    assert.equal(d1Sup65.years.find((y) => y.age === 65).debt1Nominal, 0);
    assert.ok(d1Sup65.years.find((y) => y.age === 65).debt1PayoffNominal > 0);
  });

  it('supports all 5 Debt 2 payoff strategies (100% lump sums and 5% slices every X years)', () => {
    // 1. 100% at selected retirement age
    const d2Ret60 = simulateNetWorth({
      ...NET_WORTH_DEFAULTS,
      retireAge: 60,
      debt2Strategy: 'at_retirement',
    });
    assert.equal(d2Ret60.summary.debt2ClearAge, 60);
    assert.equal(d2Ret60.years.find((y) => y.age === 60).debt2Nominal, 0);

    // 2. 100% at super access age 65 (while still working to 70)
    const d2Sup65 = simulateNetWorth({
      ...NET_WORTH_DEFAULTS,
      retireAge: 70,
      debt2Strategy: 'at_super_access',
    });
    assert.equal(d2Sup65.summary.debt2ClearAge, 65);
    assert.equal(d2Sup65.years.find((y) => y.age === 65).debt2Nominal, 0);

    // 3. 5% slice every 2 yrs starting from retirement age 60
    const sRet = simulateNetWorth({
      ...NET_WORTH_DEFAULTS,
      retireAge: 60,
      debt2Strategy: 'slices_from_retirement',
      debt2SliceEveryYears: 2,
    });
    assert.deepEqual(sRet.summary.debt2PayoffAges, [60, 62, 64, 66, 68]);
    assert.equal(sRet.summary.debt2ClearAge, 68);
    assert.equal(sRet.years.find((y) => y.age === 60).debt2SlicePct, 5);

    // 4. 5% slice every 2 yrs starting from super access age 65 (working to 70)
    const sSup = simulateNetWorth({
      ...NET_WORTH_DEFAULTS,
      retireAge: 70,
      debt2Strategy: 'slices_from_super_access',
      debt2SliceEveryYears: 2,
    });
    assert.deepEqual(sSup.summary.debt2PayoffAges, [65, 67, 69, 71, 73]);
    assert.equal(sSup.summary.debt2ClearAge, 73);

    // 5. 5% slice every X yrs starting from any custom age
    const sCustom = simulateNetWorth({
      ...NET_WORTH_DEFAULTS,
      debt2Strategy: 'slices_from_custom_age',
      debt2SliceStartAge: 48,
      debt2SliceEveryYears: 3,
    });
    assert.deepEqual(sCustom.summary.debt2PayoffAges, [48, 51, 54, 57, 60]);
    assert.equal(sCustom.summary.debt2ClearAge, 60);

    // Custom start age === currentAge starts in Year 1 (Age 46)
    const sNow = simulateNetWorth({
      ...NET_WORTH_DEFAULTS,
      debt2Strategy: 'slices_from_custom_age',
      debt2SliceStartAge: 45,
      debt2SliceEveryYears: 2,
    });
    assert.equal(sNow.summary.debt2PayoffAges[0], 46);

    // Verify exact balance-sheet identity across all new strategy runs
    for (const sim of [d2Ret60, d2Sup65, sRet, sSup, sCustom, sNow]) {
      for (const y of sim.years) {
        assert.ok(
          Math.abs(y.totalAssetsNominal - y.totalDebtNominal - y.netWorthNominal) < 1e-4,
          `Nominal identity mismatch at age ${y.age}`
        );
        assert.ok(
          Math.abs(y.totalAssetsReal - y.totalDebtReal - y.netWorthReal) < 1e-4,
          `Real identity mismatch at age ${y.age}`
        );
      }
    }
  });
});
