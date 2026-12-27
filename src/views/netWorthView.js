/**
 * Annual Net Worth Calculator View Controller (#/networth).
 * Models year-by-year net worth with flexible retirement age (55–75),
 * calculated savings from salary & expenses, dual property debt, and 5.5-year loan.
 */

import { AUS_RULES } from '../engine/retirement.js';
import {
  NET_WORTH_DEFAULTS,
  NET_WORTH_PRESETS,
  SUPER_ACCESS_AGE,
  calcOtherLoanInitialBalance,
  compareRetirementAges,
  formatAudCompact,
  simulateNetWorth,
} from '../engine/netWorth.js';
import { renderAnnualCashflowChart, renderNetWorthChart } from '../charts/netWorthCharts.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtExactAud(val) {
  const n = Math.round(Number(val) || 0);
  const sign = n < 0 ? '−' : '';
  return `${sign}A$${Math.abs(n).toLocaleString('en-AU')}`;
}

export function createNetWorthViewController({ rootEl, onBack, onHoverTooltip }) {
  const viewState = {
    valueMode: 'nominal', // 'nominal' | 'real' — defaults to Actual Dollars so inflation increases are visible directly
    activePresetId: NET_WORTH_PRESETS[0].id,
    inputs: { ...NET_WORTH_DEFAULTS },
  };

  let bound = false;

  const dom = {
    backBtn: rootEl.querySelector('#nwBackBtn'),
    valueModeSwitcher: rootEl.querySelector('#nwValueModeSwitcher'),
    presetsBox: rootEl.querySelector('#nwPresets'),
    retireSlider: rootEl.querySelector('#nwRetireSlider'),
    retireAgeBadge: rootEl.querySelector('#nwRetireAgeBadge'),
    retireChips: rootEl.querySelector('#nwRetireChips'),
    controlsPanel: rootEl.querySelector('#nwControlsPanel'),
    kpiGrid: rootEl.querySelector('#nwKpiGrid'),
    insightsBox: rootEl.querySelector('#nwInsightsBox'),
    trajectoryTitle: rootEl.querySelector('#nwTrajectoryTitle'),
    trajectorySub: rootEl.querySelector('#nwTrajectorySub'),
    trajectoryChart: rootEl.querySelector('#nwTrajectoryChart'),
    cashflowSub: rootEl.querySelector('#nwCashflowSub'),
    cashflowChart: rootEl.querySelector('#nwCashflowChart'),
    flexBody: rootEl.querySelector('#nwFlexRetireBody'),
    tableModeBadge: rootEl.querySelector('#nwTableModeBadge'),
    tableHead: rootEl.querySelector('#nwTableHead'),
    tableBody: rootEl.querySelector('#nwTableBody'),
  };

  function numField(key, label, value, { step = 1, min = 0, max = 1e9, hint = '' } = {}) {
    return `
      <label class="retire-field">
        <span class="retire-field-label">${escapeHtml(label)}</span>
        <input
          class="text-input compact tabular"
          type="number"
          data-nw-key="${escapeHtml(key)}"
          value="${value}"
          step="${step}"
          min="${min}"
          max="${max}"
        />
        ${hint ? `<span class="retire-field-hint">${escapeHtml(hint)}</span>` : ''}
      </label>
    `;
  }

  function renderTopBars() {
    dom.valueModeSwitcher.innerHTML = [
      { id: 'nominal', label: 'Actual Dollars (Nominal)' },
      { id: 'real', label: "Today's Money (Real)" },
    ]
      .map(
        (m) => `
        <button
          class="mini-tab ${viewState.valueMode === m.id ? 'is-active' : ''}"
          data-nw-mode="${m.id}"
          type="button"
          aria-pressed="${viewState.valueMode === m.id}"
        >${escapeHtml(m.label)}</button>
      `
      )
      .join('');

    dom.presetsBox.innerHTML = NET_WORTH_PRESETS.map(
      (p) => `
      <button
        class="preset-btn ${viewState.activePresetId === p.id ? 'is-active' : ''}"
        data-nw-preset="${escapeHtml(p.id)}"
        type="button"
      >${escapeHtml(p.label)}</button>
    `
    ).join('');

    const ra = viewState.inputs.retireAge;
    if (dom.retireSlider) dom.retireSlider.value = String(Math.max(55, Math.min(75, ra)));
    if (dom.retireAgeBadge) dom.retireAgeBadge.textContent = `Age ${ra}`;
    if (dom.retireChips) {
      dom.retireChips.innerHTML = [55, 60, 65, 70, 75]
        .map(
          (age) => `
          <button
            class="mini-tab ${ra === age ? 'is-active' : ''}"
            data-nw-retire-chip="${age}"
            type="button"
          >${age}</button>
        `
        )
        .join('');
    }
  }

  function renderControls() {
    const inp = viewState.inputs;
    const otherStart = calcOtherLoanInitialBalance({
      weeklyPayment: inp.otherLoanWeekly,
      yearsRemaining: inp.otherLoanYearsRemaining,
      annualRatePct: inp.otherLoanRatePct,
    });

    dom.controlsPanel.innerHTML = `
      <section class="retire-section-card">
        <div class="retire-card-head">
          <span class="field-label">Age &amp; Flexible Retirement</span>
          <span class="rule-chip">Retire 55–75</span>
        </div>
        <div class="retire-field-grid cols-3">
          ${numField('currentAge', 'Current Age', inp.currentAge, { min: 18, max: 80 })}
          ${numField('retireAge', 'Retire Age', inp.retireAge, { min: 55, max: 75 })}
          ${numField('projectToAge', 'Project To', inp.projectToAge, { min: 75, max: 105 })}
        </div>
      </section>

      <section class="retire-section-card">
        <div class="retire-card-head">
          <span class="field-label">Income, Tax &amp; Super</span>
          <span class="rule-chip">SG ${inp.sgRatePct}% · Cap A$32.5k</span>
        </div>
        <div class="retire-field-grid cols-2">
          ${numField('salary', 'Gross Salary (A$/yr)', inp.salary, { step: 5000 })}
          ${numField('salaryGrowthPct', 'Salary Growth (%/yr)', inp.salaryGrowthPct, { step: 0.25, max: 15 })}
          ${numField('sgRatePct', 'Mandatory SG (%)', inp.sgRatePct, { step: 0.5, max: 25 })}
          ${numField('salarySacrifice', 'Salary Sacrifice (A$/yr)', inp.salarySacrifice, { step: 500 })}
          ${numField('superBalance', 'Current Super (A$)', inp.superBalance, { step: 5000 })}
          ${numField('superReturnPct', 'Super Return Today (%/yr)', inp.superReturnPct, { step: 0.25, max: 18 })}
          ${numField('superEndReturnPct', `Super @ Age ${inp.projectToAge} (%/yr)`, inp.superEndReturnPct, { step: 0.25, max: 18 })}
        </div>
        <div id="nwSuperTaperHint" class="retire-field-hint" style="margin-top:4px;"></div>
        <div id="nwCapMeter" class="cap-meter-box"></div>
      </section>

      <section class="retire-section-card">
        <div class="retire-card-head">
          <span class="field-label">Expenses, Repayments &amp; Savings</span>
          <span id="nwSavingsModeChip" class="rule-chip">Auto-Calculated</span>
        </div>
        <div class="retire-field-grid cols-2">
          <label class="retire-field">
            <span class="retire-field-label">Living Expenses (A$/mo)</span>
            <input
              class="text-input compact tabular"
              type="number"
              data-nw-key="monthlyExpenses"
              value="${inp.monthlyExpenses}"
              step="100"
              min="0"
              max="1000000000"
            />
            <span id="nwExpenseInflHint" class="retire-field-hint"></span>
          </label>
          ${numField('homeRepaymentWeekly', 'Home Repay (A$/wk)', inp.homeRepaymentWeekly, { step: 10 })}
          ${numField('otherLoanWeekly', 'Other Loan (A$/wk)', inp.otherLoanWeekly, { step: 5 })}
          ${numField('otherLoanYearsRemaining', 'Other Yrs Left', inp.otherLoanYearsRemaining, { step: 0.5, max: 40, hint: `Implied bal: ${formatAudCompact(otherStart)}` })}
          ${numField('otherLoanRatePct', 'Other Loan Rate (%)', inp.otherLoanRatePct, { step: 0.25, max: 25 })}
          ${numField('inflationPct', 'Inflation (%/yr)', inp.inflationPct, { step: 0.2, max: 12 })}
          ${numField('investBalance', 'Start Savings (A$)', inp.investBalance, { step: 5000 })}
          ${numField('offsetBalance', 'Start Offset (A$)', inp.offsetBalance, { step: 5000, hint: `Reduces Debt 1 interest (${inp.debt1RatePct}%) & shortens loan term` })}
          ${numField('investReturnPct', 'Outside Return Today (%/yr)', inp.investReturnPct, { step: 0.25, max: 18 })}
          ${numField('investEndReturnPct', `Outside @ Age ${inp.projectToAge} (%/yr)`, inp.investEndReturnPct, { step: 0.25, max: 18 })}
        </div>
        <div id="nwInvestTaperHint" class="retire-field-hint" style="margin-top:4px;"></div>
        <label class="retire-field" style="margin-top:8px;">
          <span class="retire-field-label">Annual Savings Override (A$/yr)</span>
          <input
            class="text-input compact tabular"
            type="number"
            data-nw-opt-key="annualSavingsOverride"
            value="${inp.annualSavingsOverride ?? ''}"
            placeholder="Auto"
            step="1000"
            min="-500000"
            max="5000000"
          />
          <span id="nwSavingsOverrideHint" class="retire-field-hint"></span>
        </label>
        <label class="retire-field" style="margin-top:8px;">
          <span class="retire-field-label">Annual Savings Routing</span>
          <select class="select-input compact nw-select" data-nw-select="surplusStrategy">
            <option value="invest_all" ${inp.surplusStrategy === 'invest_all' ? 'selected' : ''}>100% of Annual Savings → Savings (Offset separate)</option>
            <option value="offset_then_invest" ${inp.surplusStrategy === 'offset_then_invest' ? 'selected' : ''}>Fill Offset First, then Savings</option>
            <option value="split_50_50" ${inp.surplusStrategy === 'split_50_50' ? 'selected' : ''}>Split 50% Offset / 50% Savings</option>
          </select>
        </label>
      </section>

      <section class="retire-section-card">
        <div class="retire-card-head">
          <span class="field-label">House &amp; Dual Debt</span>
          <span class="rule-chip">${inp.debtTermYears}-Yr Term</span>
        </div>
        <div class="retire-field-grid cols-2">
          ${numField('homeValue', 'House Value (A$)', inp.homeValue, { step: 10000 })}
          ${numField('homeGrowthPct', 'House Growth (%/yr)', inp.homeGrowthPct, { step: 0.25, min: -5, max: 15 })}
          ${numField('debt1Balance', 'Debt 1 · Bank Loan (A$)', inp.debt1Balance, { step: 5000 })}
          ${numField('debt1RatePct', 'Debt 1 Rate (%/yr)', inp.debt1RatePct, { step: 0.1, max: 20 })}
          ${numField('debt2SharePct', 'Debt 2 · Shared Equity (%)', inp.debt2SharePct, { step: 1, max: 60, hint: `0% interest · ${formatAudCompact(inp.homeValue * (inp.debt2SharePct / 100))} today` })}
          ${numField('debtTermYears', 'Term Remaining (Yrs)', inp.debtTermYears, { step: 1, min: 1, max: 45 })}
        </div>
        <label class="retire-field" style="margin-top:8px;">
          <span class="retire-field-label">Debt 1 Payoff Strategy</span>
          <select class="select-input compact nw-select" data-nw-select="debt1Strategy">
            <option value="at_term" ${inp.debt1Strategy === 'at_term' ? 'selected' : ''}>Normal Repayments (by ${inp.debtTermYears}-Yr Term · Age ${inp.currentAge + inp.debtTermYears})</option>
            <option value="at_retirement" ${inp.debt1Strategy === 'at_retirement' ? 'selected' : ''}>Pay Off 100% at Selected Retirement Age (${inp.retireAge})</option>
            <option value="at_super_access" ${inp.debt1Strategy === 'at_super_access' ? 'selected' : ''}>Pay Off 100% at Super Access Age (${SUPER_ACCESS_AGE})</option>
          </select>
        </label>
        <label class="retire-field" style="margin-top:8px;">
          <span class="retire-field-label">Debt 2 Payoff Strategy</span>
          <select class="select-input compact nw-select" data-nw-select="debt2Strategy">
            <option value="at_term" ${inp.debt2Strategy === 'at_term' ? 'selected' : ''}>Pay 100% at ${inp.debtTermYears}-Yr Term (Age ${inp.currentAge + inp.debtTermYears})</option>
            <option value="at_retirement" ${inp.debt2Strategy === 'at_retirement' ? 'selected' : ''}>Pay 100% at Selected Retirement Age (${inp.retireAge})</option>
            <option value="at_super_access" ${inp.debt2Strategy === 'at_super_access' ? 'selected' : ''}>Pay 100% at Super Access Age (${SUPER_ACCESS_AGE})</option>
            <option value="slices_from_retirement" ${inp.debt2Strategy === 'slices_from_retirement' ? 'selected' : ''}>5% Slice Every ${inp.debt2SliceEveryYears} Yr${inp.debt2SliceEveryYears === 1 ? '' : 's'} from Retirement Age (${inp.retireAge})</option>
            <option value="slices_from_super_access" ${inp.debt2Strategy === 'slices_from_super_access' ? 'selected' : ''}>5% Slice Every ${inp.debt2SliceEveryYears} Yr${inp.debt2SliceEveryYears === 1 ? '' : 's'} from Super Access Age (${SUPER_ACCESS_AGE})</option>
            <option value="slices_from_custom_age" ${inp.debt2Strategy === 'slices_from_custom_age' ? 'selected' : ''}>5% Slice Every ${inp.debt2SliceEveryYears} Yr${inp.debt2SliceEveryYears === 1 ? '' : 's'} from Age ${inp.debt2SliceStartAge} (Any Age)</option>
          </select>
        </label>
        ${
          inp.debt2Strategy.startsWith('slices_')
            ? `<div class="retire-field-grid ${inp.debt2Strategy === 'slices_from_custom_age' ? 'cols-2' : ''}" style="margin-top:8px;">
                 ${numField('debt2SliceEveryYears', 'Slice Every (Yrs)', inp.debt2SliceEveryYears, { step: 1, min: 1, max: 15 })}
                 ${
                   inp.debt2Strategy === 'slices_from_custom_age'
                     ? numField('debt2SliceStartAge', 'Start Age (Any Age)', inp.debt2SliceStartAge, { step: 1, min: inp.currentAge, max: inp.projectToAge })
                     : ''
                 }
               </div>`
            : ''
        }
        <div id="nwDebt2ScheduleHint" class="retire-field-hint" style="margin-top:4px;"></div>
      </section>
    `;

    dom.controlsPanel.querySelectorAll('[data-nw-key]').forEach((input) => {
      input.addEventListener('input', () => {
        const key = input.getAttribute('data-nw-key');
        const val = Number(input.value);
        if (!Number.isFinite(val)) return;
        viewState.inputs[key] = val;
        viewState.activePresetId = null;
        if (key === 'retireAge') {
          if (viewState.inputs.projectToAge < val + 5) {
            viewState.inputs.projectToAge = Math.max(75, val + 5);
          }
          renderTopBars();
        }
        updateOutputs();
      });
    });

    dom.controlsPanel.querySelectorAll('[data-nw-opt-key]').forEach((input) => {
      input.addEventListener('input', () => {
        const key = input.getAttribute('data-nw-opt-key');
        const raw = input.value.trim();
        if (raw === '') {
          viewState.inputs[key] = null;
        } else {
          const val = Number(raw);
          if (!Number.isFinite(val)) return;
          viewState.inputs[key] = val;
        }
        viewState.activePresetId = null;
        updateOutputs();
      });
    });

    dom.controlsPanel.querySelectorAll('[data-nw-select]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const key = sel.getAttribute('data-nw-select');
        viewState.inputs[key] = sel.value;
        viewState.activePresetId = null;
        renderTopBars();
        renderControls();
        updateOutputs();
      });
    });
  }

  function updateOutputs() {
    const isNominal = viewState.valueMode === 'nominal';
    const suffix = isNominal ? 'Nominal' : 'Real';
    const modeLabel = isNominal ? 'Actual Dollars (Nominal)' : "Today's Money (Real)";
    const sim = simulateNetWorth(viewState.inputs);
    const { years, summary, inputs } = sim;
    const y1 = summary.year1;

    // Dynamic taper labels & hints
    const superEndLbl = dom.controlsPanel
      .querySelector('[data-nw-key="superEndReturnPct"]')
      ?.closest('.retire-field')
      ?.querySelector('.retire-field-label');
    if (superEndLbl) superEndLbl.textContent = `Super @ Age ${inputs.projectToAge} (%/yr)`;
    const investEndLbl = dom.controlsPanel
      .querySelector('[data-nw-key="investEndReturnPct"]')
      ?.closest('.retire-field')
      ?.querySelector('.retire-field-label');
    if (investEndLbl) investEndLbl.textContent = `Outside @ Age ${inputs.projectToAge} (%/yr)`;
    const nwSuperHint = dom.controlsPanel.querySelector('#nwSuperTaperHint');
    if (nwSuperHint) {
      nwSuperHint.textContent = `Tapers linearly ${inputs.superReturnPct}% → ${inputs.superEndReturnPct}% (Age ${inputs.currentAge}–${inputs.projectToAge})`;
    }
    const nwInvestHint = dom.controlsPanel.querySelector('#nwInvestTaperHint');
    if (nwInvestHint) {
      nwInvestHint.textContent = `Outside savings tapers linearly ${inputs.investReturnPct}% → ${inputs.investEndReturnPct}% (Age ${inputs.currentAge}–${inputs.projectToAge})`;
    }

    // Dynamic Debt 1 & Debt 2 option labels and schedule hint (without losing focus)
    const termEndAge = inputs.currentAge + inputs.debtTermYears;
    const yrPlural = inputs.debt2SliceEveryYears === 1 ? '' : 's';
    const d1Sel = dom.controlsPanel.querySelector('[data-nw-select="debt1Strategy"]');
    if (d1Sel) {
      const d1Labels = {
        at_term: `Normal Repayments (by ${inputs.debtTermYears}-Yr Term · Age ${termEndAge})`,
        at_retirement: `Pay Off 100% at Selected Retirement Age (${inputs.retireAge})`,
        at_super_access: `Pay Off 100% at Super Access Age (${SUPER_ACCESS_AGE})`,
      };
      Array.from(d1Sel.options).forEach((opt) => {
        if (d1Labels[opt.value]) opt.textContent = d1Labels[opt.value];
      });
    }
    const d2Sel = dom.controlsPanel.querySelector('[data-nw-select="debt2Strategy"]');
    if (d2Sel) {
      const d2Labels = {
        at_term: `Pay 100% at ${inputs.debtTermYears}-Yr Term (Age ${termEndAge})`,
        at_retirement: `Pay 100% at Selected Retirement Age (${inputs.retireAge})`,
        at_super_access: `Pay 100% at Super Access Age (${SUPER_ACCESS_AGE})`,
        slices_from_retirement: `5% Slice Every ${inputs.debt2SliceEveryYears} Yr${yrPlural} from Retirement Age (${inputs.retireAge})`,
        slices_from_super_access: `5% Slice Every ${inputs.debt2SliceEveryYears} Yr${yrPlural} from Super Access Age (${SUPER_ACCESS_AGE})`,
        slices_from_custom_age: `5% Slice Every ${inputs.debt2SliceEveryYears} Yr${yrPlural} from Age ${inputs.debt2SliceStartAge} (Any Age)`,
      };
      Array.from(d2Sel.options).forEach((opt) => {
        if (d2Labels[opt.value]) opt.textContent = d2Labels[opt.value];
      });
    }
    const d2Hint = dom.controlsPanel.querySelector('#nwDebt2ScheduleHint');
    if (d2Hint) {
      const ages = summary.debt2PayoffAges || [];
      if (inputs.debt2SharePct <= 0.001) {
        d2Hint.textContent = 'No Debt 2 shared equity balance.';
      } else if (inputs.debt2Strategy.startsWith('slices_') && ages.length > 0) {
        d2Hint.textContent = `Debt 2 buyback ages: ${ages.join(', ')}${summary.debt2ClearAge ? ` · Cleared @ Age ${summary.debt2ClearAge}` : ''}`;
      } else if (summary.debt2ClearAge) {
        d2Hint.textContent = `Debt 2 100% payoff @ Age ${summary.debt2ClearAge}`;
      } else {
        d2Hint.textContent = `Debt 2 remains pending beyond Age ${inputs.projectToAge}.`;
      }
    }

    // Live concessional cap meter
    const capMeter = dom.controlsPanel.querySelector('#nwCapMeter');
    if (capMeter && y1) {
      const capPct = Math.min(100, (y1.concessionalTotal / AUS_RULES.concessionalCap) * 100);
      capMeter.innerHTML = `
        <div class="cap-meter-head">
          <span>Concessional Total (SG + Sacrifice)</span>
          <strong class="tabular ${y1.overConcessionalCap ? 'neg' : 'pos'}">${formatAudCompact(y1.concessionalTotal)} / ${formatAudCompact(AUS_RULES.concessionalCap)}</strong>
        </div>
        <div class="cap-meter-track">
          <div class="cap-meter-fill ${y1.overConcessionalCap ? 'is-over' : ''}" style="width:${capPct.toFixed(1)}%"></div>
        </div>
        <div class="cap-meter-foot tabular">
          ${
            y1.overConcessionalCap
              ? `Exceeds FY 2026–27 cap by ${formatAudCompact(Math.abs(y1.concessionalHeadroom))}`
              : `${formatAudCompact(y1.concessionalHeadroom)} headroom left · Net added after 15% tax: ${formatAudCompact(y1.concessionalTotal * 0.85)}/yr`
          }
        </div>
      `;
    }

    // KPI Cards
    const nwRetire = isNominal ? summary.netWorthAtRetireNominal : summary.netWorthAtRetireReal;
    const debtFreeText = summary.debtFreeAge ? `Age ${summary.debtFreeAge}` : `>${inputs.projectToAge}`;
    const debtFreeSub = [
      summary.otherLoanClearAge ? `Other: ${summary.otherLoanClearAge}` : null,
      summary.debt1ClearAge ? `Debt 1: ${summary.debt1ClearAge}` : null,
      summary.debt2ClearAge ? `Debt 2: ${summary.debt2ClearAge}` : null,
    ]
      .filter(Boolean)
      .join(' · ');

    const isOverridden = Boolean(y1?.isSavingsOverridden);
    const modeChip = dom.controlsPanel.querySelector('#nwSavingsModeChip');
    if (modeChip) {
      modeChip.textContent = isOverridden ? 'Manual Override' : 'Auto-Calculated';
    }
    const ovHint = dom.controlsPanel.querySelector('#nwSavingsOverrideHint');
    if (ovHint && y1) {
      ovHint.textContent = isOverridden
        ? `Manual override active (auto would be ${fmtExactAud(y1.autoCalculatedSavings)}/yr) · Clear to use auto`
        : `Leave blank to auto-calculate (${fmtExactAud(y1.autoCalculatedSavings)}/yr in Yr 1)`;
    }

    dom.kpiGrid.innerHTML = `
      <article class="kpi-card">
        <div class="kpi-label">Starting Net Worth (Age ${inputs.currentAge})</div>
        <div class="kpi-value tabular">${escapeHtml(formatAudCompact(summary.startingNetWorth))}</div>
        <div class="kpi-sub tabular">Assets ${escapeHtml(formatAudCompact(summary.startingAssets))} − Debt ${escapeHtml(formatAudCompact(summary.startingDebt))}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Net Worth at Retire (Age ${inputs.retireAge})</div>
        <div class="kpi-value tabular pos">${escapeHtml(formatAudCompact(nwRetire))}</div>
        <div class="kpi-sub tabular">${escapeHtml(modeLabel)} · Age ${summary.age75RefAge}: ${escapeHtml(formatAudCompact(isNominal ? summary.netWorthAt75Nominal : summary.netWorthAt75Real))}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">${isOverridden ? 'Year-1 Annual Savings (Override)' : 'Year-1 Calculated Savings'}</div>
        <div class="kpi-value tabular ${y1 && y1.calculatedSavings >= 0 ? 'pos' : 'neg'}">${y1 ? escapeHtml(formatAudCompact(y1.calculatedSavings)) : '—'}/yr</div>
        <div class="kpi-sub tabular">${y1 ? `${escapeHtml(fmtExactAud(y1.calculatedSavings / 12))}/mo · +${escapeHtml(formatAudCompact(y1.concessionalTotal * 0.85))} super` : ''}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Completely Debt-Free</div>
        <div class="kpi-value tabular">${escapeHtml(debtFreeText)}</div>
        <div class="kpi-sub tabular">${escapeHtml(debtFreeSub || 'Within term')}</div>
      </article>
    `;

    // Cash-Flow Formula & Insights Strip
    const bridgeHtml =
      inputs.retireAge < AUS_RULES.preservationAge && summary.bridgeShortfallYears > 0
        ? `<div class="retire-insight-card is-warn">
             <strong>Pre-60 Super Lock-In Warning</strong>
             <span>Retiring at Age ${inputs.retireAge} leaves ${summary.bridgeShortfallYears} shortfall year(s) before Preservation Age 60.</span>
           </div>`
        : summary.totalOffsetInterestNominal > 1000
          ? `<div class="retire-insight-card is-ok">
               <strong>Offset Shortens Loan Term</strong>
               <span>Offset reduces Debt 1 interest at ${inputs.debt1RatePct}% (saving ~${escapeHtml(formatAudCompact(summary.totalOffsetInterestNominal))} total${summary.debt1ClearAge ? ` · Debt 1 cleared @ Age ${summary.debt1ClearAge}` : ''}). Offset balance itself stays cash.</span>
             </div>`
          : `<div class="retire-insight-card is-ok">
               <strong>Debt-Free Plan on Track</strong>
               <span>All debts cleared by ${escapeHtml(debtFreeText)}. Peak Net Worth: ${escapeHtml(formatAudCompact(summary.peakNetWorthReal))} (Age ${summary.peakNetWorthAge}, real).</span>
             </div>`;

    dom.insightsBox.innerHTML = `
      <div class="retire-insight-card nw-formula-banner">
        <strong>${isOverridden ? 'Annual Savings Override Active (Salary Formula Shown for Reference)' : 'Year-1 Savings Formula (Salary → Take-Home → Savings)'}</strong>
        <span class="tabular">
          Gross ${escapeHtml(fmtExactAud(y1?.grossSalary))}
          − Sac ${escapeHtml(fmtExactAud(y1?.salarySacrifice))}
          − Tax/Med ${escapeHtml(fmtExactAud(y1?.totalTax))}
          = Net ${escapeHtml(fmtExactAud(y1?.netTakeHome))}
          − Exp ${escapeHtml(fmtExactAud(y1?.livingExpenses))}
          − Home ${escapeHtml(fmtExactAud(y1?.debt1Payment))}
          − Other ${escapeHtml(fmtExactAud(y1?.otherLoanPayment))}
          = <strong>${escapeHtml(fmtExactAud(y1?.autoCalculatedSavings))}/yr</strong>${
            isOverridden
              ? ` · <strong>Using Override: ${escapeHtml(fmtExactAud(y1?.calculatedSavings))}/yr</strong>`
              : ''
          }
        </span>
      </div>
      ${bridgeHtml}
    `;

    // Milestones for Net Worth chart
    const milestones = [];
    if (summary.otherLoanClearAge && summary.otherLoanClearAge > inputs.currentAge) {
      milestones.push({ age: summary.otherLoanClearAge, label: 'Other Paid', color: '#f59e0b' });
    }
    if (summary.debt1ClearAge && summary.debt1ClearAge > inputs.currentAge) {
      milestones.push({ age: summary.debt1ClearAge, label: 'Debt 1 Paid', color: '#0891b2' });
    }
    milestones.push({ age: inputs.retireAge, label: `Retire ${inputs.retireAge}`, color: '#059669' });
    if (inputs.retireAge < 60) {
      milestones.push({ age: 60, label: 'Super 60', color: '#7c3aed' });
    }
    const termAge = inputs.currentAge + inputs.debtTermYears;
    if (termAge !== inputs.retireAge && termAge <= inputs.projectToAge) {
      milestones.push({ age: termAge, label: `${inputs.debtTermYears}Y Term`, color: '#dc2626' });
    }

    dom.trajectoryTitle.textContent = `Annual Net Worth Trajectory (${modeLabel})`;
    dom.trajectorySub.textContent = `Age ${inputs.currentAge} → ${inputs.projectToAge} · Super (${inputs.superReturnPct}%→${inputs.superEndReturnPct}%), Outside (${inputs.investReturnPct}%→${inputs.investEndReturnPct}%) & Offset (reduces Debt 1 interest & term)`;
    renderNetWorthChart(dom.trajectoryChart, {
      years,
      valueMode: viewState.valueMode,
      milestones,
      formatMoney: formatAudCompact,
      onHoverTooltip,
    });

    // Live inflation hint on Living Expenses
    const expHint = dom.controlsPanel.querySelector('#nwExpenseInflHint');
    if (expHint) {
      expHint.textContent = `Grows +${inputs.inflationPct}%/yr with inflation (${formatAudCompact(summary.livingExpensesAtRetireNominal)}/yr at Age ${inputs.retireAge} nom.)`;
    }

    dom.cashflowSub.textContent = `Living expenses compound +${inputs.inflationPct}%/yr with inflation (${formatAudCompact(inputs.monthlyExpenses * 12)}/yr now → ${formatAudCompact(summary.livingExpensesAtRetireNominal)}/yr at Age ${inputs.retireAge} nominal) · Showing ${modeLabel}`;
    renderAnnualCashflowChart(dom.cashflowChart, {
      years,
      valueMode: viewState.valueMode,
      formatMoney: formatAudCompact,
      onHoverTooltip,
    });

    // Flexible Retirement Age Comparison (55–75)
    const flexRows = compareRetirementAges(viewState.inputs, [55, 60, 65, 70, 75]);
    dom.flexBody.innerHTML = flexRows
      .map((r) => {
        const isCurrent = r.retireAge === inputs.retireAge;
        const nwR = isNominal ? r.netWorthAtRetireNominal : r.netWorthAtRetireReal;
        const nw75 = isNominal ? r.netWorthAt75Nominal : r.netWorthAt75Real;
        return `
          <tr class="is-clickable ${isCurrent ? 'is-selected' : ''}" data-nw-flex-age="${r.retireAge}">
            <td><strong>Age ${r.retireAge}</strong>${isCurrent ? ' <span class="primary-pill">Selected</span>' : ''}</td>
            <td class="num tabular">${r.retireAge - inputs.currentAge} yrs</td>
            <td class="num tabular"><strong>${escapeHtml(formatAudCompact(nwR))}</strong></td>
            <td class="num tabular">${escapeHtml(formatAudCompact(isNominal ? r.superAtRetireNominal : r.superAtRetireReal))}</td>
            <td class="num tabular">${escapeHtml(formatAudCompact(nw75))}</td>
            <td class="num tabular">${r.debtFreeAge ? `Age ${r.debtFreeAge}` : `>${inputs.projectToAge}`}</td>
            <td class="num tabular ${r.bridgeShortfallYears > 0 ? 'neg' : 'pos'}">${r.bridgeShortfallYears > 0 ? `${r.bridgeShortfallYears} yr gap` : 'OK'}</td>
          </tr>
        `;
      })
      .join('');

    dom.flexBody.querySelectorAll('[data-nw-flex-age]').forEach((tr) => {
      tr.addEventListener('click', () => {
        const nextAge = Number(tr.getAttribute('data-nw-flex-age'));
        viewState.inputs.retireAge = nextAge;
        if (viewState.inputs.projectToAge < nextAge + 5) {
          viewState.inputs.projectToAge = Math.max(75, nextAge + 5);
        }
        viewState.activePresetId = null;
        renderTopBars();
        renderControls();
        updateOutputs();
      });
    });

    // Full Year-by-Year Net Worth Table
    dom.tableModeBadge.textContent = modeLabel;
    dom.tableHead.innerHTML = `
      <tr>
        <th>Age / Year</th>
        <th>Phase</th>
        <th class="num">Living Exp.</th>
        <th class="num">Annual Savings</th>
        <th class="num">House</th>
        <th class="num">Super</th>
        <th class="num">Savings</th>
        <th class="num">Offset</th>
        <th class="num">Debt 1</th>
        <th class="num">Debt 2</th>
        <th class="num">Other Loan</th>
        <th class="num">Total Assets</th>
        <th class="num">Total Debt</th>
        <th class="num">Net Worth</th>
        <th class="num">YoY Δ</th>
      </tr>
    `;

    dom.tableBody.innerHTML = years
      .map((y) => {
        const isRetire = y.age === inputs.retireAge;
        const expDisplay =
          y.phase === 'Start'
            ? '—'
            : formatAudCompact(y[`livingExpenses${suffix}`]);
        const showNomExpSub = !isNominal && y.yearIndex > 1;
        const expTitle = showNomExpSub
          ? ` title="Nominal inflated: ${escapeHtml(fmtExactAud(y.livingExpensesNominal))}/yr (+${inputs.inflationPct}%/yr)"`
          : '';
        const expCellHtml = showNomExpSub
          ? `${escapeHtml(expDisplay)} <div class="muted-cell" style="font-size:10px;">(${escapeHtml(formatAudCompact(y.livingExpensesNominal))} nom)</div>`
          : escapeHtml(expDisplay);
        const cashVal =
          y.phase === 'Start'
            ? '—'
            : y.phase === 'Working'
              ? formatAudCompact(y[`calculatedSavings${suffix}`])
              : `−${formatAudCompact(y[`drawdown${suffix}`])}`;
        const yoy = y[`yoyNetWorth${suffix}`];
        const yoyText =
          y.yearIndex === 0
            ? '—'
            : `${yoy >= 0 ? '+' : ''}${formatAudCompact(yoy)}`;
        return `
          <tr class="${isRetire ? 'is-selected' : ''}">
            <td class="tabular"><strong>${y.age}</strong> <span class="muted-cell">(${y.year})</span></td>
            <td><span class="phase-pill ${y.phase === 'Retired' ? 'is-retire' : ''}">${escapeHtml(y.phase)}</span></td>
            <td class="num tabular"${expTitle}>${expCellHtml}</td>
            <td class="num tabular ${y.phase === 'Working' && y[`calculatedSavings${suffix}`] >= 0 ? 'pos' : ''}">${escapeHtml(cashVal)}</td>
            <td class="num tabular">${escapeHtml(formatAudCompact(y[`homeValue${suffix}`]))}</td>
            <td class="num tabular">${escapeHtml(formatAudCompact(y[`super${suffix}`]))}</td>
            <td class="num tabular">${escapeHtml(formatAudCompact(y[`investments${suffix}`]))}</td>
            <td class="num tabular">${escapeHtml(formatAudCompact(y[`offset${suffix}`]))}</td>
            <td class="num tabular">${escapeHtml(formatAudCompact(y[`debt1${suffix}`]))}</td>
            <td class="num tabular">${escapeHtml(formatAudCompact(y[`debt2${suffix}`]))}</td>
            <td class="num tabular">${escapeHtml(formatAudCompact(y[`otherLoan${suffix}`]))}</td>
            <td class="num tabular">${escapeHtml(formatAudCompact(y[`totalAssets${suffix}`]))}</td>
            <td class="num tabular neg">${escapeHtml(formatAudCompact(y[`totalDebt${suffix}`]))}</td>
            <td class="num tabular"><strong>${escapeHtml(formatAudCompact(y[`netWorth${suffix}`]))}</strong></td>
            <td class="num tabular ${y.yearIndex === 0 ? 'muted-cell' : yoy >= 0 ? 'pos' : 'neg'}">${escapeHtml(yoyText)}</td>
          </tr>
        `;
      })
      .join('');
  }

  function open() {
    renderTopBars();
    renderControls();
    updateOutputs();
  }

  function getExportContext() {
    return {
      valueMode: viewState.valueMode,
      inputs: { ...viewState.inputs },
    };
  }

  function bindEvents() {
    if (bound) return;
    bound = true;

    dom.backBtn?.addEventListener('click', () => onBack?.());

    dom.valueModeSwitcher?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-nw-mode]');
      if (!btn) return;
      const next = btn.getAttribute('data-nw-mode');
      if (next && next !== viewState.valueMode) {
        viewState.valueMode = next;
        renderTopBars();
        updateOutputs();
      }
    });

    dom.presetsBox?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-nw-preset]');
      if (!btn) return;
      const pid = btn.getAttribute('data-nw-preset');
      const found = NET_WORTH_PRESETS.find((p) => p.id === pid);
      if (!found) return;
      viewState.activePresetId = pid;
      viewState.inputs = { ...found.inputs };
      renderTopBars();
      renderControls();
      updateOutputs();
    });

    dom.retireSlider?.addEventListener('input', () => {
      const nextAge = Number(dom.retireSlider.value);
      if (!Number.isFinite(nextAge)) return;
      viewState.inputs.retireAge = nextAge;
      if (viewState.inputs.projectToAge < nextAge + 5) {
        viewState.inputs.projectToAge = Math.max(75, nextAge + 5);
      }
      viewState.activePresetId = null;
      renderTopBars();
      const ageIn = dom.controlsPanel.querySelector('[data-nw-key="retireAge"]');
      if (ageIn) ageIn.value = String(nextAge);
      updateOutputs();
    });

    dom.retireChips?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-nw-retire-chip]');
      if (!btn) return;
      const nextAge = Number(btn.getAttribute('data-nw-retire-chip'));
      if (!Number.isFinite(nextAge)) return;
      viewState.inputs.retireAge = nextAge;
      if (viewState.inputs.projectToAge < nextAge + 5) {
        viewState.inputs.projectToAge = Math.max(75, nextAge + 5);
      }
      viewState.activePresetId = null;
      renderTopBars();
      renderControls();
      updateOutputs();
    });
  }

  bindEvents();

  return {
    open,
    render: updateOutputs,
    getExportContext,
  };
}
