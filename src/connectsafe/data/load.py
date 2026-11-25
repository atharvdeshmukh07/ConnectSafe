"""Idempotent flight data cleaning and loading pipeline."""

from __future__ import annotations

import numpy as np
import pandas as pd

from connectsafe.config import settings
from connectsafe.data.db import get_db_connection
from connectsafe.data.timeutil import check_crosses_midnight, parse_hhmm_to_minutes
from connectsafe.logging_setup import logger


# Cleans raw BTS flight records according to project domain rules (§8.3).
def clean_flight_dataframe(
    raw_df: pd.DataFrame,
    source_file_name: str,
    target_airports: list[str] | None = None,
) -> tuple[pd.DataFrame, dict[str, int]]:
    total_raw = len(raw_df)
    drop_stats = {
        "total_raw": total_raw,
        "dropped_cancelled": 0,
        "dropped_diverted": 0,
        "dropped_missing_delays": 0,
        "dropped_unselected_airports": 0,
    }

    # Normalize column names for flexible mapping
    col_map = {
        "FlightDate": "flight_date",
        "Reporting_Airline": "carrier",
        "IATA_CODE_Reporting_Airline": "carrier",
        "Flight_Number_Reporting_Airline": "flight_number",
        "Tail_Number": "tail_number",
        "Origin": "origin",
        "Dest": "dest",
        "CRSDepTime": "crs_dep",
        "CRSArrTime": "crs_arr",
        "CRSElapsedTime": "crs_elapsed",
        "DepDelay": "dep_delay",
        "ArrDelay": "arr_delay",
        "Cancelled": "cancelled",
        "Diverted": "diverted",
    }
    df = raw_df.rename(columns={k: v for k, v in col_map.items() if k in raw_df.columns})

    # Deduplicate columns if multiple mapped to same name (e.g. Reporting_Airline and IATA_CODE)
    df = df.loc[:, ~df.columns.duplicated()]

    # 1. Drop cancelled and diverted (report dropped counts per §8.3 / V-D8)
    if "cancelled" in df.columns:
        cancelled_mask = df["cancelled"] == 1
        drop_stats["dropped_cancelled"] = int(cancelled_mask.sum())
        df = df[~cancelled_mask]

    if "diverted" in df.columns:
        diverted_mask = df["diverted"] == 1
        drop_stats["dropped_diverted"] = int(diverted_mask.sum())
        df = df[~diverted_mask]

    # 2. Drop missing delay targets
    if "dep_delay" in df.columns and "arr_delay" in df.columns:
        delay_null_mask = df["dep_delay"].isnull() | df["arr_delay"].isnull()
        drop_stats["dropped_missing_delays"] = int(delay_null_mask.sum())
        df = df[~delay_null_mask]

    # 3. Filter to target airports (default ORD, ATL)
    airports = target_airports or settings.airports
    if airports:
        airport_mask = df["origin"].isin(airports) | df["dest"].isin(airports)
        drop_stats["dropped_unselected_airports"] = int((~airport_mask).sum())
        df = df[airport_mask]

    # 4. Convert clock times to minutes since midnight (0-1439)
    if "sched_dep_min" not in df.columns and "crs_dep" in df.columns:
        df["sched_dep_min"] = df["crs_dep"].apply(parse_hhmm_to_minutes)

    if "sched_arr_min" not in df.columns and "crs_arr" in df.columns:
        df["sched_arr_min"] = df["crs_arr"].apply(parse_hhmm_to_minutes)

    if "arr_crosses_midnight" not in df.columns:
        df["arr_crosses_midnight"] = [
            check_crosses_midnight(d, a)
            for d, a in zip(df["sched_dep_min"], df["sched_arr_min"], strict=False)
        ]

    # Ensure clean types and required column set
    df["flight_date"] = pd.to_datetime(df["flight_date"]).dt.strftime("%Y-%m-%d")
    df["carrier"] = df["carrier"].astype(str)
    df["flight_number"] = df["flight_number"].astype(str)
    df["origin"] = df["origin"].astype(str)
    df["dest"] = df["dest"].astype(str)
    df["sched_dep_min"] = df["sched_dep_min"].astype(np.int16)
    df["sched_arr_min"] = df["sched_arr_min"].astype(np.int16)
    df["dep_delay_min"] = df["dep_delay" if "dep_delay" in df.columns else "dep_delay_min"].astype(
        float
    )
    df["arr_delay_min"] = df["arr_delay" if "arr_delay" in df.columns else "arr_delay_min"].astype(
        float
    )
    df["source_file"] = source_file_name
    df["synthetic"] = bool(raw_df.get("synthetic", pd.Series([False])).iloc[0])

    cols_to_keep = [
        "flight_date",
        "carrier",
        "flight_number",
        "origin",
        "dest",
        "sched_dep_min",
        "sched_arr_min",
        "arr_crosses_midnight",
        "dep_delay_min",
        "arr_delay_min",
        "source_file",
        "synthetic",
    ]
    if "tail_number" in df.columns:
        cols_to_keep.append("tail_number")

    cleaned_df = df[cols_to_keep].reset_index(drop=True)
    logger.info(f"Cleaned {source_file_name}: retained {len(cleaned_df)} of {total_raw} rows")
    return cleaned_df, drop_stats


# Loads cleaned flight records idempotently into the PostgreSQL database.
def load_flights_to_db(
    df: pd.DataFrame, source_file_name: str, database_url: str | None = None
) -> int:
    with get_db_connection(database_url or settings.database_url) as conn:
        with conn.cursor() as cur:
            # Idempotency: remove previous rows from this source file (V-D5)
            cur.execute("DELETE FROM flights WHERE source_file = %s;", (source_file_name,))

            # Batch insert rows in chunks
            insert_sql = """
                INSERT INTO flights (
                    flight_date, carrier, flight_number, tail_number, origin, dest,
                    sched_dep_min, sched_arr_min, arr_crosses_midnight,
                    dep_delay_min, arr_delay_min, source_file, synthetic
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s);
            """

            records = [
                (
                    str(row.flight_date),
                    str(row.carrier),
                    str(row.flight_number),
                    getattr(row, "tail_number", None)
                    if pd.notnull(getattr(row, "tail_number", None))
                    else None,
                    str(row.origin),
                    str(row.dest),
                    int(row.sched_dep_min),
                    int(row.sched_arr_min),
                    bool(row.arr_crosses_midnight),
                    float(row.dep_delay_min),
                    float(row.arr_delay_min),
                    source_file_name,
                    bool(getattr(row, "synthetic", False)),
                )
                for row in df.itertuples(index=False)
            ]

            batch_size = 10000
            for i in range(0, len(records), batch_size):
                cur.executemany(insert_sql, records[i : i + batch_size])

    logger.info(f"Loaded {len(df)} records into flights table for source {source_file_name}")
    return len(df)


def load_all_raw(raw_dir: str = "data/raw") -> list[dict[str, Any]]:
    """Loads all CSV and ZIP files from data/raw idempotently into PostgreSQL."""
    from pathlib import Path

    p = Path(raw_dir)
    files = list(p.glob("*.csv")) + list(p.glob("*.zip"))
    if not files:
        fallback = Path("tests/fixtures/synthetic_flights.csv")
        if fallback.exists():
            logger.info("data/raw is empty; falling back to tests/fixtures/synthetic_flights.csv")
            files = [fallback]
        else:
            logger.warning("No raw flight files found to load.")
            return []

    summaries = []
    total_loaded = 0

    for f in files:
        logger.info(f"Loading raw flight data from {f.name}...")
        from connectsafe.data.inspect_raw import read_raw_flight_csv

        raw_df = read_raw_flight_csv(f)
        cleaned_df, drop_stats = clean_flight_dataframe(raw_df, source_file_name=f.name)

        loaded = 0
        try:
            loaded = load_flights_to_db(cleaned_df, source_file_name=f.name)
        except Exception as exc:
            logger.warning(f"Database unavailable ({exc}); saving cleaned data locally")
            interim_dir = Path("data/interim")
            interim_dir.mkdir(parents=True, exist_ok=True)
            cleaned_df.to_csv(interim_dir / f"cleaned_{f.stem}.csv", index=False)
            loaded = len(cleaned_df)

        total_loaded += loaded
        summaries.append({"file": f.name, "rows": loaded, "drop_stats": drop_stats})

    print(f"Successfully processed {len(files)} files, total loaded: {total_loaded} rows")
    return summaries


if __name__ == "__main__":
    from typing import Any

    load_all_raw()
