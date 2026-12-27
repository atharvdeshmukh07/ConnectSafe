# ConnectSafe

ConnectSafe is a flight connection risk tool and travel assistant built for separate-ticket ("self-transfer") itineraries. When you book two flights on separate tickets, the second airline has no obligation to rebook you if the first flight lands late. Instead of relying on a flat "add 60 minutes" rule, ConnectSafe predicts a calibrated layover buffer from historical US BTS delay data, ranks onward flights by connection reliability and wait time, and answers airline policy questions with verified citations.

## How it works

1. **Buffer & risk modeling (`src/connectsafe/model/`, `src/connectsafe/recommend/`)**
   Trains a LightGBM quantile ensemble on historical US Bureau of Transportation Statistics (BTS) domestic flight data, then applies finite-sample conformal calibration. Given a target connection probability (e.g. 95%) and a transfer allowance $T$, it inverts the calibrated distribution to recommend a layover buffer.
2. **Flight ranking (`src/connectsafe/recommend/`)**
   Scores candidate onward flights from typical weekly schedules against the calibrated model, balancing connection success probability, expected wait time, and user preferences persisted in PostgreSQL.
3. **Policy RAG (`src/connectsafe/rag/`)**
   Runs hybrid search—dense (`MiniLM`) + lexical (`BM25`) combined with Reciprocal Rank Fusion (`k=60`)—over curated DOT and airline policy documents, and checks that quoted spans match the source text verbatim.
4. **Grounded agent & UI (`src/connectsafe/agent/`, `frontend/`)**
   A FastAPI backend exposes `/buffer`, `/rank`, `/policy/search`, and `/chat` to a Next.js 16 / TypeScript frontend. The chat agent uses `google-genai` (or a deterministic `FakeLLM` offline) and runs a mechanical number-grounding check before returning a response so it cannot invent statistics or times.

---

## Architecture

```mermaid
flowchart TD
    User["Traveler (Next.js UI)"] -->|HTTP /buffer, /rank, /policy/search, /chat| API["FastAPI"]
    API --> Agent["Agent Loop (google-genai / FakeLLM)"]
    API --> DB["PostgreSQL + pgvector"]
    Agent --> Tools["Tool Dispatcher"]

    Tools -->|get_buffer| Prob["Probability & Layover Inversion"]
    Prob --> Model["LightGBM Quantile Ensemble + Conformal Calibration"]

    Tools -->|rank_flights| Ranker["Flight Ranker"]
    Ranker --> Sched["Typical Weekly Schedule"]

    Tools -->|search_policy| RAG["Hybrid Search (MiniLM + BM25)"]
    RAG --> RRF["Reciprocal Rank Fusion (k=60)"]
    RRF --> Citer["Verbatim Citation Check"]

    Agent --> Ground["Number Grounding Check"]
    Ground --> User
```

---

## Evaluation results

Measured on held-out US BTS connection outcomes (`docs/results.json`, `n=123`).

### Buffer coverage & transfer allowance ($T$)

| Conformal Level ($1 - \alpha$) | Target Coverage | Empirical Held-Out Coverage |
|---|---|---|
| $\alpha = 0.01$ | 99.0% | 96.8% |
| $\alpha = 0.02$ | 98.0% | 91.9% |
| $\alpha = 0.05$ | 95.0% | 88.6% |
| $\alpha = 0.10$ | 90.0% | 85.4% |
| $\alpha = 0.20$ | 80.0% | 77.2% |
| $\alpha = 0.50$ | 50.0% | 54.5% |

| Transfer Allowance ($T$) | Fixed Rule B2 Success | Calibrated Model Success | Mean Recommended Layover |
|---|---|---|---|
| $T = 45$ min | 58.5% | 72.4% | 71.4 min |
| $T = 60$ min | 50.4% | 67.5% | 86.4 min |
| $T = 90$ min | 36.6% | 52.0% | 116.4 min |

At $T = 45$ min, the calibrated buffer reaches 72.4% connection success compared to 58.5% for the fixed-buffer rule.

### Onward flight dispatch policies (`n=123`)

| Policy | Success Rate (95% CI) | Mean Wait Minutes (95% CI) |
|---|---|---|
| Model Policy ($P \ge 0.95$) | 91.5% [88.5%, 94.4%] | 145.3m [137.8m, 152.9m] |
| Earliest Feasible | 90.1% [85.7%, 94.1%] | 133.3m [124.8m, 139.5m] |
| Fixed Buffer ($T + 60$m) | 98.0% [94.6%, 100.0%] | 165.5m [162.9m, 167.5m] |
| Longest Wait | 81.2% [74.5%, 88.5%] | 132.4m [120.3m, 144.6m] |

### Agent grounding

- **Mechanical number grounding rate**: 100.0% (any ungrounded number in a final turn is blocked).

---

## Repo layout

```text
ConnectSafe/
├── src/connectsafe/
│   ├── api/          # FastAPI routers (/buffer, /rank, /flights, /policy/search, /chat)
│   ├── agent/        # Tool loop, schemas, preference memory, number grounding
│   ├── data/         # BTS ingestion, DB migrations, connection builder
│   ├── evals/        # E1/E2/E6 evaluation runner
│   ├── model/        # Features, LightGBM quantile training, conformal calibration
│   ├── rag/          # Chunking, MiniLM embeddings, BM25 + RRF, citation verifier
│   ├── recommend/    # Probability inversion, weekly schedules, flight ranker
│   └── serving/      # Export and usage reporting
├── frontend/         # Next.js 16 + React 19 + TypeScript + Tailwind CSS app
├── policy/           # Curated DOT and airline policy documents
├── sql/              # PostgreSQL + pgvector SQL scripts
├── tests/            # Pytest suite
├── docs/             # Architecture notes, eval report, limitations, results.json
├── docker-compose.yml
├── Dockerfile
├── Makefile
└── pyproject.toml
```

---

## Setup & running

**Requirements:** Python 3.11+, Node.js 20+, and Docker / Docker Compose. A `GEMINI_API_KEY` is optional—the backend falls back to `FakeLLM` when no key is set so tests and local runs work offline.

### 1. Clone and create `.env`

```bash
git clone https://github.com/atharvdeshmukh07/ConnectSafe.git
cd ConnectSafe
```

- **macOS / Linux / WSL2:** `cp .env.example .env`
- **Windows (PowerShell):** `Copy-Item .env.example .env`

### 2. Run with Docker Compose (macOS, Linux, Windows)

Starts PostgreSQL (`pgvector/pgvector:pg16` on port `5433`) and the FastAPI backend (port `8000`):

```bash
docker compose up --build -d
```

Then start the frontend (port `3000`):

```bash
cd frontend
npm install
npm run dev
```

- Web UI: `http://localhost:3000`
- API docs: `http://localhost:8000/docs`

### 3. Local dev (without containerizing the API)

<details>
<summary>macOS / Linux / WSL2 (using Makefile)</summary>

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.lock

make up
make migrate

# Optional: run full data/model/RAG pipeline
make inspect && make load && make connections && make train && make rag-ingest

# Terminal 1: FastAPI backend (:8000)
make serve

# Terminal 2: Next.js frontend (:3000)
make frontend-dev
```

</details>

<details>
<summary>Windows (PowerShell)</summary>

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.lock

docker compose up -d db
$env:PYTHONPATH="src"
python -m connectsafe.data.migrate

# Optional: run full data/model/RAG pipeline
python -m connectsafe.data.inspect_raw
python -m connectsafe.data.load
python -m connectsafe.data.connections
python -m connectsafe.model.train
python -m connectsafe.rag.ingest

# Terminal 1: FastAPI backend (:8000)
$env:PYTHONPATH="src"
python -m uvicorn connectsafe.api.main:app --host 0.0.0.0 --port 8000

# Terminal 2: Next.js frontend (:3000)
cd frontend
npm install
npm run dev
```

</details>

### Tests & linting

- **macOS / Linux / WSL2:**
  ```bash
  make lint
  make test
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

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | Service health, model version, and loaded airports |
| `GET` | `/buffer` | Calibrated layover buffer and connection probability |
| `POST` | `/rank` | Onward flight ranking |
| `POST` | `/policy/search` | Hybrid policy search (MiniLM + BM25 + RRF) |
| `POST` | `/chat` | Grounded conversational agent turn |
| `POST` | `/feedback` | Binary user feedback (`+1` / `-1`) |

---

## Limitations

1. **US domestic data only** — trained and calibrated on US BTS domestic flights.
2. **Transfer allowance $T$ is an input** — e.g., 60 min for checked bags, not a measured terminal walking time.
3. **Cancellations & diversions excluded** — severe irregular-operations risk is underestimated by the delay-gap model.
4. **Sampled historical window** — seasonal and weather shifts can introduce drift.
5. **Observational, not causal** — probabilities reflect historical empirical associations.
6. **Typical schedules, not live inventory** — recommendations do not check real-time seat availability or pricing.
7. **Static policy snapshot** — RAG results reflect the curated DOT/airline corpus at ingestion time.
8. **Exchangeability assumption** — conformal guarantees hold under exchangeability and require periodic recalibration as schedules or weather patterns shift.

More detail in [`docs/architecture.md`](docs/architecture.md), [`docs/eval_report.md`](docs/eval_report.md), [`docs/limitations.md`](docs/limitations.md), and [`docs/FINAL_REPORT.md`](docs/FINAL_REPORT.md).
