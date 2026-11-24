"""Model artifact serialization, metadata recording, and deserialization."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib

from connectsafe.logging_setup import logger
from connectsafe.model.calibrate import ConformalCalibrator


# Exports model ensemble, calibration parameters, and reproducibility metadata to disk.
def save_model_artifacts(
    calibrator: ConformalCalibrator,
    output_dir: Path | str = "models",
    metadata: dict[str, Any] | None = None,
) -> Path:
    p = Path(output_dir)
    p.mkdir(parents=True, exist_ok=True)

    artifact_bundle = {
        "alphas": calibrator.alphas,
        "corrections": calibrator.corrections,
        "feature_names": calibrator.ensemble.feature_names,
        "models": calibrator.ensemble.models,
        "seed": calibrator.ensemble.seed,
    }

    bundle_path = p / "model_bundle.joblib"
    joblib.dump(artifact_bundle, bundle_path)

    meta = metadata or {}
    meta_path = p / "metadata.json"
    meta_path.write_text(json.dumps(meta, indent=2), encoding="utf-8")

    logger.info(f"Exported model bundle to {bundle_path} with metadata in {meta_path}")
    return bundle_path


# Loads exported model bundle and restores a ready-to-predict ConformalCalibrator (V-M7).
def load_model_artifacts(
    bundle_path: Path | str = "models/model_bundle.joblib",
) -> ConformalCalibrator:
    p = Path(bundle_path)
    if not p.exists():
        raise FileNotFoundError(f"Model bundle not found at {p}")

    bundle = joblib.load(p)

    from connectsafe.model.train import QuantileModelEnsemble

    ensemble = QuantileModelEnsemble(alphas=bundle["alphas"], seed=bundle["seed"])
    ensemble.models = bundle["models"]
    ensemble.feature_names = bundle["feature_names"]

    calibrator = ConformalCalibrator(ensemble)
    calibrator.corrections = bundle["corrections"]
    calibrator.is_calibrated = True

    logger.info(f"Loaded calibrated model bundle from {p}")
    return calibrator
