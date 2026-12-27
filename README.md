# ConnectSafe

**Calibrated Connection Risk Modeling, Flight Recommendation & Citation-Verified Policy Assistant for Separate-Ticket Travel**

ConnectSafe is an end-to-end, containerized ML and LLM application built for self-transfer / separate-ticket travelers. Unlike single-ticket itineraries, separate tickets carry no airline protection if the first flight is delayed. ConnectSafe replaces static "add 60 minutes" rules with **conformal-calibrated layover buffers**, **multi-objective onward flight ranking**, **hybrid RAG over DOT and airline policy documents**, and a **tool-using conversational agent with 100% mechanical number grounding**.

---

## Key Engineering Highlights

- **Conformal-Calibrated Quantile Ensemble (`src/connectsafe/model/`)**: Trains LightGBM quantile models on US BTS historical flight delay data and applies finite-sample conformal calibration to invert a target connection success probability into a calibrated buffer recommendation.
- **Multi-Objective Flight Recommender (`src/connectsafe/recommend/`)**: Ranks onward flights by calibrated connection probability, expected wait time, and user-persisted preferences stored in PostgreSQL.
- **Hybrid RAG + Verbatim Citation Verification (`src/connectsafe/rag/`)**: Combines dense (`MiniLM`) and lexical (`BM25`) retrieval via Reciprocal Rank Fusion (`k=60`) over DOT and airline policy documents, enforcing verbatim quote verification.
- **Mechanically Grounded LLM Agent (`src/connectsafe/agent/`)**: Uses `google-genai` (with an offline `FakeLLM` fallback for deterministic testing) and a strict post-generation number-grounding checker so zero ungrounded numbers appear in final responses.
- **Full-Stack Web UI (`frontend/`)**: Next.js 16, React 19, TypeScript, and Tailwind CSS interface with form validation (`react-hook-form`), shareable URLs, transfer planning (`PlanTransferView`), flight ranking (`FlightBoardView`), policy search (`PassengerRightsView`), and conversational chat (`AssistantView`).

---

## System Architecture

```mermaid
flowchart TD
    User["Traveler / Browser (Next.js UI)"] -->|HTTP /chat, /buffer, /rank, /policy/search| API["FastAPI Application"]
    API --> Agent["Agent Loop (google-genai / FakeLLM)"]
    API --> DB["PostgreSQL + pgvector"]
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

## Evaluation Results

Evaluated on held-out US BTS connection outcomes (`docs/results.json`, `n=123`).

### E1 — Buffer Quantile Model Coverage & Transfer Allowance Sensitivity

| Conformal Level ($1 - \alpha$) | Target Coverage | Empirical Held-Out Coverage |
|---|---|---|
| $\alpha = 0.01$ | 99.0% | 96.8% |
| $\alpha = 0.02$ | 98.0% | 91.9% |
| $\alpha = 0.05$ | 95.0% | 88.6% |
| $\alpha = 0.10$ | 90.0% | 85.4% |
| $\alpha = 0.20$ | 80.0% | 77.2% |
| $\alpha = 0.50$ | 50.0% | 54.5% |

#### Sensitivity to Transfer Allowance ($T$)

| Transfer Allowance ($T$) | Fixed Rule B2 Success | Calibrated Model Success | Mean Recommended Layover |
|---|---|---|---|
| $T = 45$ min | 58.5% | **72.4%** | 71.4 min |
| $T = 60$ min | 50.4% | **67.5%** | 86.4 min |
| $T = 90$ min | 36.6% | **52.0%** | 116.4 min |

> At $T = 45$ min, calibrated buffers improve connection success by **+13.9 percentage points** over the fixed-buffer baseline.

### E2 — Recommender Dispatch Policies on Held-Out Outcomes (`n=123`)

| Policy | Success Rate (95% CI) | Mean Wait Minutes (95% CI) |
|---|---|---|
| **Model Policy ($P \ge 0.95$)** | 91.5% [88.5%, 94.4%] | 145.3m [137.8m, 152.9m] |
| **Earliest Feasible** | 90.1% [85.7%, 94.1%] | 133.3m [124.8m, 139.5m] |
| **Fixed Buffer ($T + 60$m)** | 98.0% [94.6%, 100.0%] | 165.5m [162.9m, 167.5m] |
| **Longest Wait** | 81.2% [74.5%, 88.5%] | 132.4m [120.3m, 144.6m] |

### E6 — Agent Grounding Verification

- **Mechanical Number Grounding Rate**: **100.0%** (zero ungrounded numbers permitted in final turns).

---

## Project Structure

```text
ConnectSafe/
├── src/connectsafe/
│   ├── api/          # FastAPI routes (/buffer, /rank, /flights, /policy/search, /chat)
│   ├── agent/        # Tool-calling loop, schemas, preference memory, number grounding
│   ├── data/         # BTS ingestion, schema migrations, connection builder
│   ├── evals/        # Evaluation suites (E1, E2, E6) and runner
│   ├── model/        # Feature engineering, LightGBM quantile training, conformal calibration
│   ├── rag/          # Chunking, MiniLM embeddings, BM25 + RRF retrieval, citation verifier
│   ├── recommend/    # Probability inversion, weekly schedule, flight ranking
│   └── serving/      # Serving exports and usage reporting
├── frontend/         # Next.js 16 + React 19 + TypeScript + Tailwind CSS web app
├── policy/           # Curated DOT and airline policy corpus
├── sql/              # PostgreSQL + pgvector initialization & migration SQL
├── tests/            # Pytest unit & integration suite
├── docs/             # Architecture, eval reports, limitations, and results.json
├── docker-compose.yml
├── Dockerfile
├── Makefile
└── pyproject.toml
```

---

## Setup & Running (macOS, Linux & Windows)

### Prerequisites

- **Python** 3.11+
- **Node.js** 20+ and `npm`
- **Docker** & **Docker Compose** (for PostgreSQL + `pgvector`, or full containerized run)
- **Gemini API Key** *(optional)*: Set `GEMINI_API_KEY` in `.env` for live LLM responses; offline/testing runs work without it using `FakeLLM`.

### 1. Clone & Configure Environment

```bash
git clone https://github.com/atharvdeshmukh07/ConnectSafe.git
cd ConnectSafe
```

Copy `.env.example` to `.env`:

- **macOS / Linux / Git Bash / WSL2:**
  ```bash
  cp .env.example .env
  ```
- **Windows (PowerShell):**
  ```powershell
  Copy-Item .env.example .env
  ```

---

### Option A: Docker Compose (Recommended — Identical on macOS, Linux & Windows)

1. Start PostgreSQL (`pgvector/pgvector:pg16` on port `5433`) and the FastAPI server (port `8000`):
   ```bash
   docker compose up --build -d
   ```
2. Start the Next.js frontend (port `3000`):
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
3. Open **http://localhost:3000** for the web UI, or **http://localhost:8000/docs** for the FastAPI OpenAPI docs.

---

### Option B: Local Development (Backend + Frontend)

#### Step 1: Create Python Virtual Environment & Install Dependencies

- **macOS / Linux / WSL2:**
  ```bash
  python3 -m venv .venv
  source .venv/bin/activate
  pip install -r requirements.lock
  ```
- **Windows (PowerShell):**
  ```powershell
  python -m venv .venv
  .\.venv\Scripts\Activate.ps1
  pip install -r requirements.lock
  ```

#### Step 2: Start Database & Run Migrations

- **macOS / Linux / WSL2 (using `Makefile`):**
  ```bash
  make up
  make migrate
  ```
- **Windows (PowerShell):**
  ```powershell
  docker compose up -d db
  $env:PYTHONPATH="src"
  python -m connectsafe.data.migrate
  ```

#### Step 3: Data, Model & RAG Pipeline *(optional if using prebuilt artifacts in `models/`)*

- **macOS / Linux / WSL2:**
  ```bash
  make inspect
  make load
  make connections
  make train
  make rag-ingest
  ```
- **Windows (PowerShell):**
  ```powershell
  $env:PYTHONPATH="src"
  python -m connectsafe.data.inspect_raw
  python -m connectsafe.data.load
  python -m connectsafe.data.connections
  python -m connectsafe.model.train
  python -m connectsafe.rag.ingest
  ```

#### Step 4: Run Backend & Frontend

- **macOS / Linux / WSL2:**
  ```bash
  # Terminal 1 — FastAPI backend (http://localhost:8000)
  make serve

  # Terminal 2 — Next.js frontend (http://localhost:3000)
  make frontend-dev
  ```
- **Windows (PowerShell):**
  ```powershell
  # Terminal 1 — FastAPI backend (http://localhost:8000)
  $env:PYTHONPATH="src"
  python -m uvicorn connectsafe.api.main:app --host 0.0.0.0 --port 8000

  # Terminal 2 — Next.js frontend (http://localhost:3000)
  cd frontend
  npm install
  npm run dev
  ```

---

## Testing & Linting

- **macOS / Linux / WSL2:**
  ```bash
  make lint   # runs ruff check, ruff format --check, and frontend eslint
  make test   # runs pytest with OMP_NUM_THREADS=1
  ```
- **Windows (PowerShell):**
  ```powershell
  python -m ruff check src tests
  python -m ruff format --check src tests
  cd frontend; npm run lint; cd ..

  $env:OMP_NUM_THREADS="1"
  python -m pytest -q
  ```

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Service health, model version, and loaded airports |
| `GET` | `/buffer` | Conformal-calibrated buffer and connection probability |
| `POST` | `/rank` | Multi-objective onward flight recommendation |
| `POST` | `/policy/search` | Dense + lexical hybrid search with RRF and citation check |
| `POST` | `/chat` | Conversational agent turn with mechanical number grounding |
| `POST` | `/feedback` | Anonymous binary user feedback collection (`+1` / `-1`) |

Example health check:

```bash
curl http://localhost:8000/health
```

---

## Statistical Honesty & Known Limitations

1. **US Domestic Scope**: Trained and calibrated on US Bureau of Transportation Statistics (BTS) domestic data.
2. **Transfer Allowance ($T$)**: The minimum transfer buffer $T$ is a configurable parameter (e.g., 60 min for checked bags), not a measured passenger movement time.
3. **Cancellations & Diversions**: Excluded from delay gap models; connection miss risks during severe irregular operations are therefore conservative underestimates.
4. **Sampled Window**: Captures historical distributions over sampled months; seasonal and severe weather shifts introduce drift.
5. **Observational Bounds**: Recommendations reflect historical empirical associations, not causal guarantees.
6. **Schedule vs. Live Availability**: Recommendations use recurring typical schedules and do not reflect real-time seat inventory or dynamic pricing.
7. **Policy Scope**: Airline policy search reflects the curated DOT and airline corpus as of its retrieval dates.
8. **Calibrated Drift**: Conformal adjustments guarantee finite-sample coverage under exchangeability; non-stationary conditions warrant periodic recalibration.

For deeper technical details, see [`docs/architecture.md`](docs/architecture.md), [`docs/eval_report.md`](docs/eval_report.md), [`docs/limitations.md`](docs/limitations.md), and [`docs/FINAL_REPORT.md`](docs/FINAL_REPORT.md).
