"""Tests for serving tables export, size constraints, and usage reporting (V-X1, V-X2, V-X3)."""

from fastapi.testclient import TestClient

from connectsafe.api.main import app
from connectsafe.serving.export import FREE_TIER_LIMIT_BYTES, export_serving_tables
from connectsafe.serving.usage_report import generate_usage_report


def test_export_serving_tables_idempotency_and_size(tmp_path):
    """Verify export is idempotent and stays strictly within free hosting limits (V-X1, V-X2)."""
    backup1 = tmp_path / "export1.json"
    backup2 = tmp_path / "export2.json"

    # Run 1
    res1 = export_serving_tables(backup_file=backup1)
    assert res1["status"] == "success"
    assert res1["within_limit"] is True
    assert res1["total_bytes"] <= FREE_TIER_LIMIT_BYTES

    # Run 2 (Idempotency)
    res2 = export_serving_tables(backup_file=backup2)
    assert res2["status"] == "success"
    assert res1["tables_exported"] == res2["tables_exported"]
    assert res1["row_counts"] == res2["row_counts"]


def test_api_runs_with_serving_db_and_models():
    """Verify core API endpoints operate with compact serving setup (V-X3)."""
    client = TestClient(app)

    # Health check
    h_res = client.get("/health")
    assert h_res.status_code == 200
    assert h_res.json()["status"] == "ok"

    # Buffer calculation
    b_res = client.get("/buffer?airport=ORD&arrival_hour=14&weekday=2&transfer_minutes=60")
    assert b_res.status_code == 200
    assert "required_layover_min" in b_res.json()

    # Ranking endpoint
    r_res = client.post(
        "/rank",
        json={"airport": "ORD", "arrival_minutes": 600, "weekday": 2},
    )
    assert r_res.status_code == 200
    assert "recommended" in r_res.json()


def test_usage_report_honest_counts():
    """Verify usage report produces honest zero counts on clean state (§S9.4)."""
    rep = generate_usage_report("postgresql://fake_user:fake_pass@localhost:5432/fake_db")
    assert rep["total_chats"] == 0
    assert rep["unique_anonymous_users"] == 0
    assert rep["positive_feedback_thumbs_up"] == 0
    assert rep["negative_feedback_thumbs_down"] == 0
