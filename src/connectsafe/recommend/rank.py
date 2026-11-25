"""Flight recommender ranking candidate onward departures by calibrated reliability (§7.7)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import pandas as pd

from connectsafe.model.calibrate import ConformalCalibrator
from connectsafe.recommend.probability import estimate_success_probability


@dataclass(frozen=True)
class CandidateFlight:
    carrier: str
    flight_number: str
    dest: str
    sched_dep_min: int
    wait_minutes: int
    success_probability: float
    target_met: bool
    reasons: list[str]


# Ranks candidate onward flights by reliability, wait time, and user preferences (§7.7).
def rank_flights(
    schedule_df: pd.DataFrame,
    airport: str,
    arrival_min: int,
    weekday: int,
    calibrator: ConformalCalibrator | None = None,
    inbound_carrier: str | None = None,
    has_checked_bag: bool = False,
    target_probability: float = 0.95,
    preferences: dict[str, Any] | None = None,
    max_window_hours: int = 6,
) -> dict[str, Any]:
    transfer_min = 90 if has_checked_bag else 60

    # Filter to airport and weekday
    clean_airport = airport.strip().upper()
    subset = schedule_df[
        (schedule_df["airport"] == clean_airport) & (schedule_df["weekday"] == weekday)
    ].copy()

    if subset.empty:
        return {
            "recommended": None,
            "alternatives": [],
            "target_met": False,
            "notes": [f"No flights found departing {clean_airport} on weekday {weekday}."],
        }

    # Extract user preferences
    prefs = preferences or {}
    avoid_airlines = [a.strip().upper() for a in prefs.get("avoid_airline", [])]
    max_wait = prefs.get("max_wait_minutes", max_window_hours * 60)

    candidates: list[CandidateFlight] = []
    filtered_reasons: list[str] = []

    for _, row in subset.iterrows():
        dep_min = int(row["sched_dep_min"])
        carrier = str(row["carrier"]).strip().upper()

        # Layover wait time
        wait = (dep_min - arrival_min) if dep_min >= arrival_min else (dep_min + 1440 - arrival_min)

        # 1. Enforce minimum transfer allowance (V-R5)
        if wait < transfer_min:
            continue

        # 2. Window constraint
        if wait > (max_window_hours * 60):
            continue

        # 3. Preference filtering (V-R4)
        if carrier in avoid_airlines:
            filtered_reasons.append(
                f"Excluded {carrier} {row['flight_number']} per user avoid_airline preference."
            )
            continue

        if wait > max_wait:
            filtered_reasons.append(
                f"Excluded {carrier} {row['flight_number']} (wait {wait}m > max_wait {max_wait}m)."
            )
            continue

        # 4. Compute success probability
        if calibrator and calibrator.ensemble.models:
            from connectsafe.model.features import build_booking_features

            row_df = pd.DataFrame(
                [
                    {
                        "airport": clean_airport,
                        "arr_hour_in": arrival_min // 60,
                        "dep_hour_out": dep_min // 60,
                        "weekday": weekday,
                        "layover_min": float(wait),
                        "same_carrier": int(inbound_carrier == carrier),
                        "carrier_in": inbound_carrier or "OTHER",
                        "carrier_out": carrier,
                    }
                ]
            )
            X, _ = build_booking_features(
                row_df, expected_columns=calibrator.ensemble.feature_names
            )
            q = calibrator.predict(X)[0]
            prob, _ = estimate_success_probability(q, calibrator.alphas, wait, transfer_min)
        else:
            # Deterministic empirical approximation
            base_p = (
                0.96
                if wait >= (transfer_min + 60)
                else (0.80 + 0.15 * ((wait - transfer_min) / 60))
            )
            prob = min(0.99, max(0.50, round(base_p, 3)))

        target_met = prob >= target_probability
        reasons = [
            f"Wait time is {wait} minutes.",
            f"Estimated connection probability is {prob:.1%}.",
        ]
        if target_met:
            reasons.append(f"Meets {target_probability:.0%} target reliability.")
        else:
            reasons.append(f"Below {target_probability:.0%} target reliability.")

        candidates.append(
            CandidateFlight(
                carrier=carrier,
                flight_number=str(row["flight_number"]),
                dest=str(row["dest"]),
                sched_dep_min=dep_min,
                wait_minutes=wait,
                success_probability=round(prob, 4),
                target_met=target_met,
                reasons=reasons,
            )
        )

    if not candidates:
        return {
            "recommended": None,
            "alternatives": [],
            "target_met": False,
            "notes": ["No feasible onward flights within constraints."] + filtered_reasons,
        }

    # Policy (default): Recommend the EARLIEST candidate whose P >= target (§5.2)
    target_met_candidates = [c for c in candidates if c.target_met]
    if target_met_candidates:
        # Sort by wait time ascending (earliest first)
        target_met_candidates.sort(key=lambda x: x.wait_minutes)
        recommended = target_met_candidates[0]
        # Alternatives: other candidates sorted by P desc, then wait asc
        alternatives = [c for c in candidates if c != recommended]
        alternatives.sort(key=lambda x: (-x.success_probability, x.wait_minutes))
        target_met = True
    else:
        # If none meets target, return the highest-P candidate
        candidates.sort(key=lambda x: (-x.success_probability, x.wait_minutes))
        recommended = candidates[0]
        alternatives = candidates[1:]
        target_met = False

    return {
        "recommended": recommended.__dict__,
        "alternatives": [c.__dict__ for c in alternatives[:4]],
        "target_met": target_met,
        "notes": [
            "Statistical estimates based on historical BTS delay distributions; not a guarantee."
        ]
        + filtered_reasons,
    }
