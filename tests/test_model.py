"""Tests for model training, non-crossing enforcement, and conformal calibration (V-L1 to V-M8)."""

import numpy as np
import pytest

from connectsafe.data.connections import assign_date_splits, build_connections_from_flights
from connectsafe.errors import LeakageError
from connectsafe.model.artifacts import load_model_artifacts, save_model_artifacts
from connectsafe.model.baselines import EmpiricalQuantileBaseline, pinball_loss
from connectsafe.model.calibrate import ConformalCalibrator
from connectsafe.model.features import assert_no_target_leakage, build_booking_features
from connectsafe.model.train import QuantileModelEnsemble
from tests.fixtures.make_synthetic import generate_synthetic_flights


@pytest.fixture(scope="module")
def prepared_connection_splits():
    """Generates synthetic connection dataset split by date."""
    flights = generate_synthetic_flights(n_flights=400, seed=42)
    conns = build_connections_from_flights(flights)
    split_df = assign_date_splits(conns)
    return split_df


def test_no_target_leakage_assertion():
    """Verify target leakage detector raises LeakageError on realised delay features (V-L1)."""
    clean_cols = ["airport_ORD", "arr_hour_in", "layover_min", "same_carrier"]
    assert_no_target_leakage(clean_cols)

    with pytest.raises(LeakageError):
        assert_no_target_leakage(["arr_hour_in", "dep_delay_min"])

    with pytest.raises(LeakageError):
        assert_no_target_leakage(["arr_hour_in", "delay_gap"])


def test_empirical_quantile_baseline_loss(prepared_connection_splits):
    """Verify empirical baseline B1 computes valid quantiles and pinball loss (V-M1)."""
    train_df = prepared_connection_splits[prepared_connection_splits["split"] == "train"]
    calib_df = prepared_connection_splits[prepared_connection_splits["split"] == "calibration"]

    alphas = [0.05, 0.10, 0.50]
    b1 = EmpiricalQuantileBaseline(alphas=alphas)
    b1.fit(train_df)

    preds = b1.predict(calib_df)
    assert preds.shape == (len(calib_df), len(alphas))
    # Assert non-crossing
    assert (preds[:, 0] <= preds[:, 1]).all()
    assert (preds[:, 1] <= preds[:, 2]).all()

    # Pinball loss is non-negative
    loss = pinball_loss(calib_df["delay_gap_min"], preds[:, 0], alpha=0.05)
    assert loss >= 0.0


def test_quantile_training_and_non_crossing(prepared_connection_splits):
    """Verify LightGBM quantile regression trains and enforces non-crossing (V-M2, V-M3)."""
    train_df = prepared_connection_splits[prepared_connection_splits["split"] == "train"]
    X_train, feature_cols = build_booking_features(train_df)
    y_train = train_df["delay_gap_min"].values

    alphas = [0.05, 0.10, 0.20, 0.50]
    ensemble = QuantileModelEnsemble(alphas=alphas, seed=42)
    ensemble.fit(X_train, y_train)

    preds = ensemble.predict_raw(X_train)
    assert preds.shape == (len(X_train), len(alphas))

    # V-M2: Monotonically non-decreasing across alphas for every single row
    for k in range(len(alphas) - 1):
        assert (preds[:, k] <= preds[:, k + 1]).all()


def test_conformal_calibration_and_coverage(prepared_connection_splits, tmp_path):
    """Verify one-sided conformal calibration and artifact serialization (V-M5, V-M7)."""
    train_df = prepared_connection_splits[prepared_connection_splits["split"] == "train"]
    calib_df = prepared_connection_splits[prepared_connection_splits["split"] == "calibration"]
    test_df = prepared_connection_splits[prepared_connection_splits["split"] == "test"]

    X_train, _ = build_booking_features(train_df)
    X_calib, _ = build_booking_features(calib_df)
    X_test, _ = build_booking_features(test_df)

    alphas = [0.05, 0.10, 0.50]
    ensemble = QuantileModelEnsemble(alphas=alphas, seed=42)
    ensemble.fit(X_train, train_df["delay_gap_min"].values)

    calibrator = ConformalCalibrator(ensemble)
    calibrator.calibrate(X_calib, calib_df["delay_gap_min"].values)

    # All alphas should have computed corrections
    assert len(calibrator.corrections) == len(alphas)

    # Calibrated predictions are non-crossing
    calib_preds = calibrator.predict(X_test)
    for k in range(len(alphas) - 1):
        assert (calib_preds[:, k] <= calib_preds[:, k + 1]).all()

    # V-M5: Evaluate coverage on test set
    coverage = calibrator.evaluate_coverage(X_test, test_df["delay_gap_min"].values)
    assert len(coverage) == len(alphas)
    for a in alphas:
        assert 0.0 <= coverage[a] <= 1.0

    # V-M7: Save artifacts and verify reload gives identical predictions
    bundle_path = save_model_artifacts(calibrator, output_dir=tmp_path)
    loaded_calibrator = load_model_artifacts(bundle_path)

    reloaded_preds = loaded_calibrator.predict(X_test)
    np.testing.assert_allclose(calib_preds, reloaded_preds, rtol=1e-5)
