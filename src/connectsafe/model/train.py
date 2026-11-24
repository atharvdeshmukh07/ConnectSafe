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
