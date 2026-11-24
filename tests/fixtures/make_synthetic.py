"""Deterministic synthetic flight data generator for testing and CI pipelines."""

from __future__ import annotations

import datetime
from pathlib import Path

import numpy as np
import pandas as pd


# Generates a deterministic DataFrame of synthetic flight records matching the cleaned schema.
def generate_synthetic_flights(
    n_flights: int = 500,
    seed: int = 42,
    output_path: Path | str | None = None,
) -> pd.DataFrame:
    rng = np.random.default_rng(seed)

    carriers = ["AA", "UA", "DL", "WN", "B6", "AS"]
    hubs = ["ORD", "ATL"]
    spokes = ["DFW", "DEN", "LAX", "JFK", "SFO", "MIA", "SEA", "BOS"]

    base_date = datetime.date(2026, 1, 1)
    day_offsets = rng.integers(0, 30, size=n_flights)
    dates = [base_date + datetime.timedelta(days=int(i)) for i in day_offsets]

    origins: list[str] = []
    dests: list[str] = []
    for _ in range(n_flights):
        if rng.random() < 0.5:
            # Inbound to hub
            h = rng.choice(hubs)
            s = rng.choice(spokes)
            origins.append(s)
            dests.append(h)
        else:
            # Outbound from hub
            h = rng.choice(hubs)
            s = rng.choice(spokes)
            origins.append(h)
            dests.append(s)

    sched_dep_min = rng.integers(0, 1440, size=n_flights, dtype=np.int16)
    sched_block_min = rng.integers(60, 300, size=n_flights, dtype=np.int16)

    arr_sum = sched_dep_min + sched_block_min
    arr_crosses_midnight = arr_sum >= 1440
    sched_arr_min = (arr_sum % 1440).astype(np.int16)

    # Generate delays with heavy right tail (skewed log-normal + normal center)
    base_delays = rng.normal(loc=-2.0, scale=10.0, size=n_flights)
    late_shocks = rng.exponential(scale=25.0, size=n_flights) * (rng.random(size=n_flights) < 0.25)
    dep_delay_min = np.round(base_delays + late_shocks, 1).astype(np.float32)

    # Arrival delay is correlated with departure delay plus flight-time variance
    arr_delay_noise = rng.normal(loc=-3.0, scale=8.0, size=n_flights)
    arr_delay_min = np.round(dep_delay_min + arr_delay_noise, 1).astype(np.float32)

    carrier_choices = rng.choice(carriers, size=n_flights)
    flight_nums = rng.integers(100, 2999, size=n_flights).astype(str)
    tails = [f"N{rng.integers(100, 999)}CS" for _ in range(n_flights)]

    df = pd.DataFrame(
        {
            "flight_id": np.arange(1, n_flights + 1, dtype=np.int64),
            "flight_date": [d.isoformat() for d in dates],
            "carrier": carrier_choices,
            "flight_number": flight_nums,
            "tail_number": tails,
            "origin": origins,
            "dest": dests,
            "sched_dep_min": sched_dep_min,
            "sched_arr_min": sched_arr_min,
            "sched_block_min": sched_block_min,
            "arr_crosses_midnight": arr_crosses_midnight,
            "dep_delay_min": dep_delay_min,
            "arr_delay_min": arr_delay_min,
            "source_file": "synthetic_fixtures.csv",
            "synthetic": True,
        }
    )

    if output_path is not None:
        p = Path(output_path)
        p.parent.mkdir(parents=True, exist_ok=True)
        df.to_csv(p, index=False)

    return df


if __name__ == "__main__":
    out = Path(__file__).parent / "synthetic_flights.csv"
    generate_synthetic_flights(n_flights=1000, seed=42, output_path=out)
    print(f"Generated 1000 synthetic flights at {out}")
