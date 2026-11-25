"""LightGBM quantile regression training with non-crossing guarantees."""

from __future__ import annotations

import lightgbm as lgb
import numpy as np
import pandas as pd

from connectsafe.logging_setup import logger

DEFAULT_ALPHAS = [0.01, 0.02, 0.05, 0.10, 0.20, 0.50]


# Trains an ensemble of LightGBM quantile regression models across specified alpha levels.
class QuantileModelEnsemble:
    def __init__(self, alphas: list[float] | None = None, seed: int = 42):
        self.alphas = sorted(alphas or DEFAULT_ALPHAS)
        self.seed = seed
        self.models: dict[float, lgb.Booster] = {}
        self.feature_names: list[str] = []

    def fit(self, X_train: pd.DataFrame, y_train: np.ndarray | pd.Series) -> QuantileModelEnsemble:
        self.feature_names = list(X_train.columns)
        y = np.asarray(y_train, dtype=float)

        train_data = lgb.Dataset(X_train, label=y, free_raw_data=False)

        for alpha in self.alphas:
            params = {
                "objective": "quantile",
                "alpha": alpha,
                "metric": "quantile",
                "learning_rate": 0.05,
                "num_leaves": 31,
                "min_child_samples": 20,
                "seed": self.seed,
                "verbose": -1,
                "n_jobs": 2,
            }

            booster = lgb.train(
                params=params,
                train_set=train_data,
                num_boost_round=100,
            )
            self.models[alpha] = booster
            logger.info(f"Trained LightGBM quantile model for alpha={alpha}")

        return self

    def predict_raw(self, X: pd.DataFrame) -> np.ndarray:
        # Align features to training schema
        X_aligned = X.reindex(columns=self.feature_names, fill_value=0.0)

        n = len(X_aligned)
        k = len(self.alphas)
        preds = np.zeros((n, k), dtype=float)

        for col_idx, alpha in enumerate(self.alphas):
            preds[:, col_idx] = self.models[alpha].predict(X_aligned)

        # Enforce non-crossing monotonically (V-M2)
        preds_sorted = np.sort(preds, axis=1)
        return preds_sorted


def train_and_save_pipeline(connections_path: str = "data/interim/connections.csv") -> None:
    """Trains LightGBM quantile ensemble, calibrates with conformal bounds, and saves bundle."""
    from pathlib import Path

    from connectsafe.config import settings
    from connectsafe.data.connections import run_connections_pipeline
    from connectsafe.model.artifacts import save_model_artifacts
    from connectsafe.model.calibrate import ConformalCalibrator
    from connectsafe.model.features import build_booking_features

    p = Path(connections_path)
    if not p.exists():
        logger.info("Connections CSV not found; running connection pairing pipeline...")
        df = run_connections_pipeline()
    else:
        logger.info(f"Loading connections from {p}...")
        df = pd.read_csv(p)

    train_df = df[df["split"] == "train"].copy()
    calib_df = df[df["split"] == "calibration"].copy()
    test_df = df[df["split"] == "test"].copy()

    print(f"Dataset splits: {len(train_df)} train, {len(calib_df)} calib, {len(test_df)} test rows")

    # 1. Feature extraction with zero leakage
    X_train, train_cols = build_booking_features(train_df)
    y_train = train_df["delay_gap_min"].values

    X_calib, _ = build_booking_features(calib_df, expected_columns=train_cols)
    y_calib = calib_df["delay_gap_min"].values

    X_test, _ = build_booking_features(test_df, expected_columns=train_cols)
    y_test = test_df["delay_gap_min"].values

    # 2. Train Quantile Ensemble
    print("Training LightGBM quantile regression ensemble on alphas:", DEFAULT_ALPHAS)
    ensemble = QuantileModelEnsemble(alphas=DEFAULT_ALPHAS, seed=settings.seed)
    ensemble.fit(X_train, y_train)

    # 3. Conformal Calibration on held-out calibration split
    print("Calibrating one-sided conformal offsets...")
    calibrator = ConformalCalibrator(ensemble)
    calibrator.calibrate(X_calib, y_calib)

    # 4. Out-of-sample test evaluation
    test_coverage = calibrator.evaluate_coverage(X_test, y_test)
    print("Out-of-sample Test Coverage:", test_coverage)

    # 5. Export Model Bundle
    save_model_artifacts(
        calibrator=calibrator,
        output_dir="models",
        metadata={
            "alphas": DEFAULT_ALPHAS,
            "test_coverage": test_coverage,
            "n_train": len(train_df),
            "n_calib": len(calib_df),
            "n_test": len(test_df),
        },
    )
    print("Successfully exported trained model bundle to models/model_bundle.joblib!")


if __name__ == "__main__":
    train_and_save_pipeline()
