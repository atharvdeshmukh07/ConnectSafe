"""Baseline delay gap predictors and fixed buffer heuristic baselines."""

from __future__ import annotations

from collections.abc import Sequence

import numpy as np
import pandas as pd


# Computes pinball loss (quantile loss) for target y and quantile prediction q at level alpha.
def pinball_loss(
    y: np.ndarray | Sequence[float], q: np.ndarray | Sequence[float], alpha: float
) -> float:
    y_arr = np.asarray(y, dtype=float)
    q_arr = np.asarray(q, dtype=float)
    diff = y_arr - q_arr
    return float(np.mean(np.maximum(alpha * diff, (alpha - 1.0) * diff)))


# Empirical quantile baseline B1 computed on train split only (§S3.2).
class EmpiricalQuantileBaseline:
    def __init__(self, alphas: list[float]):
        self.alphas = sorted(alphas)
        self.global_quantiles: dict[float, float] = {}
        self.bucket_quantiles: dict[tuple[str, int], dict[float, float]] = {}

    def fit(self, train_df: pd.DataFrame) -> EmpiricalQuantileBaseline:
        y = train_df["delay_gap_min"].values
        for a in self.alphas:
            self.global_quantiles[a] = float(np.quantile(y, a))

        # Bucket by (airport, arr_hour_in)
        arr_hour = (train_df["sched_arr_min_in"] // 60).astype(int)
        grouped = train_df.groupby([train_df["airport"], arr_hour])

        for (airport, hour), group in grouped:
            g_y = group["delay_gap_min"].values
            if len(g_y) >= 10:
                self.bucket_quantiles[(airport, hour)] = {
                    a: float(np.quantile(g_y, a)) for a in self.alphas
                }
        return self

    def predict(self, df: pd.DataFrame) -> np.ndarray:
        n = len(df)
        k = len(self.alphas)
        preds = np.zeros((n, k), dtype=float)

        arr_hours = (df["sched_arr_min_in"] // 60).astype(int).values
        airports = df["airport"].values

        for i in range(n):
            key = (airports[i], arr_hours[i])
            bucket = self.bucket_quantiles.get(key, self.global_quantiles)
            preds[i, :] = [bucket[a] for a in self.alphas]

        # Enforce non-crossing by sorting row-wise
        return np.sort(preds, axis=1)
