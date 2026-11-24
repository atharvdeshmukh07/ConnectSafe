"""One-sided conformal quantile calibration (§7.4)."""

from __future__ import annotations

import math

import numpy as np
import pandas as pd

from connectsafe.logging_setup import logger
from connectsafe.model.train import QuantileModelEnsemble


# Computes one-sided conformal quantile corrections c_alpha on held-out calibration split (§7.4).
class ConformalCalibrator:
    def __init__(self, ensemble: QuantileModelEnsemble):
        self.ensemble = ensemble
        self.alphas = ensemble.alphas
        self.corrections: dict[float, float] = {}
        self.is_calibrated: bool = False

    def calibrate(
        self, X_calib: pd.DataFrame, y_calib: np.ndarray | pd.Series
    ) -> ConformalCalibrator:
        y = np.asarray(y_calib, dtype=float)
        n = len(y)
        if n == 0:
            raise ValueError("Calibration split cannot be empty")

        raw_preds = self.ensemble.predict_raw(X_calib)

        for idx, alpha in enumerate(self.alphas):
            # Nonconformity score: s_i = q_hat_alpha(x_i) - y_i
            # Positive score means outcome fell below predicted bound
            scores = raw_preds[:, idx] - y

            # Conformal quantile level: ceil((n + 1) * (1 - alpha)) / n
            quantile_level = math.ceil((n + 1) * (1.0 - alpha)) / n
            quantile_level = min(1.0, max(0.0, quantile_level))

            c_alpha = float(np.quantile(scores, quantile_level))
            self.corrections[alpha] = c_alpha
            logger.info(f"Conformal correction for alpha={alpha}: c_alpha={c_alpha:.3f}")

        self.is_calibrated = True
        return self

    def predict(self, X: pd.DataFrame) -> np.ndarray:
        raw_preds = self.ensemble.predict_raw(X)
        if not self.is_calibrated:
            return raw_preds

        calibrated = np.zeros_like(raw_preds)
        for idx, alpha in enumerate(self.alphas):
            c = self.corrections.get(alpha, 0.0)
            calibrated[:, idx] = raw_preds[:, idx] - c

        # Enforce non-crossing monotonicity on calibrated quantiles
        return np.sort(calibrated, axis=1)

    def evaluate_coverage(
        self, X_test: pd.DataFrame, y_test: np.ndarray | pd.Series
    ) -> dict[float, float]:
        y = np.asarray(y_test, dtype=float)
        preds = self.predict(X_test)
        coverage: dict[float, float] = {}

        for idx, alpha in enumerate(self.alphas):
            # Connection succeeds if D >= q_tilde
            covered = np.mean(y >= preds[:, idx])
            coverage[alpha] = float(covered)

        return coverage
