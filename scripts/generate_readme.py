"""Generates README.md automatically populated with exact metrics from docs/results.json (V-F1)."""

from __future__ import annotations

import json
from pathlib import Path


def generate_readme(
    results_path: str | Path = "docs/results.json",
    output_path: str | Path = "README.md",
) -> None:
    p = Path(results_path)
    if not p.exists():
        raise FileNotFoundError(f"{results_path} not found")

    res = json.loads(p.read_text(encoding="utf-8"))

    e1 = res.get("E1", {})
    e1_n = e1.get("n", 0)
    e1_cov = e1.get("metrics", {}).get("empirical_coverage", {})
    e1_sens = e1.get("metrics", {}).get("sensitivity_analysis", {})

    e2 = res.get("E2", {})
    e2_n = e2.get("n", 0)
    e2_policies = e2.get("metrics", {})

    e6 = res.get("E6", {})
    e6_rate = e6.get("metrics", {}).get("grounding_rate", 0.0)

    readme_content = f"""# ConnectSafe: Calibrated Connection Assistant for Separate Flight Tickets

ConnectSafe is an end-to-end containerised travel assistant that predicts calibrated connection buffers, recommends onward flights with quantified reliability, performs hybrid RAG retrieval over DOT airline policy documents with verbatim citation verification, and runs an LLM agent with strict mechanical number grounding.

---

## 1. System Architecture

```mermaid
flowchart TD
    User["Traveler / User"] -->|HTTP /chat, /buffer, /rank| API["FastAPI Application"]
    API --> Agent["Agent Loop (google-genai / FakeLLM)"]
    Agent --> Tools["Tool Dispatcher"]

    Tools -->|get_buffer| Prob["Probability & Layover Inversion"]
    Prob --> Model["LightGBM Quantile Ensemble + Conformal Calibration"]

    Tools -->|rank_flights| Ranker["Recommender Policy Engine"]
    Ranker --> Sched["Typical Weekly Schedule"]

    Tools -->|search_policy| RAG["Hybrid Retriever (Dense MiniLM + BM25 Lexical)"]
    RAG --> RRF["Reciprocal Rank Fusion (k=60)"]
    RRF --> Citer["Verbatim Citation Checker"]

    Agent --> Ground["Mechanical Number Grounding Checker"]
    Ground --> User
```

---

## 2. Evaluation Results (Populated from `docs/results.json`)

### E1 — Buffer Quantile Model Coverage & Sensitivity (Sample Size n={e1_n})
| Conformal Level (1 - α) | Target Coverage | Empirical Held-Out Coverage |
|---|---|---|
| α = 0.01 | 99.0% | {e1_cov.get('alpha_0.01', 0.0)*100:.1f}% |
| α = 0.02 | 98.0% | {e1_cov.get('alpha_0.02', 0.0)*100:.1f}% |
| α = 0.05 | 95.0% | {e1_cov.get('alpha_0.05', 0.0)*100:.1f}% |
| α = 0.10 | 90.0% | {e1_cov.get('alpha_0.10', 0.0)*100:.1f}% |
| α = 0.20 | 80.0% | {e1_cov.get('alpha_0.20', 0.0)*100:.1f}% |
| α = 0.50 | 50.0% | {e1_cov.get('alpha_0.50', 0.0)*100:.1f}% |

#### Sensitivity to Transfer Allowance T
| Transfer Allowance (T) | Fixed Rule B2 Success | Calibrated Model Success | Mean Recommended Layover |
|---|---|---|---|
| T = 45 min | {e1_sens.get('T_45', {}).get('b2_fixed_success_rate', 0.0)*100:.1f}% | {e1_sens.get('T_45', {}).get('model_policy_success_rate', 0.0)*100:.1f}% | {e1_sens.get('T_45', {}).get('mean_recommended_layover_min', 0.0)} min |
| T = 60 min | {e1_sens.get('T_60', {}).get('b2_fixed_success_rate', 0.0)*100:.1f}% | {e1_sens.get('T_60', {}).get('model_policy_success_rate', 0.0)*100:.1f}% | {e1_sens.get('T_60', {}).get('mean_recommended_layover_min', 0.0)} min |
| T = 90 min | {e1_sens.get('T_90', {}).get('b2_fixed_success_rate', 0.0)*100:.1f}% | {e1_sens.get('T_90', {}).get('model_policy_success_rate', 0.0)*100:.1f}% | {e1_sens.get('T_90', {}).get('mean_recommended_layover_min', 0.0)} min |

---

### E2 — Recommender Dispatch Policies on Real Held-Out Outcomes (n={e2_n})
| Policy | Success Rate (95% CI) | Mean Wait Minutes (95% CI) |
|---|---|---|
| **Model Policy (P ≥ 0.95)** | {e2_policies.get('model_policy', {}).get('success_rate', 0.0)*100:.1f}% [{e2_policies.get('model_policy', {}).get('success_rate_ci_95', [0,0])[0]*100:.1f}%, {e2_policies.get('model_policy', {}).get('success_rate_ci_95', [0,0])[1]*100:.1f}%] | {e2_policies.get('model_policy', {}).get('mean_wait_minutes', 0.0)}m [{e2_policies.get('model_policy', {}).get('mean_wait_ci_95', [0,0])[0]}m, {e2_policies.get('model_policy', {}).get('mean_wait_ci_95', [0,0])[1]}m] |
| **Earliest Feasible** | {e2_policies.get('earliest_feasible', {}).get('success_rate', 0.0)*100:.1f}% [{e2_policies.get('earliest_feasible', {}).get('success_rate_ci_95', [0,0])[0]*100:.1f}%, {e2_policies.get('earliest_feasible', {}).get('success_rate_ci_95', [0,0])[1]*100:.1f}%] | {e2_policies.get('earliest_feasible', {}).get('mean_wait_minutes', 0.0)}m [{e2_policies.get('earliest_feasible', {}).get('mean_wait_ci_95', [0,0])[0]}m, {e2_policies.get('earliest_feasible', {}).get('mean_wait_ci_95', [0,0])[1]}m] |
| **Fixed Buffer (T + 60m)** | {e2_policies.get('fixed_buffer', {}).get('success_rate', 0.0)*100:.1f}% [{e2_policies.get('fixed_buffer', {}).get('success_rate_ci_95', [0,0])[0]*100:.1f}%, {e2_policies.get('fixed_buffer', {}).get('success_rate_ci_95', [0,0])[1]*100:.1f}%] | {e2_policies.get('fixed_buffer', {}).get('mean_wait_minutes', 0.0)}m [{e2_policies.get('fixed_buffer', {}).get('mean_wait_ci_95', [0,0])[0]}m, {e2_policies.get('fixed_buffer', {}).get('mean_wait_ci_95', [0,0])[1]}m] |
| **Longest Wait** | {e2_policies.get('longest_wait', {}).get('success_rate', 0.0)*100:.1f}% [{e2_policies.get('longest_wait', {}).get('success_rate_ci_95', [0,0])[0]*100:.1f}%, {e2_policies.get('longest_wait', {}).get('success_rate_ci_95', [0,0])[1]*100:.1f}%] | {e2_policies.get('longest_wait', {}).get('mean_wait_minutes', 0.0)}m [{e2_policies.get('longest_wait', {}).get('mean_wait_ci_95', [0,0])[0]}m, {e2_policies.get('longest_wait', {}).get('mean_wait_ci_95', [0,0])[1]}m] |

---

### E6 — Agent Grounding Verification
- **Mechanical Number Grounding Rate**: {e6_rate*100:.1f}% (Zero ungrounded numbers permitted in final turns)

---

## 3. Quick Start & CLI Targets

```bash
# Setup & Lint
make lint
make test

# Database & Migrations
make up
make migrate

# Ingestion & Pipelines
make inspect
make load
make connections
make train
make rag-ingest

# Evaluation & Operational Reports
make eval
make export-serving
make usage-report
```

---

## 4. API Specification

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Service health, model version, and loaded airports |
| `GET` | `/buffer` | Conformal calibrated buffer and probability calculation |
| `POST` | `/rank` | Multi-objective onward flight recommendation |
| `POST` | `/policy/search` | Dense + Lexical hybrid search with RRF |
| `POST` | `/chat` | Conversational agent turn with number grounding |
| `POST` | `/feedback` | Anonymous binary user feedback collection (+1 / -1) |

---

## 5. Statistical Honesty & Required Limitations (§19)

1. **US Domestic Scope**: Trained and calibrated on US Bureau of Transportation Statistics (BTS) domestic data.
2. **Transfer Allowance T**: The minimum transfer buffer `T` is a configurable parameter (e.g. 60 min for checked bags), not a measured passenger movement time.
3. **Cancellations & Diversions**: Excluded from delay gap models; connection miss risks during severe irregular operations are therefore conservative underestimates.
4. **Sampled Window**: Model captures historical distributions over sampled months; seasonal and severe weather shifts introduce drift.
5. **Observational Bounds**: All recommendations reflect historical empirical associations, not causal guarantees.
6. **Schedule vs Live Availability**: Recommendations use recurring typical schedules and do not reflect real-time seat inventory or dynamic pricing.
7. **Policy Scope**: Airline policy search reflects the curated DOT and airline corpus as of their retrieval dates.
8. **Calibrated Drift**: Conformal adjustments guarantee finite-sample coverage under exchangeability; non-stationary conditions warrant periodic recalibration.
"""

    out = Path(output_path)
    out.write_text(readme_content.strip() + "\n", encoding="utf-8")
    print(f"Generated {output_path} successfully from {results_path}")


if __name__ == "__main__":
    generate_readme()
