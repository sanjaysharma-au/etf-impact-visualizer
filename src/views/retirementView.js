/**
 * Interactive Retirement Calculator View Controller for India (EPF, PPF, NPS, MF)
 * and Australia (Super 12% SG, Concessional Cap, Preservation Age 60, Age Pension).
 */

import {
  AUS_RETIREMENT_PRESETS,
  AUS_RULES,
  INDIA_RETIREMENT_PRESETS,
  INDIA_RULES,
  formatAudCompact,
  formatInrCompact,
  simulateAustraliaRetirement,
  simulateIndiaRetirement,
} from '../engine/retirement.js';
import { renderCashflowChart, renderWealthTrajectoryChart } from '../charts/retirementCharts.js';

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function createRetirementViewController({
  rootEl,
  onBack,
  onSwitchCountry,
  onHoverTooltip,
}) {
  const viewState = {
    country: 'aus', // 'india' | 'aus'
    valueMode: 'real', // 'real' | 'nominal'
    wealthScope: 'investable', // 'investable' | 'networth'
    activePreset: {
      india: INDIA_RETIREMENT_PRESETS[0].id,
      aus: AUS_RETIREMENT_PRESETS[0].id,
    },
    inputs: {
      india: { ...INDIA_RETIREMENT_PRESETS[0].inputs },
      aus: { ...AUS_RETIREMENT_PRESETS[0].inputs },
    },
  };

  let bound = false;

  const dom = {
    backBtn: rootEl.querySelector('#retireBackBtn'),
    countrySwitcher: rootEl.querySelector('#retireCountrySwitcher'),
    valueModeSwitcher: rootEl.querySelector('#retireValueModeSwitcher'),
    presetsBox: rootEl.querySelector('#retirePresets'),
    controlsPanel: rootEl.querySelector('#retireControlsPanel'),
    kpiGrid: rootEl.querySelector('#retireKpiGrid'),
    insightsBox: rootEl.querySelector('#retireInsightsBox'),
    wealthScopeSwitcher: rootEl.querySelector('#retireWealthScopeSwitcher'),
    wealthTitle: rootEl.querySelector('#retireWealthTitle'),
    wealthSub: rootEl.querySelector('#retireWealthSub'),
    wealthChart: rootEl.querySelector('#retireWealthChart'),
    cashflowTitle: rootEl.querySelector('#retireCashflowTitle'),
    cashflowSub: rootEl.querySelector('#retireCashflowSub'),
    cashflowChart: rootEl.querySelector('#retireCashflowChart'),
    tableHead: rootEl.querySelector('#retireTableHead'),
    tableBody: rootEl.querySelector('#retireTableBody'),
    tableModeBadge: rootEl.querySelector('#retireTableModeBadge'),
  };

  function getFmt() {
    return viewState.country === 'aus' ? formatAudCompact : formatInrCompact;
  }

  function numField(key, label, value, { step = 1, min = 0, max = 1e9, hint = '' } = {}) {
    return `
      <label class="retire-field">
        <span class="retire-field-label">${escapeHtml(label)}</span>
        <input
          class="text-input compact tabular"
          type="number"
          data-ret-key="${escapeHtml(key)}"
          value="${value}"
          step="${step}"
          min="${min}"
          max="${max}"
        />
        ${hint ? `<span class="retire-field-hint">${escapeHtml(hint)}</span>` : ''}
      </label>
    `;
  }

  function toggleField(key, label, checked, hint = '') {
    return `
      <label class="retire-toggle">
        <input type="checkbox" data-ret-bool="${escapeHtml(key)}" ${checked ? 'checked' : ''} />
        <span>
          <strong>${escapeHtml(label)}</strong>
          ${hint ? `<small>${escapeHtml(hint)}</small>` : ''}
        </span>
      </label>
    `;
  }

  function renderHeaderAndPresets() {
    dom.countrySwitcher.innerHTML = [
      { id: 'india', label: 'Retiring in India (₹)' },
      { id: 'aus', label: 'Retiring in Australia (A$)' },
    ]
      .map(
        (c) => `
        <button
          class="seg-btn ${viewState.country === c.id ? 'is-active' : ''}"
          data-ret-country="${c.id}"
          role="tab"
          aria-selected="${viewState.country === c.id}"
          type="button"
        >${escapeHtml(c.label)}</button>
      `
      )
      .join('');

    dom.valueModeSwitcher.innerHTML = [
      { id: 'real', label: "Today's Money (Real)" },
      { id: 'nominal', label: 'Future Nominal' },
    ]
      .map(
        (m) => `
        <button
          class="mini-tab ${viewState.valueMode === m.id ? 'is-active' : ''}"
          data-ret-mode="${m.id}"
          type="button"
          aria-pressed="${viewState.valueMode === m.id}"
        >${escapeHtml(m.label)}</button>
      `
      )
      .join('');

    const presets =
      viewState.country === 'aus' ? AUS_RETIREMENT_PRESETS : INDIA_RETIREMENT_PRESETS;
    const activeId = viewState.activePreset[viewState.country];
    dom.presetsBox.innerHTML = presets
      .map(
        (p) => `
        <button
          class="preset-btn ${p.id === activeId ? 'is-active' : ''}"
          data-ret-preset="${escapeHtml(p.id)}"
          type="button"
        >${escapeHtml(p.label)}</button>
      `
      )
      .join('');
  }

  function renderControls() {
    const inp = viewState.inputs[viewState.country];
    if (viewState.country === 'india') {
      dom.controlsPanel.innerHTML = `
        <section class="retire-section-card">
          <div class="field-label">Profile &amp; Lifestyle (India)</div>
          <div class="retire-field-grid cols-3">
            ${numField('currentAge', 'Current Age', inp.currentAge, { min: 18, max: 75 })}
            ${numField('retireAge', 'Retire Age', inp.retireAge, { min: 25, max: 80 })}
            ${numField('lifeExpectancy', 'Live To', inp.lifeExpectancy, { min: 60, max: 105 })}
          </div>
          <div class="retire-field-grid cols-2">
            ${numField('monthlyExpenseToday', 'Monthly Expense (₹)', inp.monthlyExpenseToday, { step: 5000, min: 5000 })}
            ${numField('inflationPct', 'Inflation (% p.a.)', inp.inflationPct, { step: 0.25, min: 0, max: 15 })}
            ${numField('stepUpPct', 'SIP Step-Up (% p.a.)', inp.stepUpPct, { step: 0.5, min: 0, max: 20 })}
            ${numField('postRetireReturnPct', 'Post-Retire Return (%)', inp.postRetireReturnPct, { step: 0.25, min: 0, max: 15 })}
          </div>
        </section>

        <section class="retire-section-card">
          <div class="retire-card-head">
            <span class="field-label">EPF / VPF</span>
            <span class="rule-chip">FY27: ${INDIA_RULES.epfRatePct}% · EEE</span>
          </div>
          <div class="retire-field-grid cols-2">
            ${numField('epfBalance', 'Current Balance (₹)', inp.epfBalance, { step: 50000 })}
            ${numField('epfMonthly', 'Monthly Contrib. (₹)', inp.epfMonthly, { step: 1000 })}
          </div>
          ${numField('epfRatePct', 'Interest Rate (% p.a.)', inp.epfRatePct, { step: 0.05, max: 15 })}
        </section>

        <section class="retire-section-card">
          <div class="retire-card-head">
            <span class="field-label">PPF (Public Provident Fund)</span>
            <span class="rule-chip">FY27: ${INDIA_RULES.ppfRatePct}% · ₹1.5L cap</span>
          </div>
          <div class="retire-field-grid cols-2">
            ${numField('ppfBalance', 'Current Balance (₹)', inp.ppfBalance, { step: 50000 })}
            ${numField('ppfAnnual', 'Annual Contrib. (₹)', inp.ppfAnnual, { step: 10000 })}
          </div>
          ${numField('ppfRatePct', 'Interest Rate (% p.a.)', inp.ppfRatePct, { step: 0.05, max: 12 })}
        </section>

        <section class="retire-section-card">
          <div class="retire-card-head">
            <span class="field-label">NPS Tier 1</span>
            <span class="rule-chip">60/40 @60 · 20/80 &lt;60</span>
          </div>
          <div class="retire-field-grid cols-2">
            ${numField('npsBalance', 'Current Balance (₹)', inp.npsBalance, { step: 50000 })}
            ${numField('npsMonthly', 'Monthly Contrib. (₹)', inp.npsMonthly, { step: 1000 })}
            ${numField('npsReturnPct', 'Exp. Return (% p.a.)', inp.npsReturnPct, { step: 0.25, max: 18 })}
            ${numField('npsAnnuityPct', 'Annuity Share (%)', inp.npsAnnuityPct, { step: 5, min: 40, max: 100 })}
          </div>
          ${numField('npsAnnuityYieldPct', 'Annuity Yield (% p.a.)', inp.npsAnnuityYieldPct, { step: 0.25, min: 2, max: 12, hint: 'Paid as taxable fixed nominal pension' })}
        </section>

        <section class="retire-section-card">
          <div class="retire-card-head">
            <span class="field-label">Equity Mutual Funds / SIPs</span>
            <span class="rule-chip">Flexible / Liquid</span>
          </div>
          <div class="retire-field-grid cols-2">
            ${numField('mfBalance', 'Current Balance (₹)', inp.mfBalance, { step: 100000 })}
            ${numField('mfMonthly', 'Monthly SIP (₹)', inp.mfMonthly, { step: 2500 })}
          </div>
          ${numField('mfReturnPct', 'Exp. Return (% p.a.)', inp.mfReturnPct, { step: 0.25, max: 22 })}
        </section>

        <section class="retire-section-card">
          <div class="retire-card-head">
            <span class="field-label">Home Equity &amp; Mortgage Debt</span>
            <span class="rule-chip">Tracks Pending Debt</span>
          </div>
          <div class="retire-field-grid cols-2">
            ${numField('homeValue', 'Home Value (₹)', inp.homeValue, { step: 500000 })}
            ${numField('mortgageBalance', 'Mortgage Debt (₹)', inp.mortgageBalance, { step: 250000 })}
            ${numField('mortgageRatePct', 'Interest Rate (%)', inp.mortgageRatePct, { step: 0.1, max: 20 })}
            ${numField('mortgageMonthlyEmi', 'Monthly EMI (₹)', inp.mortgageMonthlyEmi, { step: 2500 })}
          </div>
          ${numField('homeGrowthPct', 'Home Growth (% p.a.)', inp.homeGrowthPct, { step: 0.25, min: -5, max: 18 })}
          ${toggleField('payoffDebtAtRetirement', 'Pay off debt at retirement', inp.payoffDebtAtRetirement, 'Use liquid corpus to clear remaining loan balance')}
        </section>
      `;
    } else {
      dom.controlsPanel.innerHTML = `
        <section class="retire-section-card">
          <div class="field-label">Profile &amp; Lifestyle (Australia)</div>
          <div class="retire-field-grid cols-3">
            ${numField('currentAge', 'Current Age', inp.currentAge, { min: 18, max: 75 })}
            ${numField('retireAge', 'Retire Age', inp.retireAge, { min: 25, max: 80 })}
            ${numField('lifeExpectancy', 'Live To', inp.lifeExpectancy, { min: 60, max: 105 })}
          </div>
          <div class="retire-field-grid cols-2">
            ${numField('annualExpenseToday', 'Annual Expense (A$)', inp.annualExpenseToday, { step: 2500, min: 10000 })}
            ${numField('inflationPct', 'Inflation (% p.a.)', inp.inflationPct, { step: 0.2, min: 0, max: 12 })}
            ${numField('salary', 'Gross Salary (A$/yr)', inp.salary, { step: 5000 })}
            ${numField('salaryGrowthPct', 'Salary Growth (%)', inp.salaryGrowthPct, { step: 0.25, max: 15 })}
          </div>
        </section>

        <section class="retire-section-card">
          <div class="retire-card-head">
            <span class="field-label">Superannuation (FY 2026–27)</span>
            <span class="rule-chip">SG ${AUS_RULES.sgRatePct}% · Cap A$32.5k</span>
          </div>
          <div class="retire-field-grid cols-2">
            ${numField('superBalance', 'Current Super (A$)', inp.superBalance, { step: 10000 })}
            ${numField('sgRatePct', 'Employer SG (%)', inp.sgRatePct, { step: 0.5, max: 25 })}
            ${numField('salarySacrifice', 'Salary Sacrifice (A$/yr)', inp.salarySacrifice, { step: 1000 })}
            ${numField('afterTaxSuper', 'After-Tax Contrib. (A$)', inp.afterTaxSuper, { step: 1000 })}
            ${numField('superReturnPct', 'Return Today (% p.a.)', inp.superReturnPct, { step: 0.25, max: 18 })}
            ${numField('superEndReturnPct', `Return @ Age ${inp.lifeExpectancy} (%)`, inp.superEndReturnPct, { step: 0.25, max: 18 })}
          </div>
          <div id="ausSuperTaperHint" class="retire-field-hint"></div>
          <div id="ausCapMeter" class="cap-meter-box"></div>
        </section>

        <section class="retire-section-card">
          <div class="retire-card-head">
            <span class="field-label">Outside-Super / ETF Bridge</span>
            <span class="rule-chip">Pre-60 Access</span>
          </div>
          <div class="retire-field-grid cols-2">
            ${numField('outsideBalance', 'Current Balance (A$)', inp.outsideBalance, { step: 10000 })}
            ${numField('outsideContrib', 'Annual Saving (A$/yr)', inp.outsideContrib, { step: 2000 })}
            ${numField('outsideReturnPct', 'Return Today (% p.a.)', inp.outsideReturnPct, { step: 0.25, max: 18 })}
            ${numField('outsideEndReturnPct', `Return @ Age ${inp.lifeExpectancy} (%)`, inp.outsideEndReturnPct, { step: 0.25, max: 18 })}
          </div>
          <div id="ausOutsideTaperHint" class="retire-field-hint"></div>
        </section>

        <section class="retire-section-card">
          <div class="retire-card-head">
            <span class="field-label">Home Equity &amp; Mortgage Debt</span>
            <span class="rule-chip">Dual Debt + Offset</span>
          </div>
          <div class="retire-field-grid cols-2">
            ${numField('homeValue', 'Home Value (A$)', inp.homeValue, { step: 10000 })}
            ${numField('homeGrowthPct', 'Home Growth (% p.a.)', inp.homeGrowthPct, { step: 0.25, min: -5, max: 15 })}
            ${numField('mortgageBalance', 'Debt 1 · Bank Loan (A$)', inp.mortgageBalance, { step: 5000 })}
            ${numField('mortgageRatePct', 'Debt 1 Rate (% p.a.)', inp.mortgageRatePct, { step: 0.1, max: 18 })}
            ${numField('mortgageYearsRemaining', 'Years Remaining', inp.mortgageYearsRemaining, { step: 1, min: 1, max: 40 })}
            ${numField('offsetBalance', 'Offset Account (A$)', inp.offsetBalance, { step: 5000 })}
          </div>
          ${numField('sharedEquityPct', 'Debt 2 · Shared Equity (% of Home @ 0%)', inp.sharedEquityPct, { step: 1, min: 0, max: 50, hint: '0% interest loan repaid as % of property price' })}
          <div id="ausMortgageSummary" class="cap-meter-box"></div>
          ${toggleField(
            'payoffDebt2In5PctPortions',
            'Pay off Debt 2 in 5% portions',
            inp.payoffDebt2In5PctPortions,
            'Buy back 5% slices of property value (uses Outside, Super 60+, then Offset)'
          )}
          ${
            inp.payoffDebt2In5PctPortions
              ? `<div class="retire-subpanel">
                  <div class="retire-field-grid cols-3">
                    ${numField('debt2PayoffStartAge', 'Start Age', inp.debt2PayoffStartAge, { min: inp.currentAge + 1, max: inp.lifeExpectancy })}
                    ${numField('debt2PayoffEveryYears', 'Every (Yrs)', inp.debt2PayoffEveryYears, { min: 1, max: 20 })}
                    ${numField('debt2PayoffMaxPortions', 'Portions (×5%)', inp.debt2PayoffMaxPortions, { min: 1, max: 10 })}
                  </div>
                </div>`
              : ''
          }
          ${toggleField('payoffDebtAtRetirement', 'Pay off debt at retirement', inp.payoffDebtAtRetirement, 'Clears Debt 1 (offset/super/outside) then Debt 2')}
        </section>

        <section class="retire-section-card">
          <div class="retire-card-head">
            <span class="field-label">Centrelink Age Pension</span>
            <span class="rule-chip">Age ${AUS_RULES.agePensionAge}+ Assets Test</span>
          </div>
          <div class="retire-toggle-list">
            ${toggleField('includeAgePension', 'Include Age Pension Estimate', inp.includeAgePension, 'FY 2026–27 assets test taper ($3/fn per $1k)')}
            ${toggleField('isCouple', 'Couple (combined)', inp.isCouple, 'Max A$45.5k/yr couple vs A$30.2k/yr single')}
            ${toggleField('isHomeowner', 'Homeowner', inp.isHomeowner, 'Primary home exempt from assets test')}
          </div>
        </section>
      `;
    }

    // Bind input listeners cleanly inside the controls panel
    dom.controlsPanel.querySelectorAll('[data-ret-key]').forEach((input) => {
      input.addEventListener('input', () => {
        const key = input.getAttribute('data-ret-key');
        const val = Number(input.value);
        if (Number.isFinite(val)) {
          viewState.inputs[viewState.country][key] = val;
          viewState.activePreset[viewState.country] = null;
          dom.presetsBox.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('is-active'));
          updateOutputs();
        }
      });
    });

    dom.controlsPanel.querySelectorAll('[data-ret-bool]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const key = cb.getAttribute('data-ret-bool');
        viewState.inputs[viewState.country][key] = cb.checked;
        viewState.activePreset[viewState.country] = null;
        dom.presetsBox.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('is-active'));
        if (key === 'payoffDebt2In5PctPortions') {
          renderControls();
        }
        updateOutputs();
      });
    });
  }

  function updateOutputs() {
    const isAus = viewState.country === 'aus';
    const isNominal = viewState.valueMode === 'nominal';
    const fmt = getFmt();
    const result = isAus
      ? simulateAustraliaRetirement(viewState.inputs.aus)
      : simulateIndiaRetirement(viewState.inputs.india);
    const { years, summary, inputs } = result;
    const retireYears = years.filter((y) => y.phase !== 'Accumulate');
    const modeLabel = isNominal ? 'Future Nominal' : "Today's Money (Real)";

    // Scope switcher for Wealth chart (Investable + Debt vs Incl. Home Equity)
    dom.wealthScopeSwitcher.innerHTML = [
      { id: 'investable', label: 'Investable + Debt' },
      { id: 'networth', label: 'Incl. Home Equity' },
    ]
      .map(
        (sc) => `
        <button
          class="mini-tab ${viewState.wealthScope === sc.id ? 'is-active' : ''}"
          data-ret-scope="${sc.id}"
          type="button"
          aria-pressed="${viewState.wealthScope === sc.id}"
        >${escapeHtml(sc.label)}</button>
      `
      )
      .join('');

    // KPI Cards
    const corpusDisplay = isNominal
      ? summary.corpusAtRetirementNominal
      : summary.corpusAtRetirementReal;
    const netWorthDisplay = isNominal
      ? summary.netWorthAtRetirementNominal
      : summary.netWorthAtRetirementReal;
    const debtAtRetireDisplay = isNominal
      ? summary.debtAtRetirementNominal
      : summary.debtAtRetirementReal;
    const homeEquityAtRetireDisplay = isNominal
      ? summary.homeEquityAtRetirementNominal
      : summary.homeEquityAtRetirementReal;

    const corpusSub = `Net worth incl. home: ${fmt(netWorthDisplay)}`;

    const longevityVal = summary.survivesToLifeExpectancy
      ? `Funded to ${inputs.lifeExpectancy}`
      : isAus && summary.bridgeShortfallBefore60 > 0
        ? 'Bridge Shortfall'
        : `Runs out @ ${summary.depletionAge}`;
    const longevityTone = summary.survivesToLifeExpectancy ? 'pos' : 'neg';
    const longevitySub = summary.survivesToLifeExpectancy
      ? `Final legacy: ${fmt(isNominal ? summary.finalCorpusNominal : summary.finalCorpusReal)}`
      : isAus && summary.bridgeShortfallBefore60 > 0
        ? `Pre-60 gap: ${fmt(summary.bridgeShortfallBefore60)} (real)`
        : `Increase savings or adjust retire age`;

    const debtTone = summary.isDebtFreeByRetirement ? 'pos' : 'neg';
    const debtStatusVal = summary.isDebtFreeByRetirement
      ? `${fmt(0)}`
      : `${fmt(debtAtRetireDisplay)}`;
    const debtSub =
      isAus && summary.debt2AtRetirementReal > 1
        ? `D1: ${fmt(isNominal ? summary.debt1AtRetirementNominal : summary.debt1AtRetirementReal)} · D2: ${fmt(isNominal ? summary.debt2AtRetirementNominal : summary.debt2AtRetirementReal)}`
        : summary.debtFreeAge !== null
          ? `Debt-free @ age ${summary.debtFreeAge} · Eq: ${fmt(homeEquityAtRetireDisplay)}`
          : `Still owing at ${inputs.lifeExpectancy} · Eq: ${fmt(homeEquityAtRetireDisplay)}`;

    dom.kpiGrid.innerHTML = `
      <article class="kpi-card">
        <div class="kpi-label">Investable Corpus @ ${inputs.retireAge} (${isNominal ? 'Nom.' : 'Real'})</div>
        <div class="kpi-value tabular">${escapeHtml(fmt(corpusDisplay))}</div>
        <div class="kpi-sub tabular">${escapeHtml(corpusSub)}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Longevity Status</div>
        <div class="kpi-value tabular ${longevityTone}">${escapeHtml(longevityVal)}</div>
        <div class="kpi-sub tabular">${escapeHtml(longevitySub)}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Debt Pending @ Age ${inputs.retireAge}</div>
        <div class="kpi-value tabular ${debtTone}">${escapeHtml(debtStatusVal)}</div>
        <div class="kpi-sub tabular">${escapeHtml(debtSub)}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Est. Sustainable Monthly (Real)</div>
        <div class="kpi-value tabular">${escapeHtml(fmt(summary.sustainableMonthlyReal))}</div>
        <div class="kpi-sub tabular">${
          isAus
            ? `4% rule · 1st-yr exp: ${fmt(inputs.annualExpenseToday)}`
            : `3.5% SWR + NPS · 1st-yr exp: ${fmt(inputs.monthlyExpenseToday * 12)}`
        }</div>
      </article>
    `;

    const debt2BuybackSummary =
      isAus && summary.debt2PortionsPaid > 0
        ? ` (${summary.debt2PortionsPaid}×5% paid at ages ${summary.debt2PayoffEvents.map((e) => e.age).join(', ')})`
        : '';

    const debtInsightCard = isAus
      ? summary.isDebtFreeByRetirement
        ? {
            cls: 'is-ok',
            title:
              summary.debt1FreeAge !== null && inputs.mortgageBalance > 0
                ? `Debt-Free Before Retirement (Age ${summary.debtFreeAge ?? summary.debt1FreeAge})`
                : 'Debt-Free Into Retirement',
            body: `Zero pending debt and ${fmt(homeEquityAtRetireDisplay)} home equity. Offset saved ~${fmt(summary.totalOffsetInterestSaved)} interest.${debt2BuybackSummary}`,
          }
        : {
            cls: 'is-warn',
            title: `Pending Debt @ ${inputs.retireAge}: ${fmt(debtAtRetireDisplay)}`,
            body: `Debt 1 (Bank): ${fmt(isNominal ? summary.debt1AtRetirementNominal : summary.debt1AtRetirementReal)} (free @ ${summary.debt1FreeAge ?? '—'}, offset saved ~${fmt(summary.totalOffsetInterestSaved)}). Debt 2 (${inputs.sharedEquityPct}% @ 0%): ${fmt(isNominal ? summary.debt2AtRetirementNominal : summary.debt2AtRetirementReal)}${debt2BuybackSummary}.`,
          }
      : summary.isDebtFreeByRetirement
        ? {
            cls: 'is-ok',
            title:
              summary.debtFreeAge !== null && inputs.mortgageBalance > 0
                ? `Mortgage Cleared Before Retirement (Age ${summary.debtFreeAge})`
                : 'Debt-Free Into Retirement',
            body: `Entering retirement with zero mortgage debt and ${fmt(homeEquityAtRetireDisplay)} home equity (${isNominal ? 'nominal' : 'today\'s money'}).`,
          }
        : {
            cls: 'is-warn',
            title: `Pending Debt at Retirement: ${fmt(debtAtRetireDisplay)}`,
            body: inputs.payoffDebtAtRetirement
              ? `Lump-sum payoff enabled: remaining debt cleared from liquid corpus at retirement (free @ age ${summary.debtFreeAge ?? '—'}).`
              : `Mortgage repayments continue into retirement until ${summary.debtFreeAge !== null ? `age ${summary.debtFreeAge}` : `past age ${inputs.lifeExpectancy}`} — factored into cash-flow chart.`,
          };

    // Country-Specific Insights & Statutory Checks
    if (isAus) {
      for (const key of ['superEndReturnPct', 'outsideEndReturnPct']) {
        const inpEl = dom.controlsPanel.querySelector(`[data-ret-key="${key}"]`);
        const lblEl = inpEl?.closest('.retire-field')?.querySelector('.retire-field-label');
        if (lblEl) lblEl.textContent = `Return @ Age ${inputs.lifeExpectancy} (%)`;
      }
      const superHint = dom.controlsPanel.querySelector('#ausSuperTaperHint');
      if (superHint) {
        superHint.textContent = `Tapers linearly ${inputs.superReturnPct}% → ${inputs.superEndReturnPct}% (Age ${inputs.currentAge}–${inputs.lifeExpectancy}) · 15% tax on concessional contrib.`;
      }
      const outsideHint = dom.controlsPanel.querySelector('#ausOutsideTaperHint');
      if (outsideHint) {
        outsideHint.textContent = `Tapers linearly ${inputs.outsideReturnPct}% → ${inputs.outsideEndReturnPct}% (Age ${inputs.currentAge}–${inputs.lifeExpectancy}) · used first pre-60.`;
      }

      const mortBox = dom.controlsPanel.querySelector('#ausMortgageSummary');
      if (mortBox) {
        const d2Today = inputs.homeValue * (inputs.sharedEquityPct / 100);
        const buybackCost = isNominal
          ? summary.debt2TotalBuybackNominal
          : summary.debt2TotalBuybackReal;
        const buybackLine = inputs.payoffDebt2In5PctPortions
          ? `<div class="retire-field-hint tabular">${
              summary.debt2PortionsPaid > 0
                ? `5% buybacks: <strong>${summary.debt2PortionsPaid}/${inputs.debt2PayoffMaxPortions} paid</strong> (Ages ${summary.debt2PayoffEvents.map((e) => e.age).join(', ')} · Total ${fmt(buybackCost)})`
                : '5% buybacks: <strong>0 paid</strong> — insufficient liquid funds'
            }</div>`
          : '';
        mortBox.innerHTML = `
          <div class="cap-meter-top tabular">
            <span>Debt 1 P&amp;I (${inputs.mortgageYearsRemaining} yrs)</span>
            <strong>${fmt(summary.scheduledAnnualPayment)}/yr (${fmt(summary.scheduledAnnualPayment / 12)}/mo)</strong>
          </div>
          <div class="retire-field-hint tabular">
            Debt 2 today: <strong>${fmt(d2Today)}</strong> (${inputs.sharedEquityPct}% @ 0%) · Offset saves ~<strong>${fmt(summary.totalOffsetInterestSaved)}</strong>
          </div>
          ${buybackLine}
        `;
      }

      const capUsedPct = Math.min(100, (summary.concessionalTotal / AUS_RULES.concessionalCap) * 100);
      const capBox = dom.controlsPanel.querySelector('#ausCapMeter');
      if (capBox) {
        capBox.innerHTML = `
          <div class="cap-meter-top tabular">
            <span>Concessional Cap Used</span>
            <strong class="${summary.overConcessionalCap ? 'neg' : 'pos'}">${fmt(summary.concessionalTotal)} / A$32.5k</strong>
          </div>
          <div class="rank-bar-track">
            <div class="rank-bar-fill" style="width:${capUsedPct.toFixed(1)}%; background:${summary.overConcessionalCap ? '#dc2626' : '#059669'}"></div>
          </div>
          <div class="retire-field-hint">${
            summary.overConcessionalCap
              ? `Exceeds FY 2026–27 cap by ${fmt(Math.abs(summary.concessionalHeadroom))} — excess taxed at marginal rate.`
              : `${fmt(summary.concessionalHeadroom)} remaining headroom for salary sacrifice.`
          }</div>
        `;
      }

      const bridgeCard = summary.needsBridge
        ? summary.bridgeShortfallBefore60 > 0
          ? {
              cls: 'is-warn',
              title: `Preservation Age 60 Bridge Gap`,
              body: `Retiring at ${inputs.retireAge} requires ${summary.bridgeYears} yrs outside Super. Current bridge leaves a ${fmt(summary.bridgeShortfallBefore60)} real shortfall before 60.`,
            }
          : {
              cls: 'is-ok',
              title: `Pre-60 Bridge Funded (${summary.bridgeYears} yrs)`,
              body: `Outside-super balance covers ages ${inputs.retireAge}–59 while Super remains locked until Preservation Age 60.`,
            }
        : {
            cls: 'is-ok',
            title: `Super Accessible at Retirement`,
            body: `Retiring at age ${inputs.retireAge} meets Preservation Age 60 — tax-free pension phase applies.`,
          };

      const capCard = summary.overConcessionalCap
        ? {
            cls: 'is-warn',
            title: 'Over A$32,500 Concessional Cap',
            body: `SG + salary sacrifice is ${fmt(summary.concessionalTotal)}/yr. Consider shifting ${fmt(Math.abs(summary.concessionalHeadroom))} to after-tax super or outside ETFs.`,
          }
        : {
            cls: 'is-info',
            title: 'Concessional Cap Headroom',
            body: `Using ${fmt(summary.concessionalTotal)} of A$32,500/yr cap (${fmt(summary.concessionalHeadroom)} unused before carry-forward rules).`,
          };

      const agePensionInfo = {
        enabled: inputs.includeAgePension,
        ...summary.agePensionBounds,
        isCouple: inputs.isCouple,
        isHomeowner: inputs.isHomeowner,
        startAge: summary.agePensionStartAge,
      };
      const pensionMilestoneAge = summary.agePensionStartAge ?? AUS_RULES.agePensionAge;

      const pensionCard = inputs.includeAgePension
        ? {
            cls: 'is-info',
            title: 'Age Pension Estimate (Age 67+)',
            body:
              summary.agePensionStartAge !== null
                ? `Kicks in at age ${summary.agePensionStartAge} (${fmt(summary.agePensionStartAmountReal)}/yr real) once assessable assets drop below ${fmt(summary.agePensionBounds.cutoffThreshold)}; peaks at ${fmt(summary.peakAgePensionReal)}/yr (full ≤ ${fmt(summary.agePensionBounds.fullThreshold)}).`
                : `Assets remain above FY27 cut-off (${fmt(summary.agePensionBounds.cutoffThreshold)}) — self-funded.`,
          }
        : {
            cls: 'is-info',
            title: 'Self-Funded Mode',
            body: 'Centrelink Age Pension excluded. Toggle on in sidebar to model assets-tested support from age 67.',
          };

      dom.insightsBox.innerHTML = [bridgeCard, debtInsightCard, capCard, pensionCard]
        .map(
          (c) => `
          <div class="insight-card ${c.cls}">
            <div class="insight-title">${escapeHtml(c.title)}</div>
            <div class="insight-body">${escapeHtml(c.body)}</div>
          </div>
        `
        )
        .join('');

      const includeEquity = viewState.wealthScope === 'networth';
      dom.wealthTitle.textContent = `Australia Retirement Wealth (${modeLabel})`;
      dom.wealthSub.textContent = includeEquity
        ? `Superannuation, Outside-Super & Home Equity vs Pending Mortgage Debt · Age ${inputs.currentAge} to ${inputs.lifeExpectancy}`
        : `Superannuation (12% SG) & Outside-Super vs Pending Mortgage Debt · Age ${inputs.currentAge} to ${inputs.lifeExpectancy}`;
      renderWealthTrajectoryChart(dom.wealthChart, {
        years,
        buckets: [
          { key: 'super', label: 'Superannuation', color: '#2563eb' },
          { key: 'outside', label: 'Outside Super / ETFs', color: '#059669' },
          { key: 'offset', label: 'Offset Cash', color: '#0891b2' },
          ...(includeEquity ? [{ key: 'homeEquity', label: 'Home Equity', color: '#d97706' }] : []),
        ],
        totalKey: includeEquity ? 'netWorth' : 'total',
        debtLine: { key: 'debt', label: 'Pending Debt (D1 + D2)', color: '#dc2626' },
        valueMode: viewState.valueMode,
        milestones: [
          { age: inputs.retireAge, label: `Retire ${inputs.retireAge}`, color: '#0f172a' },
          ...(summary.debt1FreeAge !== null && summary.debt1FreeAge > inputs.currentAge
            ? [
                {
                  age: summary.debt1FreeAge,
                  label:
                    inputs.sharedEquityPct > 0 && summary.debt1FreeAge === summary.debt2FreeAge
                      ? `Debt Free ${summary.debt1FreeAge}`
                      : `D1 Free ${summary.debt1FreeAge}`,
                  color: '#dc2626',
                },
              ]
            : []),
          ...(inputs.sharedEquityPct > 0 &&
          summary.debt2FreeAge !== null &&
          summary.debt2FreeAge > inputs.currentAge &&
          summary.debt2FreeAge !== summary.debt1FreeAge
            ? [{ age: summary.debt2FreeAge, label: `D2 Free ${summary.debt2FreeAge}`, color: '#059669' }]
            : []),
          ...(inputs.retireAge < AUS_RULES.preservationAge
            ? [{ age: AUS_RULES.preservationAge, label: 'Super 60', color: '#7c3aed' }]
            : []),
          ...(inputs.includeAgePension
            ? [{ age: pensionMilestoneAge, label: `Pension ${pensionMilestoneAge}`, color: '#d97706' }]
            : []),
        ],
        agePensionInfo,
        formatMoney: fmt,
        onHoverTooltip,
      });

      dom.cashflowTitle.textContent = `Annual Retirement Income Mix (${modeLabel})`;
      dom.cashflowSub.textContent = 'Age Pension, Super & outside-super drawdown vs Living Expense + Pending Mortgage';
      renderCashflowChart(dom.cashflowChart, {
        retireYears,
        sources: [
          { key: 'agePension', label: 'Age Pension', color: '#d97706' },
          { key: 'outsideDraw', label: 'Outside Super Draw', color: '#059669' },
          { key: 'superDraw', label: 'Super Drawdown', color: '#2563eb' },
          { key: 'shortfall', label: 'Shortfall', color: '#dc2626' },
        ],
        outflowKey: 'totalOutflow',
        valueMode: viewState.valueMode,
        agePensionInfo,
        formatMoney: fmt,
        onHoverTooltip,
      });

      dom.tableHead.innerHTML = `
        <tr>
          <th>Age</th>
          <th>Phase</th>
          <th class="num">Super</th>
          <th class="num">Outside</th>
          <th class="num">Offset</th>
          <th class="num">Debt 1</th>
          <th class="num">Debt 2</th>
          <th class="num">Home Eq.</th>
          <th class="num">Net Worth</th>
          <th class="num">Outflow</th>
          <th class="num">Pension</th>
        </tr>
      `;
      const sfx = isNominal ? 'Nominal' : 'Real';
      dom.tableBody.innerHTML = years
        .map(
          (r) => `
          <tr class="${r.age === inputs.retireAge ? 'is-selected' : ''}">
            <td class="tabular"><strong>${r.age}</strong></td>
            <td><span class="phase-pill is-${r.phase.toLowerCase()}">${escapeHtml(r.phase)}</span></td>
            <td class="num tabular">${escapeHtml(fmt(r[`super${sfx}`]))}</td>
            <td class="num tabular">${escapeHtml(fmt(r[`outside${sfx}`]))}</td>
            <td class="num tabular">${escapeHtml(fmt(r[`offset${sfx}`]))}</td>
            <td class="num tabular ${r[`debt1${sfx}`] > 1 ? 'neg' : 'pos'}">${escapeHtml(fmt(r[`debt1${sfx}`]))}</td>
            <td class="num tabular ${r[`debt2${sfx}`] > 1 ? 'neg' : 'pos'}">${escapeHtml(fmt(r[`debt2${sfx}`]))}${
              r.debt2PortionPaidNominal > 1
                ? `<span class="debt2-chip">−${Number(r.debt2PortionSharePct || 0).toFixed(0)}%</span>`
                : ''
            }</td>
            <td class="num tabular">${escapeHtml(fmt(r[`homeEquity${sfx}`]))}</td>
            <td class="num tabular"><strong>${escapeHtml(fmt(r[`netWorth${sfx}`]))}</strong></td>
            <td class="num tabular ${r[`shortfall${sfx}`] > 1 ? 'neg' : ''}">${
              r.phase === 'Accumulate' ? '—' : escapeHtml(fmt(r[`totalOutflow${sfx}`]))
            }</td>
            <td class="num tabular">${r[`agePension${sfx}`] > 0 ? escapeHtml(fmt(r[`agePension${sfx}`])) : '—'}</td>
          </tr>
        `
        )
        .join('');
    } else {
      // India insights
      const npsCard = summary.annuityFloorApplied
        ? {
            cls: 'is-warn',
            title: `Pre-60 NPS Rule Applied (80% Annuity)`,
            body: `Retiring before age 60 requires locking at least 80% of NPS into an annuity (20% lump sum). Est. pension: ${fmt(summary.npsMonthlyPensionReal)}/mo (today's ₹).`,
          }
        : {
            cls: 'is-info',
            title: `NPS Split (${100 - summary.effectiveNpsAnnuityPct}% / ${summary.effectiveNpsAnnuityPct}%)`,
            body: `Locked annuity corpus: ${fmt(summary.npsAnnuityCorpusReal)} (real) generating fixed ${fmt(summary.npsMonthlyPensionNominal)}/mo nominal pension.`,
          };

      const ppfCard = summary.overPpfCap
        ? {
            cls: 'is-warn',
            title: 'PPF Above ₹1.5L Annual Cap',
            body: `Statutory PPF limit is ₹1.5L/year. Amounts above ₹1.5L do not earn PPF interest or 80C deductions.`,
          }
        : {
            cls: 'is-ok',
            title: 'PPF & EPF Tax Efficiency (EEE)',
            body: `Approx. ${summary.eeeTaxFreeSharePct.toFixed(1)}% of your retirement corpus (EPF + PPF + NPS lump sum) is projected tax-exempt on exit.`,
          };

      const inflCard = {
        cls: 'is-info',
        title: `India Inflation Reality (${inputs.inflationPct}% p.a.)`,
        body: `₹${Math.round(inputs.monthlyExpenseToday / 1000)}k/mo today grows to ${fmt(summary.firstYearExpenseNominal / 12)}/mo at age ${inputs.retireAge}.`,
      };

      dom.insightsBox.innerHTML = [npsCard, debtInsightCard, ppfCard, inflCard]
        .map(
          (c) => `
          <div class="insight-card ${c.cls}">
            <div class="insight-title">${escapeHtml(c.title)}</div>
            <div class="insight-body">${escapeHtml(c.body)}</div>
          </div>
        `
        )
        .join('');

      const includeEquity = viewState.wealthScope === 'networth';
      dom.wealthTitle.textContent = `India Retirement Wealth (${modeLabel})`;
      dom.wealthSub.textContent = includeEquity
        ? `EPF, PPF, NPS, Equity MF & Home Equity vs Pending Mortgage Debt · Age ${inputs.currentAge} to ${inputs.lifeExpectancy}`
        : `EPF, PPF, NPS Tier 1 & Equity Mutual Funds vs Pending Mortgage Debt · Age ${inputs.currentAge} to ${inputs.lifeExpectancy}`;
      renderWealthTrajectoryChart(dom.wealthChart, {
        years,
        buckets: [
          { key: 'epf', label: 'EPF / VPF', color: '#2563eb' },
          { key: 'ppf', label: 'PPF', color: '#0891b2' },
          { key: 'nps', label: 'NPS Tier 1', color: '#7c3aed' },
          { key: 'mf', label: 'Equity MF / SIP', color: '#059669' },
          ...(includeEquity ? [{ key: 'homeEquity', label: 'Home Equity', color: '#d97706' }] : []),
        ],
        totalKey: includeEquity ? 'netWorth' : 'total',
        debtLine: { key: 'debt', label: 'Pending Mortgage Debt', color: '#dc2626' },
        valueMode: viewState.valueMode,
        milestones: [
          { age: inputs.retireAge, label: `Retire ${inputs.retireAge}`, color: '#0f172a' },
          ...(summary.debtFreeAge !== null && summary.debtFreeAge > inputs.currentAge
            ? [{ age: summary.debtFreeAge, label: `Debt-Free ${summary.debtFreeAge}`, color: '#dc2626' }]
            : []),
          ...(inputs.retireAge < 60
            ? [{ age: 60, label: 'NPS 60 Rule', color: '#7c3aed' }]
            : []),
        ],
        formatMoney: fmt,
        onHoverTooltip,
      });

      dom.cashflowTitle.textContent = `Annual Retirement Income Mix (${modeLabel})`;
      dom.cashflowSub.textContent = 'NPS annuity pension & portfolio drawdown vs Living Expense + Pending EMI';
      renderCashflowChart(dom.cashflowChart, {
        retireYears,
        sources: [
          { key: 'pension', label: 'NPS Annuity Pension', color: '#7c3aed' },
          { key: 'portfolioDraw', label: 'Portfolio Drawdown', color: '#059669' },
          { key: 'shortfall', label: 'Shortfall', color: '#dc2626' },
        ],
        outflowKey: 'totalOutflow',
        valueMode: viewState.valueMode,
        formatMoney: fmt,
        onHoverTooltip,
      });

      dom.tableHead.innerHTML = `
        <tr>
          <th>Age</th>
          <th>Phase</th>
          <th class="num">EPF/PPF</th>
          <th class="num">NPS</th>
          <th class="num">Equity MF</th>
          <th class="num">Debt</th>
          <th class="num">Home Eq.</th>
          <th class="num">Net Worth</th>
          <th class="num">Outflow</th>
        </tr>
      `;
      const sfx = isNominal ? 'Nominal' : 'Real';
      dom.tableBody.innerHTML = years
        .map(
          (r) => `
          <tr class="${r.age === inputs.retireAge ? 'is-selected' : ''}">
            <td class="tabular"><strong>${r.age}</strong></td>
            <td><span class="phase-pill is-${r.phase.toLowerCase()}">${escapeHtml(r.phase)}</span></td>
            <td class="num tabular">${escapeHtml(fmt(r[`epf${sfx}`] + r[`ppf${sfx}`]))}</td>
            <td class="num tabular">${escapeHtml(fmt(r[`nps${sfx}`]))}</td>
            <td class="num tabular">${escapeHtml(fmt(r[`mf${sfx}`]))}</td>
            <td class="num tabular ${r[`debt${sfx}`] > 1 ? 'neg' : 'pos'}">${escapeHtml(fmt(r[`debt${sfx}`]))}</td>
            <td class="num tabular">${escapeHtml(fmt(r[`homeEquity${sfx}`]))}</td>
            <td class="num tabular"><strong>${escapeHtml(fmt(r[`netWorth${sfx}`]))}</strong></td>
            <td class="num tabular ${r[`shortfall${sfx}`] > 1 ? 'neg' : ''}">${
              r.phase === 'Accumulate' ? '—' : escapeHtml(fmt(r[`totalOutflow${sfx}`]))
            }</td>
          </tr>
        `
        )
        .join('');
    }

    dom.tableModeBadge.textContent = modeLabel;
  }

  function open(country = 'aus') {
    viewState.country = country === 'india' ? 'india' : 'aus';
    renderHeaderAndPresets();
    renderControls();
    updateOutputs();
  }

  function bindEvents() {
    if (bound) return;
    bound = true;

    dom.backBtn.addEventListener('click', () => onBack?.());

    dom.countrySwitcher.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-ret-country]');
      if (!btn) return;
      const next = btn.getAttribute('data-ret-country');
      if (next && next !== viewState.country) {
        onSwitchCountry?.(next);
      }
    });

    dom.valueModeSwitcher.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-ret-mode]');
      if (!btn) return;
      const next = btn.getAttribute('data-ret-mode');
      if (next && next !== viewState.valueMode) {
        viewState.valueMode = next;
        renderHeaderAndPresets();
        updateOutputs();
      }
    });

    dom.wealthScopeSwitcher.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-ret-scope]');
      if (!btn) return;
      const next = btn.getAttribute('data-ret-scope');
      if (next && next !== viewState.wealthScope) {
        viewState.wealthScope = next;
        updateOutputs();
      }
    });

    dom.presetsBox.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-ret-preset]');
      if (!btn) return;
      const pid = btn.getAttribute('data-ret-preset');
      const presets =
        viewState.country === 'aus' ? AUS_RETIREMENT_PRESETS : INDIA_RETIREMENT_PRESETS;
      const found = presets.find((p) => p.id === pid);
      if (!found) return;
      viewState.activePreset[viewState.country] = pid;
      viewState.inputs[viewState.country] = { ...found.inputs };
      renderHeaderAndPresets();
      renderControls();
      updateOutputs();
    });
  }

  function getExportContext() {
    return {
      country: viewState.country,
      valueMode: viewState.valueMode,
      wealthScope: viewState.wealthScope,
      inputs: { ...viewState.inputs[viewState.country] },
    };
  }

  bindEvents();

  return {
    open,
    render: updateOutputs,
    getCountry: () => viewState.country,
    getExportContext,
  };
}
