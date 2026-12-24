# ETF Impact Visualizer

An interactive, zero-dependency web app that visualizes how much an **ETF or equity index** moves when a single constituent stock — or a custom basket of stocks — changes in price.

## Supported Funds & Indices

| Ticker | Name | Constituents | Baseline (Dec 17, 2026) | Unit |
| :--- | :--- | :---: | :---: | :---: |
| **NIFTY 50** | NIFTY 50 Index | 50 | 25,660.25 | Points (pts) |
| **INCO** | Columbia India Consumer ETF (NYSE Arca) | 29* | $65.31 | USD |

Use the **NIFTY 50 / INCO** switcher in the top bar to switch between funds at any time. Edits, selected stocks, and active scenarios are preserved independently per fund.

## Features

- **Single-Stock Sensitivity Mode**: Pick any constituent, adjust its change by **% or ₹ price**, and immediately see the projected ETF/index level, delta (in points or USD), percentage delta, and updated post-move weight.
- **Interactive Sensitivity Curve**: Plot fund impact across a full price-change sweep (`-10%` to `+10%`, auto-expanding up to `±20%`) and overlay any second stock (e.g. `HDFCBANK` vs `RELIANCE` or `ETERNAL` vs `TITAN`) to compare slopes visually.
- **Reverse Target Calculator**: Enter a desired fund move (e.g. `+100 pts` on NIFTY 50 or `+$1.00` on INCO) to see the exact `%` and `₹` move required in the selected stock.
- **Multi-Stock Scenario Mode**: Combine moves across multiple stocks, apply one-click fund-specific presets (e.g. *Banks Rally*, *IT Selloff*, *Autos Rally*, *Digital Consumer*), or shock an entire sector at once, with a diverging contribution chart and live heatmap treemap.
- **Weight Map & Explorer**: Switch between a squarified weight/impact **Treemap**, **Sensitivity Ranking**, **Sector Breakdown**, and a searchable, sortable **All Stocks Table**.
- **Stock, ETF & Index Detail & Cross-Currency Performance Comparison**: Click any stock (from the Weight Map, Sensitivity Rank, All Stocks Table, selected stock card, or Scenario active movers) or click **Compare NIFTY 50 →** / **Compare INCO →** in the top bar to open its dedicated page (`#/stock/<SYMBOL>` or `#/etf/<SYMBOL>`). Powered by live historical closing prices and FX rates fetched from Yahoo Finance via `/api/history` (15-minute server cache, with automatic modeled fallback when offline). Compare ETFs side-by-side (`INCO`, `INDA`, `EPI`, `SPY`, `QQQ` in USD; `VAS`, `IIND`, `NDQ` in AUD; `NIFTYBEES` in INR), stocks (all NIFTY 50 & INCO constituents plus global benchmarks like `AAPL`, `MSFT`, `NVDA`, `JPM`, `CBA`, `BHP`), and major indexes (`S&P 500`, `NIFTY 50`, `NASDAQ 100`, `ASX 200`). Starts with **Raw (Native)** numbers first, with one-click currency switching to **USD ($)**, **AUD (A$)**, or **INR (₹)** that converts every compared asset's price series date-by-date using historical FX rates and breaks down native return vs. FX effect.
- **Multi-Country Macro & Market Indicators Dashboards (`#/india`, `#/us`, `#/aus`)**: Use the **MACRO: India | US | AUS** switcher in the top bar to view live market pulses (Yahoo Finance via `/api/macro?country=india|us|aus`), benchmark P/E & EPS valuation bands, fiscal/tax collections & revenue composition, monthly Goods + Services exports with **Positive & Negative Export Drivers**, and country-specific **High-Frequency Indicators**:
  - **India (`#/india`)**: 12 HFIs including GDP, IIP, Mfg/Svcs PMI, UPI Value, CPI vs RBI Repo, FX Reserves, **Passenger Vehicle Sales**, **Electric Car (E4W) Sales**, **Gold & Jewellery Demand**, **Peak Power Demand**, **Domestic Air Passengers**, and **Non-Food Bank Credit**.
  - **United States (`#/us`)**: 9 HFIs including GDP (SAAR), Unemployment & Payrolls, Core PCE vs Fed Funds Rate, ISM Mfg/Services PMI, Retail Sales, 30Y Mortgage Rate, Initial Jobless Claims, Hyperscaler AI Capex Growth, and UMich Consumer Sentiment.
  - **Australia (`#/aus`)**: 9 HFIs including GDP, Headline CPI vs RBA Cash Rate (`4.85%`), Unemployment, CoreLogic Home Values, Auction Clearance Rates, Retail Turnover, NAB Business Confidence/Conditions, Dwelling Approvals, and Wage Price Index.
- **Retirement Calculator — India & Australia (`#/retirement/aus`, `#/retirement/india`)**: Click **Retirement** in the top bar to model accumulation through drawdown in **Today's Money (Real)** or **Future Nominal**, including **Home Equity & Mortgage Debt** (tracking pending debt into retirement, debt-free age, ongoing repayments, optional lump-sum payoff at retirement, and `Investable + Debt` vs `Incl. Home Equity` chart views):
  - **Australia** (defaults to Couple, single income `A$150k`, extra super `A$14k/yr`, current super `A$140k`, age `45`, home `A$720k`, Debt 1 `A$425k @ 6.7%` / 28 yrs, Debt 2 `20%` shared equity @ `0%`, offset `A$30k`): **Superannuation** (`12%` SG, `A$32,500` concessional cap meter, 15% contributions tax, tax-free pension phase at 60), **Outside-Super / ETF Bridge** (enforces Preservation Age 60 lock-in), **Dual-Debt Home Equity + Offset**, and **Centrelink Age Pension** (FY 2026–27 assets test taper from age 67; primary home exempt).
  - **India**: **EPF / VPF** (`8.25%` default, EEE), **PPF** (`7.10%`, `₹1.5L/yr` cap alert), **NPS Tier 1** (`60/40` split at 60, mandatory `20/80` annuity floor before 60), and **Equity Mutual Funds / SIPs** with annual step-up.
- **Custom Data Support**: Edit the baseline level directly in the header, edit individual weights/reference prices inline, or import/export CSV files (`Symbol,Weight,Price`).

## Index / ETF Math

For a constituent stock $i$ with portfolio weight $w_i$ moving by $r_i = \Delta p_i / 100$:

$$\Delta I = I_0 \times \frac{w_i}{\sum w} \times r_i$$

For USD-denominated ETFs holding INR-listed equities (like **INCO**), simulations hold the USD/INR exchange rate constant.

## Quick Start

Requires Node.js 18+.

```bash
npm run dev
```

Then open `http://127.0.0.1:4173` in your browser.

To run the unit tests for the datasets, formatters, impact math, and CSV parser:

```bash
npm test
```

## Notes on Data

- **NIFTY 50**: Bundled baseline is **25,660.25** (Dec 17, 2026 close) with all 50 constituents reflecting the September 2026 rebalance (including `BSE`, `INDIGO`, `MAXHEALTH`, `JIOFIN`, and `ETERNAL`).
- **INCO**: Tracks the *Indxx India Consumer Index*. Bundled baseline is **$65.31 USD** (Dec 17, 2026 NYSE Arca close) with 29 core equity holdings anchored to mid-December 2026 Columbia Threadneedle disclosures (residual cash/minor positions excluded and normalized to 100%).
- Weights and reference share prices (INR) are approximate, normalized to 100%, and meant for visualization/simulation — use **Edit Data / CSV** to plug in live NSE or Columbia Threadneedle figures anytime.
