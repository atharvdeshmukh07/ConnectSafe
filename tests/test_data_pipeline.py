"""Tests for data inspection, cleaning rules, and schema validation (V-D3 to V-D8)."""

from pathlib import Path

import numpy as np
import pandas as pd

from connectsafe.data.inspect_raw import inspect_file
from connectsafe.data.load import clean_flight_dataframe


def test_inspect_file_on_synthetic_fixture():
    """Verify inspection utility identifies required flight concepts (V-D3, V-D4)."""
    fixture_path = Path("tests/fixtures/synthetic_flights.csv")
    assert fixture_path.exists()

    summary = inspect_file(fixture_path)
    assert summary["row_count"] >= 500
    assert summary["distinct_dates"] > 0
    assert len(summary["missing_concepts"]) == 0
    assert "flight_date" in summary["mapped_columns"]
    assert "origin" in summary["mapped_columns"]
    assert "dest" in summary["mapped_columns"]


def test_cleaning_drops_cancelled_and_diverted_flights():
    """Verify cancelled/diverted flights are filtered and reported (V-D8)."""
    raw_data = pd.DataFrame(
        {
            "FlightDate": [
                "2026-01-01",
                "2026-01-01",
                "2026-01-01",
                "2026-01-01",
                "2026-01-01",
            ],
            "Reporting_Airline": ["UA", "AA", "DL", "WN", "B6"],
            "Flight_Number_Reporting_Airline": ["101", "102", "103", "104", "105"],
            "Origin": ["ORD", "ORD", "ATL", "ORD", "ORD"],
            "Dest": ["DFW", "ATL", "LAX", "JFK", "BOS"],
            "CRSDepTime": [900, 1000, 1100, 1200, 1300],
            "CRSArrTime": [1100, 1300, 1400, 1500, 1600],
            "DepDelay": [5.0, 10.0, 5.0, -2.0, np.nan],
            "ArrDelay": [2.0, 15.0, 5.0, -1.0, 3.0],
            "Cancelled": [0, 1, 0, 0, 0],
            "Diverted": [0, 0, 1, 0, 0],
        }
    )

    cleaned_df, drop_stats = clean_flight_dataframe(
        raw_data, source_file_name="test_raw.csv", target_airports=["ORD", "ATL"]
    )

    assert drop_stats["dropped_cancelled"] == 1
    assert drop_stats["dropped_diverted"] == 1
    assert drop_stats["dropped_missing_delays"] == 1

    # Row 0 and Row 3 remain (valid, un-cancelled, un-diverted, non-null delays)
    assert len(cleaned_df) == 2
    assert cleaned_df.iloc[0]["flight_number"] == "101"
    assert cleaned_df.iloc[0]["sched_dep_min"] == 540  # 9:00 = 540 mins
    assert cleaned_df.iloc[0]["sched_arr_min"] == 660  # 11:00 = 660 mins
    assert cleaned_df.isnull().sum().sum() == 0  # Zero nulls (V-D6)
