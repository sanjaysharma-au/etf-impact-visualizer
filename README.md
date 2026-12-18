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
