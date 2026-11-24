"""Connection pairing, sampling, and temporal date-split assignment."""

from __future__ import annotations

import numpy as np
import pandas as pd

from connectsafe.data.timeutil import compute_layover_minutes
from connectsafe.errors import LeakageError
from connectsafe.logging_setup import logger


# Pairs inbound and outbound flights at a common hub airport within allowable layover bounds.
def build_connections_from_flights(
    flights_df: pd.DataFrame,
    min_layover: int = 30,
    max_layover: int = 240,
) -> pd.DataFrame:
    df = flights_df.copy()
    df["flight_date"] = pd.to_datetime(df["flight_date"])

    # Separate into potential inbounds and outbounds
    # Inbound lands at airport; outbound departs from airport
    # Self merge on airport
    merged = pd.merge(
        df,
        df,
        left_on="dest",
        right_on="origin",
        suffixes=("_in", "_out"),
    )

    # Filter out same flight matching itself
    merged = merged[merged["flight_id_in"] != merged["flight_id_out"]]

    # Filter date relationships: same day or next day overnight
    date_diff_days = (merged["flight_date_out"] - merged["flight_date_in"]).dt.days
    valid_date_rel = (date_diff_days == 0) | (date_diff_days == 1)
    merged = merged[valid_date_rel]

    # Compute layover minutes using continuous time
    layovers: list[int] = []
    valid_indices: list[int] = []

    for idx, row in merged.iterrows():
        d_diff = (row["flight_date_out"] - row["flight_date_in"]).days
        arr_min = int(row["sched_arr_min_in"])
        dep_min = int(row["sched_dep_min_out"])

        layover = compute_layover_minutes(
            arr1_min=arr_min,
            dep2_min=dep_min,
            layover_spans_midnight=(d_diff == 1 or dep_min < arr_min),
        )
        if min_layover <= layover <= max_layover:
            layovers.append(layover)
            valid_indices.append(idx)

    connections = merged.loc[valid_indices].copy()
    connections["layover_min"] = layovers

    connections["airport"] = connections["dest_in"]
    connections["inbound_id"] = connections["flight_id_in"]
    connections["outbound_id"] = connections["flight_id_out"]
    connections["outbound_date"] = connections["flight_date_out"].dt.strftime("%Y-%m-%d")

    # D = DepDelay(f2) - ArrDelay(f1)
    connections["delay_gap_min"] = (
        connections["dep_delay_min_out"] - connections["arr_delay_min_in"]
    ).astype(float)

    connections["same_carrier"] = connections["carrier_in"] == connections["carrier_out"]
    has_tail = connections["tail_number_in"].notnull() & connections["tail_number_out"].notnull()
    connections["same_tail"] = has_tail & (
        connections["tail_number_in"] == connections["tail_number_out"]
    )

    out_cols = [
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
    result = (
        connections[out_cols]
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
