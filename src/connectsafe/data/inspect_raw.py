"""Raw data inspection utility for Bureau of Transportation Statistics (BTS) files."""

from __future__ import annotations

import zipfile
from pathlib import Path
from typing import Any

import pandas as pd

from connectsafe.logging_setup import logger


def read_raw_flight_csv(
    file_path: Path | str, nrows: int | None = None, usecols: list[str] | None = None
) -> pd.DataFrame:
    """Reads CSV directly or from inside a BTS zip archive."""
    p = Path(file_path)
    if p.suffix == ".zip":
        with zipfile.ZipFile(p, "r") as z:
            csv_name = next(n for n in z.namelist() if n.endswith(".csv"))
            with z.open(csv_name) as f:
                return pd.read_csv(f, nrows=nrows, usecols=usecols, low_memory=False)
    return pd.read_csv(p, nrows=nrows, usecols=usecols, low_memory=False)


REQUIRED_CONCEPTS = {
    "flight_date": ["FlightDate", "flight_date"],
    "carrier": ["Reporting_Airline", "IATA_CODE_Reporting_Airline", "carrier"],
    "flight_number": ["Flight_Number_Reporting_Airline", "flight_number"],
    "origin": ["Origin", "origin"],
    "dest": ["Dest", "dest"],
    "sched_dep": ["CRSDepTime", "sched_dep_min"],
    "sched_arr": ["CRSArrTime", "sched_arr_min"],
    "dep_delay": ["DepDelay", "dep_delay_min"],
    "arr_delay": ["ArrDelay", "arr_delay_min"],
}


# Inspects a raw flight CSV or DataFrame and returns schema metrics and summary statistics.
def inspect_file(file_path: Path | str) -> dict[str, Any]:
    path = Path(file_path)
    if not path.exists():
        raise FileNotFoundError(f"File not found: {path}")

    # Read sample to detect columns and format
    df = read_raw_flight_csv(path, nrows=5000)

    col_map: dict[str, str] = {}
    missing_concepts: list[str] = []

    for concept, candidates in REQUIRED_CONCEPTS.items():
        found = next((c for c in candidates if c in df.columns), None)
        if found:
            col_map[concept] = found
        else:
            missing_concepts.append(concept)

    # Read full file
    full_df = read_raw_flight_csv(path)
    row_count = len(full_df)

    date_col = col_map.get("flight_date")
    min_date = full_df[date_col].min() if date_col else "unknown"
    max_date = full_df[date_col].max() if date_col else "unknown"
    distinct_dates = full_df[date_col].nunique() if date_col else 0

    origin_col = col_map.get("origin")
    top_origins = full_df[origin_col].value_counts().head(10).to_dict() if origin_col else {}

    null_shares: dict[str, float] = {}
    for concept, col_name in col_map.items():
        null_shares[concept] = float(full_df[col_name].isnull().mean())

    summary = {
        "file_name": path.name,
        "row_count": row_count,
        "col_count": len(full_df.columns),
        "columns": list(full_df.columns),
        "mapped_columns": col_map,
        "missing_concepts": missing_concepts,
        "min_date": str(min_date),
        "max_date": str(max_date),
        "distinct_dates": int(distinct_dates),
        "top_origins": top_origins,
        "null_shares": null_shares,
    }

    logger.info(f"Inspected {path.name}: {row_count} rows, {distinct_dates} distinct dates")
    return summary


# Inspects all raw CSV/ZIP files in the target raw directory with synthetic fallback.
def inspect_all_raw(raw_dir: Path | str = "data/raw") -> list[dict[str, Any]]:
    p = Path(raw_dir)
    files = list(p.glob("*.csv")) + list(p.glob("*.zip"))
    if not files:
        # Fall back to synthetic fixture for testing environments
        fixture = Path("tests/fixtures/synthetic_flights.csv")
        if fixture.exists():
            files = [fixture]

    results = []
    for f in files:
        results.append(inspect_file(f))
    return results


if __name__ == "__main__":
    summaries = inspect_all_raw()
    for s in summaries:
        msg = f"File: {s['file_name']}, Rows: {s['row_count']}"
        print(f"{msg}, Dates: {s['min_date']}..{s['max_date']}")
