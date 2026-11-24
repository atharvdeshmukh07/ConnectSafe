"""Tests for connection pairing, bounds, and temporal date splits (V-C1 to V-C7)."""

import pandas as pd
import pytest

from connectsafe.data.connections import (
    assign_date_splits,
    build_connections_from_flights,
    sample_connections,
)
from connectsafe.errors import LeakageError
from tests.fixtures.make_synthetic import generate_synthetic_flights


@pytest.fixture
def sample_flights_df():
    """Generates synthetic flights for connection tests."""
    return generate_synthetic_flights(n_flights=300, seed=42)


def test_connections_airport_and_layover_bounds(sample_flights_df):
    """Verify connections share airport and layover is within [30, 240] (V-C1, V-C2)."""
    conns = build_connections_from_flights(sample_flights_df, min_layover=30, max_layover=240)
    assert not conns.empty

    # V-C1: Every pair has inbound.dest == outbound.origin == airport
    flights_map = sample_flights_df.set_index("flight_id").to_dict("index")
    for _, row in conns.iterrows():
        f_in = flights_map[row["inbound_id"]]
        f_out = flights_map[row["outbound_id"]]
        assert f_in["dest"] == f_out["origin"] == row["airport"]

    # V-C2: Layover strictly within [30, 240]
    assert (conns["layover_min"] >= 30).all()
    assert (conns["layover_min"] <= 240).all()


def test_temporal_date_splits_ordering(sample_flights_df):
    """Verify strict chronological ordering with no future date leakage (V-C5)."""
    conns = build_connections_from_flights(sample_flights_df)
    split_df = assign_date_splits(conns)

    train_dates = set(split_df[split_df["split"] == "train"]["outbound_date"])
    calib_dates = set(split_df[split_df["split"] == "calibration"]["outbound_date"])
    test_dates = set(split_df[split_df["split"] == "test"]["outbound_date"])

    assert max(train_dates) < min(calib_dates)
    assert max(calib_dates) < min(test_dates)


def test_temporal_leakage_assertion_catches_invalid_splits():
    """Verify LeakageError is raised if dates are out of chronological order."""
    bad_df = pd.DataFrame(
        {
            "outbound_date": ["2026-01-10", "2026-01-01"],
            "inbound_id": [1, 2],
            "outbound_id": [3, 4],
        }
    )
    with pytest.raises(LeakageError):
        # Pass unsorted/reversed date order triggering assertion
        assign_date_splits(bad_df)


def test_sample_connections_sampling_cap(sample_flights_df):
    """Verify sampling caps inbounds per outbound (V-C4)."""
    conns = build_connections_from_flights(sample_flights_df)
    sampled = sample_connections(conns, max_inbounds_per_outbound=5, seed=42)

    counts_per_outbound = sampled["outbound_id"].value_counts()
    assert (counts_per_outbound <= 5).all()
