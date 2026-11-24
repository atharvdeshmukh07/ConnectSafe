"""Verification for date-based splits and zero target/feature leakage (DONE-2, V-L1, V-L2, V-C5)."""

import pytest

from connectsafe.data.connections import assign_date_splits, build_connections_from_flights
from connectsafe.errors import LeakageError
from connectsafe.model.features import assert_no_target_leakage, build_booking_features
from tests.fixtures.make_synthetic import generate_synthetic_flights


@pytest.fixture
def connections_dataset():
    flights = generate_synthetic_flights(n_flights=500, seed=42)
    conns = build_connections_from_flights(flights, min_layover=30, max_layover=240)
    return assign_date_splits(conns)


def test_strict_date_split_chronology(connections_dataset):
    """Verify strict chronological non-overlapping date separation (V-C5, DONE-2)."""
    train_dates = set(connections_dataset[connections_dataset["split"] == "train"]["outbound_date"])
    calib_dates = set(
        connections_dataset[connections_dataset["split"] == "calibration"]["outbound_date"]
    )
    test_dates = set(connections_dataset[connections_dataset["split"] == "test"]["outbound_date"])

    assert len(train_dates) > 0
    assert len(calib_dates) > 0
    assert len(test_dates) > 0

    # Strict temporal ordering: all train before all calib, all calib before all test
    assert max(train_dates) < min(calib_dates)
    assert max(calib_dates) < min(test_dates)

    # Disjoint date sets
    assert train_dates.isdisjoint(calib_dates)
    assert train_dates.isdisjoint(test_dates)
    assert calib_dates.isdisjoint(test_dates)


def test_zero_target_leakage_in_features(connections_dataset):
    """Verify feature matrix contains zero realised delays or future targets (V-L1, DONE-2)."""
    X, feature_names = build_booking_features(connections_dataset)

    # V-L1 assertion
    assert_no_target_leakage(feature_names)

    forbidden_substrings = ["delay", "slack", "gap", "actual", "diverted", "cancelled"]
    for col in feature_names:
        for forbidden in forbidden_substrings:
            assert forbidden not in col.lower(), (
                f"Forbidden target concept {forbidden!r} in feature {col}"
            )


def test_leakage_assertion_raises_on_tainted_features():
    """Verify assert_no_target_leakage correctly catches and blocks illegal feature columns."""
    tainted_cols = ["airport", "arr_hour_in", "dep_delay_min_in"]
    with pytest.raises(LeakageError, match="Target leakage detected"):
        assert_no_target_leakage(tainted_cols)


def test_calibration_and_test_isolation(connections_dataset):
    """Verify calibration and test data are isolated from training features (V-L2)."""
    train_df = connections_dataset[connections_dataset["split"] == "train"]
    calib_df = connections_dataset[connections_dataset["split"] == "calibration"]
    test_df = connections_dataset[connections_dataset["split"] == "test"]

    # Verify split sizes
    assert len(train_df) > 0
    assert len(calib_df) > 0
    assert len(test_df) > 0

    # Build features on train, then reindex test features with train columns
    X_train, train_cols = build_booking_features(train_df)
    X_test, test_cols = build_booking_features(test_df, expected_columns=train_cols)

    assert set(train_cols) == set(test_cols)
    assert len(X_train) == len(train_df)
    assert len(X_test) == len(test_df)
    assert list(X_train.columns) == list(X_test.columns)
