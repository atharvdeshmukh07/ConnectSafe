"""Connection pairing, sampling, and temporal date-split assignment."""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

from connectsafe.errors import LeakageError
from connectsafe.logging_setup import logger


# Pairs inbound and outbound flights at a common hub airport within allowable layover bounds.
def build_connections_from_flights(
    flights_df: pd.DataFrame,
    min_layover: int = 30,
    max_layover: int = 240,
    max_connections: int | None = 100000,
) -> pd.DataFrame:
    df = flights_df.copy()
    if "flight_id" not in df.columns:
        df["flight_id"] = range(1, len(df) + 1)
    df["flight_date_str"] = pd.to_datetime(df["flight_date"]).dt.strftime("%Y-%m-%d")

    records: list[dict[str, Any]] = []
    grouped_out = df.groupby(["origin", "flight_date_str"])

    for (airport, fdate), in_group in df.groupby(["dest", "flight_date_str"]):
        if (airport, fdate) not in grouped_out.groups:
            continue
        out_group = grouped_out.get_group((airport, fdate)).sort_values("sched_dep_min")
        out_deps = out_group["sched_dep_min"].values

        for _, in_row in in_group.iterrows():
            arr_min = int(in_row["sched_arr_min"])
            i_left = np.searchsorted(out_deps, arr_min + min_layover, side="left")
            i_right = np.searchsorted(out_deps, arr_min + max_layover, side="right")
            if i_right > i_left:
                matched_out = out_group.iloc[i_left:i_right]
                for _, out_row in matched_out.iterrows():
                    if in_row["flight_id"] != out_row["flight_id"]:
                        has_tail = pd.notnull(in_row.get("tail_number")) and pd.notnull(
                            out_row.get("tail_number")
                        )
                        same_tail = bool(
                            has_tail and in_row.get("tail_number") == out_row.get("tail_number")
                        )

                        records.append(
                            {
                                "airport": airport,
                                "inbound_id": in_row["flight_id"],
                                "outbound_id": out_row["flight_id"],
                                "outbound_date": fdate,
                                "layover_min": int(out_row["sched_dep_min"] - arr_min),
                                "same_carrier": in_row["carrier"] == out_row["carrier"],
                                "same_tail": same_tail,
                                "delay_gap_min": float(
                                    out_row["dep_delay_min"] - in_row["arr_delay_min"]
                                ),
                                "carrier_in": in_row["carrier"],
                                "carrier_out": out_row["carrier"],
                                "sched_arr_min_in": arr_min,
                                "sched_dep_min_out": int(out_row["sched_dep_min"]),
                            }
                        )
                        if max_connections and len(records) >= max_connections:
                            break
            if max_connections and len(records) >= max_connections:
                break
        if max_connections and len(records) >= max_connections:
            break

    if not records:
        cols = [
            "airport",
            "inbound_id",
            "outbound_id",
            "outbound_date",
            "layover_min",
            "same_carrier",
            "same_tail",
            "delay_gap_min",
            "carrier_in",
            "carrier_out",
            "sched_arr_min_in",
            "sched_dep_min_out",
        ]
        return pd.DataFrame(columns=cols)

    result = (
        pd.DataFrame(records)
        .drop_duplicates(subset=["inbound_id", "outbound_id"])
        .reset_index(drop=True)
    )
    logger.info(f"Generated {len(result)} candidate connections")
    return result


# Assigns chronological date-based splits: 50% train, 25% calibration, 25% test (V-C5).
def assign_date_splits(df: pd.DataFrame) -> pd.DataFrame:
    if df.empty:
        raise ValueError("Cannot assign splits to empty DataFrame")

    res = df.copy()
    dates = sorted(res["outbound_date"].unique())
    n_dates = len(dates)

    if n_dates < 3:
        # If very few distinct dates (e.g. tiny synthetic test), split indices
        idx_train = int(n_dates * 0.5) or 1
        idx_calib = int(n_dates * 0.75) or (idx_train + 1)
    else:
        idx_train = int(n_dates * 0.50)
        idx_calib = int(n_dates * 0.75)

    train_dates = set(dates[:idx_train])
    calib_dates = set(dates[idx_train:idx_calib])
    test_dates = set(dates[idx_calib:])

    # Strictly assert temporal ordering (V-C5)
    max_train = max(train_dates)
    min_calib = min(calib_dates) if calib_dates else max_train
    max_calib = max(calib_dates) if calib_dates else min_calib
    min_test = min(test_dates) if test_dates else max_calib

    if not (max_train < min_calib <= max_calib < min_test):
        raise LeakageError(
            f"Temporal split leakage violation: train_max={max_train}, "
            f"calib_min={min_calib}, calib_max={max_calib}, test_min={min_test}"
        )

    def get_split(d: str) -> str:
        if d in train_dates:
            return "train"
        if d in calib_dates:
            return "calibration"
        return "test"

    res["split"] = res["outbound_date"].apply(get_split)

    split_counts = res["split"].value_counts().to_dict()
    logger.info(f"Split assignments: {split_counts} across {n_dates} dates")
    return res


# Performs stratified connection sampling with fixed seed (V-C4).
def sample_connections(
    df: pd.DataFrame,
    max_inbounds_per_outbound: int = 20,
    seed: int = 42,
) -> pd.DataFrame:
    rng = np.random.default_rng(seed)

    grouped = df.groupby("outbound_id", group_keys=False)
    sampled_indices: list[int] = []

    for _, group in grouped:
        if len(group) <= max_inbounds_per_outbound:
            sampled_indices.extend(group.index.tolist())
        else:
            chosen = rng.choice(group.index, size=max_inbounds_per_outbound, replace=False)
            sampled_indices.extend(chosen.tolist())

    res = df.loc[sampled_indices].reset_index(drop=True)
    logger.info(f"Sampled {len(res)} connections from {len(df)} candidates (seed={seed})")
    return res


def run_connections_pipeline() -> pd.DataFrame:
    """End-to-end connection pairing, sampling, and temporal splitting."""
    from pathlib import Path

    from connectsafe.config import settings
    from connectsafe.data.db import get_db_connection

    flights_df: pd.DataFrame | None = None

    # 1. Try reading from database
    try:
        with get_db_connection() as conn:
            query = "SELECT * FROM flights WHERE origin IN %s OR dest IN %s;"
            target_airports = tuple(settings.airports)
            flights_df = pd.read_sql_query(query, conn, params=(target_airports, target_airports))
            logger.info(f"Loaded {len(flights_df)} flights from PostgreSQL database")
    except Exception as exc:
        logger.warning(f"Could not read from database ({exc}); trying local files")

    # 2. Fall back to local interim files or synthetic fixture
    if flights_df is None or flights_df.empty:
        real_interim = [
            f for f in Path("data/interim").glob("cleaned_*.csv") if "synthetic" not in f.name
        ]
        if real_interim:
            logger.info(f"Concatenating {len(real_interim)} cleaned real flight interim files...")
            dfs = [pd.read_csv(f) for f in real_interim]
            flights_df = pd.concat(dfs, ignore_index=True)
        else:
            interim_files = list(Path("data/interim").glob("cleaned_*.csv"))
            if interim_files:
                logger.info(f"Reading from interim file: {interim_files[0]}")
                flights_df = pd.read_csv(interim_files[0])
            else:
                fixture = Path("tests/fixtures/synthetic_flights.csv")
                if fixture.exists():
                    logger.info(f"Reading from fixture: {fixture}")
                    flights_df = pd.read_csv(fixture)
                else:
                    raise FileNotFoundError("No flight data found to build connections.")

    if "flight_id" not in flights_df.columns:
        flights_df["flight_id"] = range(1, len(flights_df) + 1)

    # 3. Build connection pairs
    print(f"Building candidate connections from {len(flights_df)} flight records...")
    candidates = build_connections_from_flights(flights_df, min_layover=30, max_layover=240)

    # 4. Stratified sampling
    sampled = sample_connections(candidates, max_inbounds_per_outbound=20, seed=settings.seed)

    # 5. Temporal date split assignment
    split_df = assign_date_splits(sampled)

    # 6. Save locally for training
    interim_dir = Path("data/interim")
    interim_dir.mkdir(parents=True, exist_ok=True)
    out_path = interim_dir / "connections.csv"
    split_df.to_csv(out_path, index=False)
    print(f"Successfully generated {len(split_df)} connections saved to {out_path}")
    print("Split distribution:", split_df["split"].value_counts().to_dict())

    return split_df


if __name__ == "__main__":
    run_connections_pipeline()
