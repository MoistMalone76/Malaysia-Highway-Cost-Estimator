# Keeping fuel prices current in the Excel file

Quick, honest caveat: **Power Query connections can't be authored by a script** — they only
get created inside Excel's own UI (the connection is stored as a compiled internal
component that no file-editing library can generate from outside Excel). So there are two
real options, not one, and they behave differently.

## Option A — `update_fuel_prices.py` (works everywhere, truly unattended)

This script pulls the current week's RON95/RON97/Diesel prices from data.gov.my and
writes them straight into the `Fuels` sheet (cells B2:B4, plus the Source and Last
Updated columns). Everything else in the workbook — formulas, Toll Data, Vehicles,
Dashboard — is untouched.

1. Install once: `pip install openpyxl`
2. Put `update_fuel_prices.py` in the same folder as the `.xlsx`, or pass `--file`
3. Run: `python update_fuel_prices.py`
4. Open the workbook in Excel — it recalculates automatically on open, so the Dashboard
   total reflects the new rate immediately.

Because this is a script rather than an Excel feature, it can be scheduled to run
**even when the file isn't open** — e.g. Windows Task Scheduler, cron, or macOS
`launchd`, triggered weekly (fuel prices are announced Wednesdays). That's a genuine
"set it and forget it" update, which Power Query can't offer — Power Query only
refreshes while you have the file open in Excel.

Only catch: close the workbook in Excel before running the script, or the save will
fail with a permissions error (Excel locks the file while it's open).

## Option B — Power Query inside Excel (refreshes on open, no Python needed)

If you'd rather not run a script and are fine with "refreshes whenever I open the
file in Excel," set this up once inside Excel itself:

1. **Data → Get Data → From Other Sources → From Web**
2. Paste: `https://api.data.gov.my/data-catalogue?id=fuelprice&date_start=2026-01-01@date`
3. Power Query parses the JSON into a table (`date`, `ron95`, `ron97`, `diesel`,
   `ron95_budi95`, ...). Expand the columns you need.
4. Sort by `date` descending, then **Home → Remove Rows → Keep Top Rows → 1** so you
   always land on the latest week.
5. Load the result into cells your formulas already reference (or replace B2:B4 by
   hand from the query output).
6. Right-click the query → **Properties** → check **"Refresh data when opening the
   file"** (and optionally "Refresh every N minutes" if you keep it open).

## What's *not* covered by either option

Toll rates and EV charging rates have no public live feed in Malaysia — LLM and the
concessionaires publish toll fares as static PDF tables, and EV operators
(Gentari, JomCharge, ChargEV, TNB, Tesla) each set their own pricing with no shared
API. Both options above only automate the three fuel rows; toll and EV rows on the
`Fuels` and `Dashboard` sheets stay manually maintained, same as before — the
`Source` links on those rows are there so a periodic manual check is quick.
