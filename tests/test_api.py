"""Tests for FastAPI endpoints, input validation, probability, and rate limits (V-A1 to V-P3)."""

import numpy as np
import pytest
from fastapi.testclient import TestClient

from connectsafe.api.main import app
from connectsafe.api.ratelimit import SlidingWindowRateLimiter
from connectsafe.recommend.probability import compute_required_layover, estimate_success_probability


@pytest.fixture
def client():
    """Provides a TestClient for API integration tests."""
    return TestClient(app)


def test_health_endpoint(client):
    """Verify /health returns status, airports list, and data window (V-A2)."""
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert "data_window" in data
    assert "model_version" in data
    assert "airports" in data
    assert "ORD" in data["airports"]


def test_buffer_endpoint_valid_request(client):
    """Verify /buffer calculates required layover for valid inputs (V-A3)."""
    params = {
        "airport": "ORD",
        "arrival_hour": 14,
        "weekday": 2,
        "transfer_minutes": 60,
        "target": 0.95,
    }
    response = client.get("/buffer", params=params)
    assert response.status_code == 200
    data = response.json()
    assert data["required_layover_min"] >= 60
    assert data["target"] == 0.95
    assert data["transfer_minutes"] == 60
    assert "Statistical estimate" in data["notes"][0]


def test_buffer_endpoint_validation_errors(client):
    """Verify invalid inputs return 400 or 422 errors (V-A1)."""
    # Unsupported airport -> 400
    res_bad_airport = client.get(
        "/buffer", params={"airport": "XYZ", "arrival_hour": 10, "weekday": 1}
    )
    assert res_bad_airport.status_code == 400

    # Out-of-range arrival hour -> 422
    res_bad_hour = client.get(
        "/buffer", params={"airport": "ORD", "arrival_hour": 25, "weekday": 1}
    )
    assert res_bad_hour.status_code == 422

    # Out-of-range target probability -> 422
    res_bad_target = client.get(
        "/buffer", params={"airport": "ORD", "arrival_hour": 10, "weekday": 1, "target": 1.5}
    )
    assert res_bad_target.status_code == 422


def test_probability_monotonicity_in_layover():
    """Verify estimated success probability never decreases as layover grows (V-P1)."""
    alphas = [0.01, 0.05, 0.10, 0.20, 0.50]
    # Calibrated quantiles (non-decreasing)
    quantiles = np.array([-50.0, -35.0, -20.0, -10.0, 0.0])

    probs = []
    layovers = list(range(45, 240, 15))
    for L in layovers:
        p, _ = estimate_success_probability(quantiles, alphas, layover_min=L, transfer_min=60)
        probs.append(p)

    # Monotone non-decreasing assertion
    for i in range(len(probs) - 1):
        assert probs[i] <= probs[i + 1]


def test_layover_inversion_consistency():
    """Verify inversion achieves target probability within tolerance (V-P2)."""
    alphas = [0.01, 0.05, 0.10, 0.20, 0.50]
    quantiles = np.array([-50.0, -35.0, -20.0, -10.0, 0.0])

    res = compute_required_layover(quantiles, alphas, target_probability=0.95, transfer_min=60)
    assert res.required_layover_min > 60
    assert abs(res.achieved_probability - 0.95) <= 0.05


def test_rate_limiter_sliding_window():
    """Verify rate limiter blocks client when exceeding burst threshold (V-A4)."""
    limiter = SlidingWindowRateLimiter(max_requests_per_minute=3)
    client_ip = "192.168.1.100"

    assert limiter.is_allowed(client_ip) is True
    assert limiter.is_allowed(client_ip) is True
    assert limiter.is_allowed(client_ip) is True
    assert limiter.is_allowed(client_ip) is False  # 4th request blocked


def test_flights_endpoints(client):
    """Verify /flights and /flights/summary endpoints return expected structures."""
    res_list = client.get("/flights", params={"limit": 10})
    assert res_list.status_code == 200
    data = res_list.json()
    assert "total" in data
    assert "items" in data
    assert "limit" in data
    assert data["limit"] == 10

    res_summary = client.get("/flights/summary")
    assert res_summary.status_code == 200
    summary = res_summary.json()
    assert "total_flights" in summary
    assert summary["total_flights"] > 0
    assert "on_time_pct" in summary
