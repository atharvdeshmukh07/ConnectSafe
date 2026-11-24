"""Unit tests for time utilities and midnight rollover edge cases (V-T2, V-T3)."""

import pytest

from connectsafe.data.timeutil import (
    check_crosses_midnight,
    compute_layover_minutes,
    parse_hhmm_to_minutes,
    validate_block_time,
)


def test_2400_midnight_value_handling():
    """Verify 2400 is treated as 0 minutes (V-T3)."""
    assert parse_hhmm_to_minutes(2400) == 0
    assert parse_hhmm_to_minutes("2400") == 0
    assert parse_hhmm_to_minutes("24:00") == 0


def test_standard_and_edge_case_time_parsing():
    """Verify standard clock times and zero-padded minutes."""
    assert parse_hhmm_to_minutes("0005") == 5
    assert parse_hhmm_to_minutes(5) == 5
    assert parse_hhmm_to_minutes("00:05") == 5
    assert parse_hhmm_to_minutes(930) == 570
    assert parse_hhmm_to_minutes("09:30") == 570
    assert parse_hhmm_to_minutes(2359) == 1439


def test_invalid_time_values_raise_error():
    """Verify out-of-range times raise ValueError."""
    with pytest.raises(ValueError):
        parse_hhmm_to_minutes(2401)
    with pytest.raises(ValueError):
        parse_hhmm_to_minutes(9999)
    with pytest.raises(ValueError):
        parse_hhmm_to_minutes(-5)
    with pytest.raises(ValueError):
        parse_hhmm_to_minutes("invalid")


def test_midnight_rollover_flight_cases():
    """Verify overnight arrivals are identified as crossing midnight (V-T2)."""
    # Overnight arrival: dep 2300 (1380), arr 0100 (60)
    dep_overnight = parse_hhmm_to_minutes(2300)
    arr_overnight = parse_hhmm_to_minutes(100)
    assert check_crosses_midnight(dep_overnight, arr_overnight) is True

    # Same day flight: dep 0900 (540), arr 1130 (690)
    dep_day = parse_hhmm_to_minutes(900)
    arr_day = parse_hhmm_to_minutes(1130)
    assert check_crosses_midnight(dep_day, arr_day) is False


def test_layover_computation_across_midnight():
    """Verify layover calculation across midnight boundaries (V-T2)."""
    # Normal layover: arr 1200, dep2 1430 -> 150 minutes
    assert compute_layover_minutes(720, 870) == 150

    # Overnight layover: arr 2330 (1410), dep2 0030 next day (30) -> 60 minutes
    arr_night = parse_hhmm_to_minutes(2330)
    dep_next = parse_hhmm_to_minutes(30)
    assert compute_layover_minutes(arr_night, dep_next, layover_spans_midnight=True) == 60


def test_validate_block_time_with_tolerance():
    """Verify block time cross-check against scheduled duration."""
    # Sched dep 10:00 (600), sched arr 12:00 (720), CRS 120 mins
    assert validate_block_time(600, 720, crs_elapsed_min=120) is True

    # With 10 min taxi variance within 20 min tolerance
    assert validate_block_time(600, 720, crs_elapsed_min=115, tolerance_min=20) is True

    # Beyond tolerance
    assert validate_block_time(600, 720, crs_elapsed_min=60, tolerance_min=20) is False
