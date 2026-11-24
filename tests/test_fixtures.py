"""Tests for synthetic flight generator determinism and constraints (V-T1)."""

import pandas as pd

from tests.fixtures.make_synthetic import generate_synthetic_flights


def test_synthetic_generator_is_deterministic():
    """Verify generator produces identical data given the same seed (V-T1)."""
    df1 = generate_synthetic_flights(n_flights=200, seed=42)
    df2 = generate_synthetic_flights(n_flights=200, seed=42)

    pd.testing.assert_frame_equal(df1, df2)


def test_synthetic_generator_seed_variance():
    """Verify generator produces different datasets for different seeds."""
    df1 = generate_synthetic_flights(n_flights=100, seed=42)
    df2 = generate_synthetic_flights(n_flights=100, seed=99)

    assert not df1.equals(df2)


def test_synthetic_flight_schema_and_value_ranges():
    """Verify generated flight records respect column bounds and data integrity."""
    df = generate_synthetic_flights(n_flights=300, seed=123)

    assert (df["sched_dep_min"] >= 0).all() and (df["sched_dep_min"] <= 1439).all()
    assert (df["sched_arr_min"] >= 0).all() and (df["sched_arr_min"] <= 1439).all()
    assert (df["sched_block_min"] > 0).all()

    # Check midnight crossing consistency
    implied_crossing = (df["sched_dep_min"] + df["sched_block_min"]) >= 1440
    assert (df["arr_crosses_midnight"] == implied_crossing).all()

    # Check synthetic flag
    assert (df["synthetic"] == True).all()  # noqa: E712
    assert df.isnull().sum().sum() == 0
