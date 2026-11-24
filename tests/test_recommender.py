"""Tests for typical schedule, ranking policy, and offline evaluation E2 (V-R1 to V-R7)."""

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from connectsafe.api.main import app
from connectsafe.recommend.offline_eval import evaluate_recommender_e2
from connectsafe.recommend.rank import rank_flights
from connectsafe.recommend.schedule import derive_typical_schedule
from tests.fixtures.make_synthetic import generate_synthetic_flights


@pytest.fixture(scope="module")
def synthetic_schedule():
    """Builds a typical schedule DataFrame from synthetic flight records."""
    flights = generate_synthetic_flights(n_flights=500, seed=42)
    return derive_typical_schedule(flights, min_support_days=1)


def test_typical_schedule_derivation_support(synthetic_schedule):
    """Verify schedule derivation groups recurring patterns with support counts (V-R1, V-R2)."""
    assert not synthetic_schedule.empty
    assert (synthetic_schedule["support_days"] >= 1).all()
    assert (synthetic_schedule["weekday"] >= 0).all() and (synthetic_schedule["weekday"] <= 6).all()
    assert "airport" in synthetic_schedule.columns
    assert "sched_dep_min" in synthetic_schedule.columns


def test_rank_flights_enforces_transfer_and_preferences(synthetic_schedule):
    """Verify minimum transfer allowance and airline filtering (V-R4, V-R5)."""
    res = rank_flights(
        schedule_df=synthetic_schedule,
        airport="ORD",
        arrival_min=600,  # 10:00 AM
        weekday=2,
        has_checked_bag=True,  # Transfer allowance 90 min
        preferences={"avoid_airline": ["UA"]},
    )

    if res["recommended"] is not None:
        # V-R5: Wait time must be >= 90 minutes
        assert res["recommended"]["wait_minutes"] >= 90
        # V-R4: Avoided airline UA must never be recommended
        assert res["recommended"]["carrier"] != "UA"

    for alt in res["alternatives"]:
        assert alt["wait_minutes"] >= 90
        assert alt["carrier"] != "UA"


def test_rank_flights_is_deterministic(synthetic_schedule):
    """Verify ranker gives identical output given identical inputs (V-R3)."""
    args = {
        "schedule_df": synthetic_schedule,
        "airport": "ORD",
        "arrival_min": 540,
        "weekday": 1,
        "has_checked_bag": False,
        "target_probability": 0.95,
    }
    run1 = rank_flights(**args)
    run2 = rank_flights(**args)
    assert run1 == run2


def test_post_rank_api_endpoint():
    """Verify POST /rank route processes payload and returns structured recommendations."""
    client = TestClient(app)
    payload = {
        "airport": "ORD",
        "arrival_minutes": 600,
        "weekday": 2,
        "has_checked_bag": False,
        "target": 0.95,
        "preferences": {"avoid_airline": ["NK"]},
    }
    response = client.post("/rank", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "target_met" in data
    assert "notes" in data
    assert "alternatives" in data


def test_offline_eval_e2_execution():
    """Verify offline evaluation E2 calculates policy metrics and intervals (V-R6, V-R7)."""
    test_conns = pd.DataFrame(
        {
            "airport": ["ORD"] * 10,
            "inbound_id": [1, 1, 2, 2, 3, 3, 4, 4, 5, 5],
            "outbound_date": [
                "2026-03-01",
                "2026-03-01",
                "2026-03-02",
                "2026-03-02",
                "2026-03-03",
                "2026-03-03",
                "2026-03-04",
                "2026-03-04",
                "2026-03-05",
                "2026-03-05",
            ],
            "layover_min": [65, 120, 70, 150, 60, 180, 80, 200, 90, 210],
            "delay_gap_min": [-10, 5, -30, 10, 0, 5, -5, 20, 5, 10],
        }
    )

    metrics = evaluate_recommender_e2(test_conns, transfer_min=60, n_bootstrap=10)
    assert "earliest_feasible" in metrics
    assert "fixed_buffer" in metrics
    assert "longest_wait" in metrics
    assert "model_policy" in metrics

    assert metrics["earliest_feasible"]["n"] > 0
    assert "success_rate" in metrics["earliest_feasible"]
    assert "mean_wait_minutes" in metrics["earliest_feasible"]
