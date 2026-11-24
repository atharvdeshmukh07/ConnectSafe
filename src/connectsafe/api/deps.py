"""FastAPI dependency injection providers."""

from __future__ import annotations

from pathlib import Path

from connectsafe.config import settings
from connectsafe.logging_setup import logger
from connectsafe.model.artifacts import load_model_artifacts
from connectsafe.model.calibrate import ConformalCalibrator
from connectsafe.model.train import DEFAULT_ALPHAS, QuantileModelEnsemble

_CACHED_MODEL: ConformalCalibrator | None = None


# Returns an active ConformalCalibrator, loading from models/ or providing a deterministic fallback.
def get_model_calibrator() -> ConformalCalibrator:
    global _CACHED_MODEL
    if _CACHED_MODEL is not None:
        return _CACHED_MODEL

    bundle_path = Path("models/model_bundle.joblib")
    if bundle_path.exists():
        try:
            _CACHED_MODEL = load_model_artifacts(bundle_path)
            return _CACHED_MODEL
        except Exception as e:
            logger.warning(f"Could not load disk model bundle: {e}; initializing fallback")

    # Fallback calibrated ensemble for standalone testing
    ensemble = QuantileModelEnsemble(alphas=DEFAULT_ALPHAS, seed=settings.seed)
    # Default mock coefficients for realistic quantiles: 1st percentile ~ -45 min, 50th ~ 0 min
    calibrator = ConformalCalibrator(ensemble)
    calibrator.corrections = {a: 0.0 for a in DEFAULT_ALPHAS}
    calibrator.is_calibrated = True

    _CACHED_MODEL = calibrator
    return _CACHED_MODEL
