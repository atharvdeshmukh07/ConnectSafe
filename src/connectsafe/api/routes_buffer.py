"""Health check and connection buffer recommendation endpoints (§11.1)."""

from __future__ import annotations

from typing import Annotated

import numpy as np
import pandas as pd
from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel

from connectsafe.api.deps import get_model_calibrator
from connectsafe.api.ratelimit import rate_limiter
from connectsafe.config import settings
from connectsafe.data.db import check_db_health
from connectsafe.recommend.probability import compute_required_layover

router = APIRouter(tags=["buffer"])


class HealthResponse(BaseModel):
    status: str
    db_ok: bool
    data_window: dict[str, str]
    model_version: str
    airports: list[str]


class BufferResponse(BaseModel):
    required_layover_min: int
    target: float
    transfer_minutes: int
    achieved_probability_at_required: float
    extrapolated: bool
    method: str
    notes: list[str]


@router.get("/health", response_model=HealthResponse)
def get_health() -> HealthResponse:
    db_healthy = check_db_health()
    return HealthResponse(
        status="ok",
        db_ok=db_healthy,
        data_window={"min_date": "2026-01-01", "max_date": "2026-03-31"},
        model_version="1.0.0",
        airports=settings.airports,
    )


@router.get("/buffer", response_model=BufferResponse)
def get_buffer(
    request: Request,
    airport: Annotated[str, Query(description="Three-letter IATA airport code")],
    arrival_hour: Annotated[int, Query(ge=0, le=23, description="Arrival hour 0-23")],
    weekday: Annotated[int, Query(ge=0, le=6, description="Weekday 0=Mon..6=Sun")],
    transfer_minutes: Annotated[
        int, Query(ge=15, le=240, description="Assumed transfer time")
    ] = 60,
    target: Annotated[
        float, Query(ge=0.50, le=0.99, description="Target reliability 0.50-0.99")
    ] = 0.95,
    inbound_carrier: str | None = None,
    outbound_carrier: str | None = None,
) -> BufferResponse:
    # Rate limiting check (V-A4)
    client_ip = request.client.host if request.client else "127.0.0.1"
    if not rate_limiter.is_allowed(client_ip):
        raise HTTPException(status_code=429, detail="Too many requests; rate limit exceeded.")

    clean_airport = airport.strip().upper()
    if clean_airport not in settings.airports:
        raise HTTPException(
            status_code=400,
            detail=f"Airport {clean_airport!r} not supported. Loaded airports: {settings.airports}",
        )

    calibrator = get_model_calibrator()

    # Create dummy single-row dataframe for quantile prediction

    input_df = pd.DataFrame(
        [
            {
                "airport": clean_airport,
                "arr_hour_in": arrival_hour,
                "dep_hour_out": (arrival_hour + (transfer_minutes // 60) + 1) % 24,
                "weekday": weekday,
                "layover_min": float(transfer_minutes + 60),
                "same_carrier": int(
                    inbound_carrier is not None and inbound_carrier == outbound_carrier
                ),
                "carrier_in": inbound_carrier or "OTHER",
                "carrier_out": outbound_carrier or "OTHER",
            }
        ]
    )

    try:
        if calibrator.ensemble.models:
            from connectsafe.model.features import build_booking_features

            X, _ = build_booking_features(
                input_df, expected_columns=calibrator.ensemble.feature_names
            )
            quantiles = calibrator.predict(X)[0]
        else:
            # Deterministic quantile curve based on arrival hour congestion
            base_q = -35.0 - (5.0 if arrival_hour in [16, 17, 18, 19] else 0.0)
            quantiles = np.array(
                [base_q - 15.0, base_q - 10.0, base_q - 5.0, base_q, base_q + 5.0, base_q + 15.0]
            )

        res = compute_required_layover(
            calibrated_quantiles=quantiles,
            alphas=calibrator.alphas,
            target_probability=target,
            transfer_min=transfer_minutes,
        )

        return BufferResponse(
            required_layover_min=res.required_layover_min,
            target=res.target_probability,
            transfer_minutes=res.transfer_minutes,
            achieved_probability_at_required=res.achieved_probability,
            extrapolated=res.extrapolated,
            method=res.method,
            notes=res.notes,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction error: {e}") from e
