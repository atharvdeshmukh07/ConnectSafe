"""Calibrated quantile interpolation and layover buffer inversion (§7.5)."""

from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np


@dataclass(frozen=True)
class BufferResult:
    required_layover_min: int
    target_probability: float
    transfer_minutes: int
    achieved_probability: float
    extrapolated: bool
    method: str
    notes: list[str]


# Interpolates success probability P(success | L, T) monotonically from calibrated quantiles (V-P1).
def estimate_success_probability(
    calibrated_quantiles: np.ndarray,
    alphas: list[float],
    layover_min: int,
    transfer_min: int = 60,
) -> tuple[float, bool]:
    # Success condition: D >= T - L. Let threshold d = T - L
    d = float(transfer_min - layover_min)
    q = np.asarray(calibrated_quantiles, dtype=float)

    # Sort alphas and quantiles
    sorted_pairs = sorted(zip(alphas, q, strict=False))
    s_alphas = np.array([p[0] for p in sorted_pairs])
    s_q = np.array([p[1] for p in sorted_pairs])

    # Range of validity: alpha from 0.01 to 0.50 -> P from 0.50 to 0.99
    min_q = s_q[0]
    max_q = s_q[-1]

    if d < min_q:
        # Extremely safe layover
        return 0.99, True

    if d > max_q:
        # Extremely risky layover (< 50% chance of making connection)
        return 0.49, True

    # Monotone linear interpolation of alpha against quantile
    alpha_interp = float(np.interp(d, s_q, s_alphas))
    prob = 1.0 - alpha_interp
    prob = max(0.50, min(0.99, prob))
    return prob, False


# Inverts the calibrated quantile curve to find the smallest layover achieving target (V-P2).
def compute_required_layover(
    calibrated_quantiles: np.ndarray,
    alphas: list[float],
    target_probability: float = 0.95,
    transfer_min: int = 60,
) -> BufferResult:
    if not (0.50 <= target_probability <= 0.99):
        raise ValueError("Target probability must be between 0.50 and 0.99")

    target_alpha = 1.0 - target_probability
    sorted_pairs = sorted(zip(alphas, calibrated_quantiles, strict=False))
    s_alphas = np.array([p[0] for p in sorted_pairs])
    s_q = np.array([p[1] for p in sorted_pairs])

    extrapolated = False
    notes: list[str] = [
        "Statistical estimate from historical US domestic flights; not a guarantee."
    ]

    if target_alpha < s_alphas[0]:
        q_target = float(s_q[0])
        extrapolated = True
        notes.append("Target probability is near or above 0.99 upper calibration bound.")
    elif target_alpha > s_alphas[-1]:
        q_target = float(s_q[-1])
        extrapolated = True
        notes.append("Target probability is near or below 0.50 lower calibration bound.")
    else:
        # Interpolate quantile at target alpha
        q_target = float(np.interp(target_alpha, s_alphas, s_q))

    # Required layover: L* = T - q_target, rounded up to next integer minute
    required_layover = int(math.ceil(transfer_min - q_target))

    # Calculate achieved probability at the required layover
    achieved_p, _ = estimate_success_probability(
        calibrated_quantiles=calibrated_quantiles,
        alphas=alphas,
        layover_min=required_layover,
        transfer_min=transfer_min,
    )

    return BufferResult(
        required_layover_min=required_layover,
        target_probability=target_probability,
        transfer_minutes=transfer_min,
        achieved_probability=round(achieved_p, 4),
        extrapolated=extrapolated,
        method="calibrated_quantile",
        notes=notes,
    )
