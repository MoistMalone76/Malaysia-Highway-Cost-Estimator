#!/usr/bin/env python3
"""
update_fuel_prices.py
---------------------
Pulls the latest weekly RON95 / RON97 / diesel prices from data.gov.my (Ministry of Finance
open data, CC BY 4.0) and writes them into:

  1. engine.js  - the saved fallback the web app uses when its live fetch fails (always updated)
  2. the Excel workbook's "Fuels" sheet - only if a workbook is found (optional)

Nothing is touched unless the download succeeds and passes a sanity check.

Usage:
    python update_fuel_prices.py                       # engine.js (+ newest workbook) next to this script
    python update_fuel_prices.py --engine path\\to\\engine.js --xlsx path\\to\\book.xlsx
    python update_fuel_prices.py --no-xlsx             # skip the workbook

Excel part needs:  pip install openpyxl     (not needed for engine.js)
Exit code is non-zero on failure so a scheduler can flag it.
"""
import argparse, glob, json, os, re, sys, urllib.error, urllib.request
from datetime import date, timedelta

HERE = os.path.dirname(os.path.abspath(__file__))
API_URL = "https://api.data.gov.my/data-catalogue?id=fuelprice&date_start={since}@date&limit=60"
SOURCE = "https://data.gov.my/data-catalogue/fuelprice"
MARKER = re.compile(r"/\*FUEL_START\*/.*?/\*FUEL_END\*/", re.S)


def is_sane(v):
    return isinstance(v, (int, float)) and 0.5 < v < 10      # plausible RM/L


def pick_latest(rows):
    """Newest real-price row. The dataset mixes 'level' rows with week-on-week 'change' rows."""
    rows = [r for r in rows if r.get("series_type") in ("level", None)]
    if not rows:
        raise RuntimeError("No level-series (actual price) rows in the last 60 days.")
    rows.sort(key=lambda r: r["date"])
    latest = rows[-1]
    ron95_market = latest.get("ron95")
    ron95_budi = latest.get("ron95_budi95") or ron95_market
    ron97, diesel = latest.get("ron97"), latest.get("diesel")
    if not all(is_sane(v) for v in (ron95_budi, ron95_market, ron97, diesel)):
        raise RuntimeError(f"Latest row failed the sanity check (looks like a delta, not a price): {latest}")
    return {"asOf": latest["date"], "ron95": ron95_budi, "ron95Market": ron95_market,
            "ron97": ron97, "diesel": diesel}


def fetch_latest():
    since = (date.today() - timedelta(days=60)).isoformat()
    try:
        with urllib.request.urlopen(API_URL.format(since=since), timeout=15) as resp:
            rows = json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError) as e:
        raise RuntimeError(f"Could not reach data.gov.my: {e}") from e
    except json.JSONDecodeError as e:
        raise RuntimeError(f"Unexpected response from data.gov.my: {e}") from e
    if not rows:
        raise RuntimeError("data.gov.my returned no rows for the last 60 days.")
    return pick_latest(rows)


def patch_engine(path, prices):
    with open(path, encoding="utf-8") as f:
        src = f.read()
    if not MARKER.search(src):
        raise RuntimeError(f"{path} has no /*FUEL_START*/.../*FUEL_END*/ markers - was it edited by hand?")
    block = "/*FUEL_START*/" + json.dumps(prices) + "/*FUEL_END*/"
    with open(path, "w", encoding="utf-8") as f:
        f.write(MARKER.sub(lambda _m: block, src, count=1))


def patch_workbook(path, p):
    try:
        import openpyxl
    except ImportError:
        raise RuntimeError("openpyxl is not installed (pip install openpyxl) - skipped the workbook")
    wb = openpyxl.load_workbook(path)
    ws = wb["Fuels"]
    # Row 2 RON95 (BUDI95), row 3 RON97, row 4 diesel. B = price paid, E = date, F = market value.
    ws["B2"], ws["E2"], ws["F2"] = p["ron95"], p["asOf"], p["ron95Market"]
    ws["B3"], ws["E3"], ws["F3"] = p["ron97"], p["asOf"], p["ron97"]
    ws["B4"], ws["E4"], ws["F4"] = p["diesel"], p["asOf"], p["diesel"]
    for c in ("D2", "D3", "D4"):
        ws[c] = SOURCE
    wb.save(path)


def newest_workbook():
    found = glob.glob(os.path.join(HERE, "Malaysia_Highway_Cost_Estimator*.xlsx"))
    return max(found, key=os.path.getmtime) if found else None


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--engine", default=os.path.join(HERE, "engine.js"))
    ap.add_argument("--xlsx", default=None, help="workbook to update (default: newest matching file next to this script)")
    ap.add_argument("--no-xlsx", action="store_true")
    a = ap.parse_args()

    try:
        prices = fetch_latest()
        patch_engine(a.engine, prices)
    except FileNotFoundError:
        print(f"UPDATE FAILED: couldn't find '{a.engine}'.", file=sys.stderr); sys.exit(1)
    except RuntimeError as e:
        print(f"UPDATE FAILED: {e}", file=sys.stderr); print("Nothing was changed.", file=sys.stderr); sys.exit(1)

    print(f"Updated {a.engine} - week of {prices['asOf']}")
    print(f"  RON95 BUDI95 RM{prices['ron95']:.2f}/L  (unsubsidised RM{prices['ron95Market']:.2f}/L, "
          f"subsidy RM{prices['ron95Market'] - prices['ron95']:.2f}/L)")
    print(f"  RON97        RM{prices['ron97']:.2f}/L")
    print(f"  Diesel       RM{prices['diesel']:.2f}/L")

    if not a.no_xlsx:
        xlsx = a.xlsx or newest_workbook()
        if xlsx:
            try:
                patch_workbook(xlsx, prices)
                print(f"Updated workbook {os.path.basename(xlsx)} (Fuels sheet). Formulas recalculate when Excel opens it.")
            except PermissionError:
                print(f"Workbook '{xlsx}' is open in Excel - close it and run again to update it.", file=sys.stderr)
            except (RuntimeError, KeyError) as e:
                print(f"Workbook skipped: {e}", file=sys.stderr)


if __name__ == "__main__":
    main()
