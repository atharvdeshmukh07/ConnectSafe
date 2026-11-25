"""Booking-time feature builder with strict leakage protection."""

from __future__ import annotations

import pandas as pd

from connectsafe.errors import LeakageError

FORBIDDEN_COLUMNS = {
    "dep_delay",
    "arr_delay",
    "dep_delay_min",
    "arr_delay_min",
    "delay_gap",
    "delay_gap_min",
    "slack",
    "dep_delay_min_in",
    "dep_delay_min_out",
    "arr_delay_min_in",
    "arr_delay_min_out",
}


# Validates that no feature name or input column references realised delays or targets (V-L1).
def assert_no_target_leakage(feature_cols: list[str]) -> None:
    for col in feature_cols:
        col_lower = col.lower()
        for forbidden in FORBIDDEN_COLUMNS:
            if forbidden in col_lower:
                raise LeakageError(f"Target leakage detected in feature: {col!r}")


# Extracts booking-time features known prior to flight departures (§8.3, §7.3).
def build_booking_features(
    df: pd.DataFrame,
    top_carriers: list[str] | None = None,
    expected_columns: list[str] | None = None,
) -> tuple[pd.DataFrame, list[str]]:
    res = pd.DataFrame(index=df.index)

    # 1. Airport (categorical/dummy)
    res["airport"] = df["airport"].astype(str)

    # 2. Scheduled arrival hour of flight 1 (0-23)
    if "arr_hour_in" in df.columns:
        res["arr_hour_in"] = df["arr_hour_in"].astype(int)
    else:
        res["arr_hour_in"] = (df["sched_arr_min_in"] // 60).astype(int)

    # 3. Scheduled departure hour of flight 2 (0-23)
    if "dep_hour_out" in df.columns:
        res["dep_hour_out"] = df["dep_hour_out"].astype(int)
    else:
        res["dep_hour_out"] = (df["sched_dep_min_out"] // 60).astype(int)

    # 4. Outbound weekday (0=Mon..6=Sun)
    if "weekday" in df.columns:
        res["weekday"] = df["weekday"].astype(int)
    else:
        outbound_dates = pd.to_datetime(df["outbound_date"])
        res["weekday"] = outbound_dates.dt.day_of_week.astype(int)

    # 5. Scheduled layover minutes
    res["layover_min"] = df["layover_min"].astype(float)

    # 6. Same carrier flag
    res["same_carrier"] = df["same_carrier"].astype(int)

    # 7. Inbound & Outbound carriers (bucketed to top 10 + OTHER)
    carriers = top_carriers or ["AA", "UA", "DL", "WN", "B6", "AS", "NK", "F9", "HA"]
    res["carrier_in"] = df["carrier_in"].apply(lambda c: c if c in carriers else "OTHER")
    res["carrier_out"] = df["carrier_out"].apply(lambda c: c if c in carriers else "OTHER")

    # One-hot encode categoricals for model matrix
    cat_cols = ["airport", "carrier_in", "carrier_out"]
    encoded = pd.get_dummies(res, columns=cat_cols, drop_first=True, dtype=float)

    if expected_columns is not None:
        encoded = encoded.reindex(columns=expected_columns, fill_value=0.0)
        feature_cols = expected_columns
    else:
        feature_cols = list(encoded.columns)

    assert_no_target_leakage(feature_cols)

    return encoded, feature_cols
