"""Derivation and management of the typical weekly flight schedule (§S5.1)."""

from __future__ import annotations

import pandas as pd

from connectsafe.logging_setup import logger


# Derives recurring weekly flight schedules supported by a minimum number of observed days (V-R1).
def derive_typical_schedule(
    flights_df: pd.DataFrame,
    min_support_days: int = 2,
) -> pd.DataFrame:
    df = flights_df.copy()
    dates = pd.to_datetime(df["flight_date"])
    df["weekday"] = dates.dt.day_of_week.astype(int)

    # Group by weekly departure pattern
    group_cols = ["origin", "weekday", "carrier", "flight_number", "sched_dep_min", "dest"]
    grouped = (
        df.groupby(group_cols)
        .agg(
            support_days=("flight_date", "nunique"),
        )
        .reset_index()
    )

    # Filter by minimum support days threshold
    filtered = grouped[grouped["support_days"] >= min_support_days].copy()
    filtered = filtered.rename(columns={"origin": "airport"})

    filtered = filtered.sort_values(by=["airport", "weekday", "sched_dep_min"]).reset_index(
        drop=True
    )

    logger.info(f"Derived typical schedule: {len(filtered)} flights (support>={min_support_days})")
    return filtered
