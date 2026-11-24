"""Time conversion and midnight rollover utilities for flight schedules."""

from __future__ import annotations

import re


# Converts an hhmm integer or formatted string into integer minutes since midnight (0-1439).
def parse_hhmm_to_minutes(val: int | str | float) -> int:
    if val is None:
        raise ValueError("Cannot parse None to minutes")

    if isinstance(val, float):
        if val != val:  # NaN check
            raise ValueError("Cannot parse NaN to minutes")
        if val < 0:
            raise ValueError(f"Negative time value not allowed: {val}")
        val = int(val)

    if isinstance(val, int):
        if val < 0:
            raise ValueError(f"Negative time value not allowed: {val}")
        if val == 2400:
            return 0
        s = f"{val:04d}"
    else:
        s_raw = str(val).strip()
        if s_raw.startswith("-"):
            raise ValueError(f"Negative time value not allowed: {val}")
        s = re.sub(r"[^\d]", "", s_raw)
        if not s:
            raise ValueError(f"Empty or non-numeric time value: {val!r}")
        if s == "2400":
            return 0
        s = s.zfill(4)

    hours = int(s[:2])
    minutes = int(s[2:])

    if hours == 24 and minutes == 0:
        return 0

    if not (0 <= hours <= 23):
        raise ValueError(f"Hour out of bounds (0-23): {hours} from {val!r}")
    if not (0 <= minutes <= 59):
        raise ValueError(f"Minute out of bounds (0-59): {minutes} from {val!r}")

    total = hours * 60 + minutes
    if not (0 <= total <= 1439):
        raise ValueError(f"Converted minutes out of range (0-1439): {total}")
    return total


# Determines whether a flight crosses midnight based on local departure and arrival clock times.
def check_crosses_midnight(sched_dep_min: int, sched_arr_min: int) -> bool:
    if not (0 <= sched_dep_min <= 1439 and 0 <= sched_arr_min <= 1439):
        raise ValueError("Times must be within 0-1439 minutes")
    return sched_arr_min < sched_dep_min


# Computes scheduled layover in minutes between arrival of flight 1 and departure of flight 2.
def compute_layover_minutes(
    arr1_min: int, dep2_min: int, layover_spans_midnight: bool = False
) -> int:
    if not (0 <= arr1_min <= 1439 and 0 <= dep2_min <= 1439):
        raise ValueError("Minute values must be within 0-1439")

    if layover_spans_midnight or dep2_min < arr1_min:
        return (dep2_min + 1440) - arr1_min
    return dep2_min - arr1_min


# Validates whether implied block time agrees with recorded elapsed time within a tolerance.
def validate_block_time(
    sched_dep_min: int,
    sched_arr_min: int,
    crs_elapsed_min: int,
    tz_shift_min: int = 0,
    tolerance_min: int = 20,
) -> bool:
    if crs_elapsed_min <= 0:
        return False

    raw_diff = sched_arr_min - sched_dep_min
    if raw_diff < 0:
        raw_diff += 1440

    implied_flight_time = raw_diff - tz_shift_min
    if implied_flight_time < 0:
        implied_flight_time += 1440

    return abs(implied_flight_time - crs_elapsed_min) <= tolerance_min
