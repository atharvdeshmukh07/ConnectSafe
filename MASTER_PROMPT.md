# ConnectSafe — Master Build Prompt (for autonomous execution)

> **How to use this file.** Give this whole file to the coding agent (Antigravity) as the task. The companion file `PROJECT_GUIDE.md` is the research dictionary: the agent should read it for definitions, formulas, validation IDs and rationale whenever this file points to it (for example "see Guide §7"). This file says *what to do and in what order*. The guide says *why* and *what the words mean*.
>
> **Execution mode.** Work autonomously through the phases below in order. Do not ask questions unless a Halt Condition in §3 fires. Commit after every slice (§4.4). Never push. Never invent numbers, APIs, columns or library behaviour.

---

## 1. Mission and problem statement

### 1.1 The problem in plain words

A traveller books two **separate tickets** (a "self-transfer"): for example airline A lands at a hub, and airline B departs from the same hub later. If flight A is late and the traveller misses flight B, airline B generally has no duty to rebook and nobody compensates the traveller. The traveller must choose the layover buffer alone. Public advice is a rule of thumb ("allow 3 to 6 hours", "add an hour"). Nobody, as far as the research for this project found, gives a **tested, per-airport, per-time-of-day, calibrated** answer.

### 1.2 The question the product answers

> "How many minutes do I need between these two flights to have (for example) a 95% chance of making the connection, and which onward flight should I book?"

### 1.3 What the product is

**ConnectSafe** is a containerised service with five parts:

1. **Buffer model** — a calibrated statistical model that estimates the distribution of the gap between flight 2's departure delay and flight 1's arrival delay, trained on US Bureau of Transportation Statistics (BTS) on-time data. From it we derive the probability of making a connection at any layover and the buffer needed for a target probability.
2. **Recommender** — ranks onward flights from a typical-schedule table by risk, wait time and the user's saved preferences, with reasons.
3. **Policy search (RAG)** — retrieval-augmented answers about rules (check-in cut-offs, baggage re-check, rights on separate tickets) from a small hand-curated corpus, with verified citations.
4. **Agent** — an LLM (Gemini free tier via `google-genai`) that extracts a structured itinerary from free text, calls tools (`get_buffer`, `rank_flights`, `search_policy`, `save_preference`), remembers user preferences in PostgreSQL, and explains results using only numbers returned by tools.
5. **Evaluation and deployment** — automatic evaluation suites (extraction, tool use, retrieval, citation validity, number consistency, recommender outcomes), Docker Compose locally, CI, and a cloud deployment with usage and feedback logging.

### 1.3.1 Product name and scope boundary

- Name: `connectsafe`. Python package: `connectsafe`.
- **US domestic flights only.** The method generalises, the data does not.
- The product gives **statistical estimates, not guarantees**, and must say so in every user-facing answer that contains a probability.

### 1.4 Why this project exists (so you can make good trade-off decisions)

The project is a portfolio piece for a Software Engineering internship that screens for: hands-on LLM work (prompting, tool use, structured outputs); picking up new tools from documentation; a recommender or search system built end to end; RAG or LLM evaluations; a live product used by real people; Docker or cloud deployment; and the skills PostgreSQL, SQL, Python, machine learning, embeddings and APIs. When a design choice is unclear, choose the option that is **more honest, more testable and more reproducible**, not the flashier one.

---

## 2. Success criteria and non-goals

### 2.1 Definition of done (all must be true)

| ID | Criterion | How it is checked |
|---|---|---|
| DONE-1 | `docker compose up` brings up a working stack from a clean checkout | Fresh clone test in P10 |
| DONE-2 | Buffer model is trained with a **date-based** split, with a passing leakage test | `tests/test_split_leakage.py` |
| DONE-3 | Calibrated coverage on the **test period** is reported against the target for every quantile level, with baselines | `make eval` report `E1` |
| DONE-4 | Recommender is evaluated on **real historical outcomes** against baselines | Report `E2` |
| DONE-5 | RAG answers carry citations that are mechanically verified | Report `E3` |
| DONE-6 | Agent uses ≥ 4 tools, validates structured output, remembers preferences | Report `E4`, `E5` |
| DONE-7 | Every number in an agent answer is traceable to a tool result or the user message | Report `E6` |
| DONE-8 | CI is green (lint, tests, sample-data pipeline, image build) | GitHub Actions |
| DONE-9 | README contains only numbers produced by the code | `docs/results.json` is the single source |
| DONE-10 | Git history shows one commit per slice with validation evidence in the message body | `git log` review |

### 2.2 Non-goals (do not build these)

- Live flight prices, availability or booking.
- International flights, passenger transit-time modelling, immigration times.
- User accounts or authentication (anonymous UUID only).
- Fine-tuning any LLM or embedding model.
- A polished front end (one plain HTML page is enough).

---

## 3. Preconditions and Halt Conditions

### 3.1 The user supplies these before the run

| Item | Location | Notes |
|---|---|---|
| 3 consecutive months of BTS "Reporting Carrier On-Time Performance" CSVs | `./data/raw/*.csv` (or `.zip`) | Downloaded manually, one month at a time, from the BTS TranStats site. Do not scrape. |
| About 15 policy pages as Markdown | `./policy/*.md` | Each file starts with a front-matter block (see Appendix D) giving `source_url`, `retrieved_on`, `publisher`, `licence_note`. Prefer US government sources. Short excerpts only. |
| `.env` file | repo root | Contains `GEMINI_API_KEY` and database passwords (see Appendix B). Never committed. |
| Docker Desktop running; Git installed with `user.name` and `user.email` configured | machine | |
| Evaluation inputs | `./eval/*.json` | The user writes these during the run; the agent creates empty templates in P0 and **must not invent evaluation labels**. If a file is still a template when its evaluation runs, the evaluation reports `SKIPPED (no labels)` rather than fabricating data. |

### 3.2 Halt Conditions (stop and report; do not improvise)

The agent halts and writes `HALT.md` explaining what it needs when:

- **H1.** `./data/raw` has no CSV files, or fewer than 2 distinct months, or the files do not contain the expected fields after the inspection step (§8.2).
- **H2.** `git config user.name` or `user.email` is empty (do not set them; ask the user).
- **H3.** The Docker daemon is unavailable.
- **H4.** `GEMINI_API_KEY` is missing **and** the current phase is P7 or later. (Earlier phases do not need it.)
- **H5.** A validation gate fails twice after a genuine fix attempt and the cause is not understood. Write what was tried, the evidence, and the leading hypothesis.
- **H6.** Any instruction would require committing a secret, raw data or force-pushing.

For all other uncertainty, use the verification rule: check the official documentation or inspect the real data, then decide, and record the decision in `docs/decisions/` (see §4.6).

---

## 4. Operating contract

### 4.1 Honesty rules (non-negotiable)

1. **Never invent** APIs, methods, columns, configuration keys, package names or library behaviour. If unsure, check the library's installed version (`pip show`, `help()`, source) or official docs, and note the source in the commit body.
2. **Never invent results.** Every number in the README, reports or API explanations must come from running the code. If a result is surprising or bad, report it as is.
3. **Never silently change an API contract** (§11). If a change is needed, add a new version and record a decision.
4. **State limitations where results are shown** (§19).
5. **Do not claim verification that was not performed.** Slice reports (§4.5) say exactly which steps ran.

### 4.2 Autonomy

- Proceed without asking unless a Halt Condition fires.
- Make reasonable defaults, and record each non-trivial default in a decision file.
- Do not add scope. If you see something valuable outside scope, add one line to `docs/backlog.md` and move on.

### 4.3 Slices

A **slice** is the smallest change that delivers one complete observable behaviour and can pass its own tests and a real check. It has one reason to change and fits in one commit. If it cannot be tested without the next slice, it is too small. If its commit message needs "and", it is too big.

**Every slice follows five steps, in order:**

1. **Clarify** — only if a Halt Condition applies; otherwise skip.
2. **Implement** the slice.
3. **Test** — write and run automated tests. For pure logic, write the tests first.
4. **Check in practice** — run the real thing (a SQL query against the real database, an HTTP call to the running API, a container start). Not just unit tests.
5. **Commit** — only after `make check` passes (§4.4).

Do not start the next slice until steps 3 and 4 pass for the current one. If they fail, fix inside the same slice. Do not carry known failures forward.

### 4.4 Commit protocol

- At the very start of P0: if the directory is not a git repository, run `git init -b main`. Never change global git config.
- Create `.gitignore` **before** the first commit (§7).
- **One commit per slice.** Use Conventional Commit style: `type(scope): imperative summary`. Types: `feat`, `fix`, `test`, `docs`, `chore`, `build`, `ci`, `refactor`, `perf`.
- The body must list: what changed, which validation IDs ran and their result, and any decision file created. Example in Appendix C.
- Run `make check` (lint + type check where configured + unit tests) before every commit. A red `make check` means no commit.
- **Never** use `--no-verify`, `--force`, `reset --hard`, `clean -fd`, or rewrite history. Prefer a new commit over amending. You may amend only the immediately previous commit, only if it has not been built on, and only to fix a mistake in that same slice.
- **Never** commit: `.env`, raw BTS data, model artifacts larger than 5 MB, API keys, database dumps. Only the small synthetic fixtures in `tests/fixtures/` and the policy Markdown files may be committed as data.
- **Never push** and never open pull requests. Pushing is the user's decision.
- Create a lightweight tag at each milestone: `milestone-A` (end of P4), `milestone-B` (end of P6), `milestone-C` (end of P10).

### 4.5 Slice report

After each commit, append a block to `docs/progress.md`:

```
## Slice <id> — <title>   (<commit short hash>)
Steps: implement ✔ | tests ✔ (n passed) | practice check ✔ (<what was run>) | commit ✔
Validations: V-xx ✔, V-yy ✔
Decisions: docs/decisions/00N-....md (if any)
Notes / surprises: ...
```

If any step was not done, mark it ✘ and say why. Do not mark a step ✔ that you did not perform.

### 4.6 Decision records

For every non-trivial choice (library, algorithm, threshold, schema change, rejected alternative) create `docs/decisions/NNN-title.md` with: Context, Options considered (at least two), Decision, Consequences (what it gives up). Keep each under one page.

---

## 5. Skills policy

Load a skill only for the phase that needs it; do not load unrelated skills. If the skill mechanism is unavailable, follow the intent described in the Guide §13.

| Phase | Skills to load |
|---|---|
| Start of run | `using-agent-skills` (to confirm the mapping below) |
| P0 scaffold | `spec-driven-development`, `git-workflow-and-versioning`, `ci-cd-and-automation` |
| P1–P2 data and SQL | `database-engineering`, `test-driven-development`, `incremental-implementation` |
| P3 model | `test-driven-development`, `incremental-implementation`, `source-driven-development` (for LightGBM docs) |
| P4 API | `api-and-interface-design`, `test-driven-development` |
| P5 recommender | `incremental-implementation`, `test-driven-development` |
| P6 RAG | `source-driven-development` (pgvector, sentence-transformers), `database-engineering` |
| P7 agent | `source-driven-development` (google-genai), `security-and-hardening` |
| P8 evaluation | `test-driven-development`, `observability-and-instrumentation` |
| P9 deploy | `ci-cd-and-automation`, `shipping-and-launch`, `security-and-hardening` |
| P10 docs and finish | `documentation-and-adrs`, `code-review-and-quality` |
| Any failure | `debugging-and-error-recovery` |

---

## 6. Technology stack

| Layer | Choice | Why (short) | Verify before use |
|---|---|---|---|
| Language | Python 3.11 | Team standard, wide library support | — |
| Database | PostgreSQL 16 with `pgvector` extension | One system for relational data, full-text search and vectors | Docker image tag that bundles pgvector (commonly `pgvector/pgvector:pg16`) — confirm on Docker Hub; fall back to installing the extension in a custom image |
| DB driver | `psycopg` (v3) | Maintained, supports COPY | Confirm install name `psycopg[binary]` |
| Data | `pandas`, `numpy` | Loading and feature work | — |
| ML | `lightgbm` (quantile objective), `scikit-learn` | Tabular, heavy-tailed target, fast | LightGBM parameter names for quantile (`objective="quantile"`, `alpha`) — check installed docs |
| Embeddings | `sentence-transformers`, model `all-MiniLM-L6-v2` (384 dimensions) | Small, CPU-friendly, free | Confirm embedding dimension from the loaded model, do not hard-code blindly |
| API | `FastAPI`, `uvicorn`, `pydantic` v2 | Typed contracts, automatic docs | — |
| LLM | Gemini free tier via `google-genai` | Free, supports structured output and function calling | **Check current docs for the model name, structured output and function-calling syntax, and free-tier limits.** Do not rely on memory. |
| Tests | `pytest`, `httpx` (API tests) | — | — |
| Lint/format | `ruff` | One tool for both | — |
| Containers | Docker, Docker Compose | Reproducibility | — |
| CI | GitHub Actions | Free for public repos | — |
| Task runner | `make` (with a PowerShell-compatible fallback note in README) | One-command workflows | Windows users may lack `make`; also provide `scripts/*.ps1` equivalents |
| Hosting (free) | Hugging Face Docker Space for the app; a hosted free-tier PostgreSQL with pgvector for the small serving database | No card, free | **Verify current limits, required port and README front-matter fields in each provider's docs at deploy time (P9).** |

Pin dependencies in a lock file (`requirements.lock` generated from `requirements.in`, or `uv.lock`). Record exact versions in `docs/decisions/002-dependencies.md`.

---

## 7. Repository layout

```
connectsafe/                      (the current project directory)
├── README.md                     # generated from docs/results.json at the end (P10)
├── MASTER_PROMPT.md              # this file (do not edit)
├── PROJECT_GUIDE.md              # research dictionary (do not edit)
├── Makefile
├── docker-compose.yml
├── Dockerfile                    # multi-stage, non-root
├── .env.example
├── .gitignore  .dockerignore
├── requirements.in  requirements.lock
├── pyproject.toml                # ruff + pytest config
├── data/
│   ├── raw/                      # user-supplied BTS CSVs (gitignored)
│   └── interim/                  # parquet/CSV intermediates (gitignored)
├── policy/                       # curated Markdown pages (committed)
├── eval/                         # evaluation inputs (committed, user-labelled)
│   ├── extraction_messages.json
│   ├── tool_sequences.json
│   ├── rag_questions.json
│   └── recommender_scenarios.json   # generated from real outcomes, see P5
├── sql/
│   ├── 001_extensions.sql  002_schema.sql  003_indexes.sql
│   ├── 010_candidate_connections.sql  011_sample_connections.sql
│   ├── 020_schedule_table.sql  030_serving_schema.sql
│   └── analytics/                # window-function reports
├── src/connectsafe/
│   ├── config.py  logging_setup.py  errors.py
│   ├── data/    inspect_raw.py  load.py  validate.py  timeutil.py
│   ├── model/   features.py  split.py  train.py  calibrate.py  predict.py  baselines.py  artifacts.py
│   ├── recommend/ schedule.py  probability.py  rank.py  offline_eval.py
│   ├── rag/     chunk.py  embed.py  ingest.py  retrieve.py  answer.py  citations.py
│   ├── agent/   schemas.py  tools.py  loop.py  memory.py  numbers.py  prompts/
│   ├── api/     main.py  routes_*.py  ratelimit.py  deps.py
│   ├── serving/ export.py
│   └── evals/   run_all.py  e1_buffer.py  e2_recommender.py  e3_rag.py  e4_tools.py  e5_extraction.py  e6_numbers.py
├── tests/
│   ├── fixtures/                 # SYNTHETIC data generator + tiny outputs
│   └── test_*.py
├── scripts/                      # PowerShell/bash helpers
├── docs/
│   ├── progress.md  backlog.md  results.json  limitations.md
│   ├── decisions/NNN-*.md
│   └── architecture.md
└── .github/workflows/ci.yml
```

`.gitignore` must exclude at least: `.env`, `data/raw/`, `data/interim/`, `models/*.bin` above 5 MB, `__pycache__/`, `.venv/`, `*.log`, `.pytest_cache/`, `.ruff_cache/`, database volumes.

---

## 8. Data and domain specification

> Definitions and formulas are expanded in Guide §6 and §7. This section is the operational summary.

### 8.1 Source

BTS "Reporting Carrier On-Time Performance" monthly CSVs for US domestic flights. Each row is one flight on one date. The user downloads three consecutive recent months manually. The loader must **never** scrape or auto-download.

### 8.2 Inspection step (mandatory first action of P1)

Write `src/connectsafe/data/inspect_raw.py` that, for every file in `data/raw`, prints and saves to `docs/data_inspection.md`:

- file name, size, row count, column count, the full column list;
- the min and max flight date found and number of distinct dates;
- null share for each column used by the project;
- the number of distinct origin airports and the top 10 by volume;
- a sample of 5 rows.

Then check that the **fields the project needs exist** (names are expected to resemble the list below but **must be read from the real files, not assumed**):

| Concept | Expected field (verify) |
|---|---|
| Flight date | `FlightDate` |
| Reporting airline code | `Reporting_Airline` (or `IATA_CODE_Reporting_Airline`) |
| Flight number | `Flight_Number_Reporting_Airline` |
| Tail number | `Tail_Number` |
| Origin / destination airport | `Origin`, `Dest` |
| Scheduled departure / arrival (local clock, hhmm) | `CRSDepTime`, `CRSArrTime` |
| Actual departure / arrival (hhmm) | `DepTime`, `ArrTime` |
| Departure / arrival delay (minutes, can be negative) | `DepDelay`, `ArrDelay` |
| Scheduled elapsed time (minutes) | `CRSElapsedTime` |
| Cancelled / diverted flags | `Cancelled`, `Diverted` |

If a needed concept has no corresponding column, **halt (H1)**. If the CSV carries different column names, build a documented mapping in `src/connectsafe/data/load.py` and record a decision.

### 8.3 Cleaning rules

1. Drop rows with `Cancelled == 1` or `Diverted == 1`. **Count and report how many were dropped per month.** State in the limitations that excluding them makes results optimistic.
2. Drop rows where `DepDelay` or `ArrDelay` is null when needed for the target.
3. Convert `hhmm` values to minutes since midnight. Treat `2400` as `0` of the next day. Validate that every converted value lies in 0–1439 after normalisation.
4. Keep only the columns the project uses (plus a stable surrogate `flight_id`).
5. Restrict to **two airports** chosen automatically as the two origin airports with the highest total volume that are also top destinations, unless the user sets `AIRPORTS=ORD,ATL` (example only) in `.env`. Record the choice in `docs/decisions/003-airport-choice.md`.

### 8.4 Time handling (critical)

- A connection happens at one airport, so flight 1's scheduled arrival and flight 2's scheduled departure are both in that airport's **local clock**. No time-zone conversion is needed between them.
- Scheduled layover `L` (minutes) = scheduled departure of flight 2 minus scheduled arrival of flight 1, both as local clock times on a continuous timeline.
- Flight 1's arrival date: take `FlightDate`; add one day if `CRSArrTime < CRSDepTime` (the flight crossed local midnight). **Validate** with `CRSElapsedTime`: for each flight, compute implied block time using the rule and compare, allowing for the time-zone shift. Report the share of rows whose implied and recorded block times disagree by more than a stated tolerance, and either explain or exclude them. See Guide §7.1.
- Test on hand-built cases, including: arrival after midnight, departure at 00:05, `2400` values.

### 8.5 Connection definition and outcome

A **candidate connection** is a pair (flight 1, flight 2) with:

- `flight1.Dest == flight2.Origin == airport` (one of the chosen airports);
- different aircraft is not required (do not use tail number to exclude pairs, but record `same_tail` for diagnostics);
- `30 <= L <= 240` minutes;
- flight 2 departs on the same local calendar date as flight 1 arrives, or the next day if the layover spans midnight.

Define:

- `D = DepDelay(flight2) − ArrDelay(flight1)` (minutes). **Target of the model.**
- `slack = L + D`. The connection **succeeds** for a transfer allowance `T` if `slack >= T`.
- Transfer allowance `T` is an **assumption**, a user-adjustable input. Defaults: 60 minutes without a checked bag and 90 with (document as assumptions; report sensitivity for `T ∈ {45, 60, 90}`).

### 8.6 Sampling

Full pairing is far too large. Build the training table by sampling:

- sample about **30,000 departing flights** (flight 2) stratified by airport, date and scheduled-departure hour, using a fixed seed (`SEED=42`);
- for each, take up to **20 inbound candidates** (flight 1) at random from those satisfying §8.5;
- record the sampling parameters and resulting counts in `docs/data_inspection.md`.

### 8.7 Splits (by date, never random)

Within the loaded date range `[d_min, d_max]`:

- **train:** first 50% of days;
- **calibration:** next 25% of days;
- **test:** last 25% of days.

Assign by **flight 2's flight date**. Record boundaries in `docs/results.json`. A connection belongs to exactly one split. A hard test asserts `max(train) < min(calibration) <= max(calibration) < min(test)`.

---

## 9. Database specification

Use SQL files in `sql/`, parameterised, executed by a small migration runner (`make migrate`) that records applied files in a `schema_migrations` table.

### 9.1 Extensions

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

### 9.2 Core tables (training database)

```sql
CREATE TABLE flights (
  flight_id        BIGSERIAL PRIMARY KEY,
  flight_date      DATE NOT NULL,
  carrier          TEXT NOT NULL,
  flight_number    TEXT NOT NULL,
  tail_number      TEXT,
  origin           CHAR(3) NOT NULL,
  dest             CHAR(3) NOT NULL,
  sched_dep_min    SMALLINT NOT NULL CHECK (sched_dep_min BETWEEN 0 AND 1439),
  sched_arr_min    SMALLINT NOT NULL CHECK (sched_arr_min BETWEEN 0 AND 1439),
  sched_block_min  SMALLINT,
  arr_crosses_midnight BOOLEAN NOT NULL,
  dep_delay_min    REAL NOT NULL,
  arr_delay_min    REAL NOT NULL,
  source_file      TEXT NOT NULL
);

CREATE TABLE connections (
  conn_id          BIGSERIAL PRIMARY KEY,
  airport          CHAR(3) NOT NULL,
  inbound_id       BIGINT NOT NULL REFERENCES flights(flight_id),
  outbound_id      BIGINT NOT NULL REFERENCES flights(flight_id),
  outbound_date    DATE NOT NULL,
  layover_min      SMALLINT NOT NULL CHECK (layover_min BETWEEN 30 AND 240),
  same_carrier     BOOLEAN NOT NULL,
  same_tail        BOOLEAN NOT NULL,
  delay_gap_min    REAL NOT NULL,           -- D
  split            TEXT NOT NULL CHECK (split IN ('train','calibration','test')),
  UNIQUE (inbound_id, outbound_id)
);
```

Add indexes on `flights(origin, flight_date)`, `flights(dest, flight_date)`, `connections(split, airport)`. Consider partitioning `flights` by month if load time warrants; document the decision.

### 9.3 Serving tables (small database used in production)

```sql
CREATE TABLE typical_schedule (
  airport      CHAR(3) NOT NULL,
  weekday      SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  carrier      TEXT NOT NULL,
  flight_number TEXT NOT NULL,
  sched_dep_min SMALLINT NOT NULL,
  dest         CHAR(3) NOT NULL,
  support_days INTEGER NOT NULL,         -- how many dates this pattern was observed
  PRIMARY KEY (airport, weekday, carrier, flight_number, sched_dep_min)
);

CREATE TABLE policy_chunks (
  chunk_id     BIGSERIAL PRIMARY KEY,
  doc_id       TEXT NOT NULL,
  heading      TEXT,
  text         TEXT NOT NULL,
  source_url   TEXT NOT NULL,
  retrieved_on DATE NOT NULL,
  embedding    vector(384) NOT NULL,      -- adjust to the real model dimension
  tsv          tsvector GENERATED ALWAYS AS (to_tsvector('english', text)) STORED
);
CREATE INDEX policy_chunks_tsv_idx ON policy_chunks USING GIN (tsv);
-- vector index: choose HNSW or IVFFlat after checking pgvector docs; document in a decision record.

CREATE TABLE users (user_id UUID PRIMARY KEY, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE preferences (
  user_id UUID REFERENCES users(user_id),
  key     TEXT NOT NULL,
  value   JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);
CREATE TABLE chat_log (
  chat_id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(user_id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  tool_calls JSONB, latency_ms INTEGER, model_version TEXT, ok BOOLEAN
);
CREATE TABLE feedback (
  chat_id UUID REFERENCES chat_log(chat_id),
  thumbs SMALLINT NOT NULL CHECK (thumbs IN (-1, 1)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

Privacy: do **not** store free-text user messages in `chat_log` by default. Store only structured tool calls and metadata. A config flag `STORE_MESSAGES=false` is the default; if enabled, redact obvious personal identifiers and document it.

---

## 10. Phases, slices, validations and commits

Each slice below lists: **Goal → Tasks → Validations → Commit**. Validation IDs (`V-…`) are defined in Guide §8 with their pass criteria. A phase ends with a **gate**: all validations for that phase must pass, otherwise fix before moving on.

### P0 — Scaffold (target 25 min)

**S0.1 Repo hygiene.** `git init -b main` if needed; `.gitignore`, `.dockerignore`, `.env.example`, `pyproject.toml` (ruff + pytest config), empty package skeleton, `Makefile` with targets from Appendix A (`check`, `test`, `lint`, `up`, `down`, `migrate`, `load`, `train`, `eval`).
- Validations: V-G1 (git identity present), V-G2 (`.gitignore` blocks `.env` and `data/raw`).
- Commit: `chore(repo): scaffold project structure and tooling`.

**S0.2 Dependencies.** Create `requirements.in`, generate a lock file, record `docs/decisions/002-dependencies.md`. Verify import of every top-level dependency in a smoke test.
- Validation: V-G3 (`python -c "import lightgbm, fastapi, psycopg, sentence_transformers, google.genai"`; adjust names to the installed packages).
- Commit: `build(deps): pin dependencies and add import smoke test`.

**S0.3 Compose skeleton.** `docker-compose.yml` with `db` (healthcheck, named volume), and placeholders for `api`. Multi-stage `Dockerfile`, non-root user, `HEALTHCHECK`. `make up` starts `db` healthy.
- Validations: V-D1 (db healthy), V-D2 (image runs as non-root).
- Commit: `build(docker): add compose skeleton with healthy postgres`.

**S0.4 CI skeleton.** `.github/workflows/ci.yml`: install, `ruff`, `pytest`. (The pipeline-on-sample job is added in P9.)
- Commit: `ci: add lint and unit test workflow`.

**S0.5 Synthetic fixture generator.** `tests/fixtures/make_synthetic.py` writes a small synthetic dataset in the same schema as the cleaned data, flagged `synthetic=True`. Used only by tests and CI. Never reported as results.
- Validation: V-T1 (generator deterministic with a seed).
- Commit: `test(fixtures): add deterministic synthetic flight generator`.

### P1 — Load real data (target 50 min including P2 setup)

**S1.1 Inspection.** Implement §8.2 and run it on real files. Save `docs/data_inspection.md`. Halt on H1 if needed.
- Validations: V-D3 (required fields found), V-D4 (date range printed and ≥ 2 distinct months).
- Commit: `feat(data): inspect raw BTS files and record schema findings`.

**S1.2 Time utilities (tests first).** Implement `timeutil.py` for `hhmm` → minutes, `2400` handling, midnight rollover. Write tests from Guide §7.1 cases.
- Validations: V-T2 (rollover cases pass), V-T3 (2400 handling).
- Commit: `feat(data): add time conversion utilities with edge-case tests`.

**S1.3 Schema and migration runner.** Implement `sql/001`–`003`, `make migrate`, idempotent.
- Validations: V-S1 (migrate twice, no error), V-S2 (constraints reject a bad row in a test).
- Commit: `feat(db): add schema, indexes and migration runner`.

**S1.4 Loader.** `load.py` reads the chosen airports' flights, applies §8.3, writes with `COPY`. Idempotent per source file (delete rows for that `source_file`, then insert). Print counts per month, dropped counts by reason.
- Validations: V-D5 (row counts per file equal loader output), V-D6 (no nulls in required columns), V-D7 (all `sched_*_min` in range), V-D8 (cancel/divert drop counts printed).
- Commit: `feat(data): load cleaned flights into postgres idempotently`.

**Gate P1:** V-D3…V-D8, V-S1, V-S2, V-T2, V-T3 pass. Record real row counts in `docs/progress.md`.

### P2 — Connections (target 30 min)

**S2.1 Candidate SQL.** Implement `010_candidate_connections.sql` (parameterised by airport, layover range). Use set-based SQL (self-join on airport and date, window functions where useful); do not loop in Python.
- Validations: V-C1 (every pair has `inbound.dest = outbound.origin = airport`), V-C2 (layover within [30, 240]), V-C3 (hand-check 20 random rows against raw CSV values, written as a test that recomputes layover independently in Python).
- Commit: `feat(sql): build candidate connections with set-based join`.

**S2.2 Sampling and split.** `011_sample_connections.sql` (or Python-driven with SQL) per §8.6, then assign `split` per §8.7.
- Validations: V-C4 (sample size within ±5% of target or explained), V-C5 (split leakage test), V-C6 (class balance of splits reported), V-C7 (D distribution summary printed: min, quantiles, max).
- Commit: `feat(data): sample connections and assign date-based splits`.

**Gate P2:** V-C1…V-C7 pass.

### P3 — Buffer model (target 45 min)

**S3.1 Features (tests first).** `features.py` builds only **booking-time features** (known before the flights): airport, scheduled arrival hour of flight 1, scheduled departure hour of flight 2, weekday of flight 2, scheduled layover `L`, same-carrier flag, inbound carrier (top 10 + `OTHER`), outbound carrier (top 10 + `OTHER`). **Do not** use realised delays of either flight as features. (Reason in Guide §7.3.)
- Validations: V-L1 (test: no feature column name or computation references `dep_delay`, `arr_delay` or `delay_gap` of the same connection), V-L2 (feature matrix has no train/test aggregates computed using calibration or test rows).
- Commit: `feat(model): add booking-time feature builder with leakage tests`.

**S3.2 Baselines.** `baselines.py`: (B1) empirical quantiles of `D` per (airport, arrival-hour bucket, weekday type) computed on **train only**; (B2) fixed rule "layover ≥ T + 60".
- Validation: V-M1 (B1 reproduces by hand on the synthetic fixture).
- Commit: `feat(model): add empirical-percentile and fixed-buffer baselines`.

**S3.3 Quantile models.** Train LightGBM with `objective="quantile"` for levels α ∈ {0.01, 0.02, 0.05, 0.10, 0.20, 0.50} on the train split. Fix seeds. Enforce non-crossing by sorting predictions per row. Save raw metrics (pinball loss per α) on train and calibration.
- Validations: V-M2 (predictions are non-decreasing in α for every row), V-M3 (training is reproducible: same seed → same predictions within tolerance), V-M4 (pinball loss beats B1 on calibration for at least the α values reported; if not, report and investigate).
- Commit: `feat(model): train quantile models with non-crossing enforcement`.

**S3.4 Conformal calibration.** Implement the one-sided conformalised quantile adjustment described in Guide §7.4 on the **calibration** split for each α. Save the per-α correction in the artifact metadata.
- Validations: V-M5 (on the **test** split, empirical share of `y >= calibrated_q_α` is reported next to `1 − α` for every α; investigate if the gap exceeds the tolerance in V-M5 definition), V-M6 (calibration never touched test rows — assert by split column).
- Commit: `feat(model): add conformal calibration with held-out coverage check`.

**S3.5 Evaluation E1 and artifacts.** Run E1 (§12.1) and write results to `docs/results.json`. Save model files, the calibration corrections and a metadata JSON (git hash, seed, data range, row counts, library versions) to `models/`.
- Validations: V-M7 (artifact reload produces identical predictions on a fixed sample), V-M8 (metadata complete).
- Commit: `feat(model): evaluate against baselines and export versioned artifacts`.

**Gate P3:** V-L1, V-L2, V-M1…V-M8 pass or have documented investigations.

### P4 — API core (target 30 min) → tag `milestone-A`

**S4.1 Probability and buffer functions.** Implement `predict.py` and `probability.py` per Guide §7.5: given features and `L`, compute the calibrated quantile curve, interpolate monotonically to estimate `P(success | L, T)` and invert to find the **smallest layover** achieving a target probability. Clamp and flag extrapolation.
- Validations: V-P1 (P is monotone non-decreasing in L), V-P2 (inverse(P(L)) ≈ L within tolerance on a grid), V-P3 (extrapolation is flagged, never silent).
- Commit: `feat(model): add success probability and buffer inversion with tests`.

**S4.2 API.** FastAPI app with `GET /health` and `GET /buffer` (contract in §11). Input validation with enums and ranges. Structured JSON logs.
- Validations: V-A1 (400 on invalid airport/hour/target), V-A2 (`/health` reports db status, data window, model version), V-A3 (API test with `httpx`).
- Commit: `feat(api): add health and buffer endpoints with validation`.

**S4.3 Containerise end to end.** Compose adds `load`, `train` (one-shot, with `mem_limit`) and `api`. `make up` works from clean state with real data.
- Validations: V-D9 (clean clone → `make load train up` works), V-D10 (api healthcheck passes).
- Commit: `build(docker): wire load, train and api services`.

**Gate P4 / Milestone A:** tag `milestone-A`.

### P5 — Recommender (target 40 min)

**S5.1 Typical schedule.** Build `typical_schedule` from the data (flights observed on at least a minimum number of dates for a weekday pattern; record `support_days`).
- Validations: V-R1 (every row supported by ≥ the stated minimum days), V-R2 (no flight listed for a weekday it never operated).
- Commit: `feat(recommend): derive typical weekly schedule`.

**S5.2 Ranking.** `rank_flights(airport, arrival_min, weekday, inbound_carrier, has_bag, preferences)`:
1. Candidate onward flights depart at least `T` minutes after arrival and within 6 hours.
2. For each, compute `P(success)` (Guide §7.5).
3. Apply preferences (`avoid_airline`, `max_wait_minutes`).
4. **Policy (default):** recommend the **earliest** candidate whose `P >= target` (default 0.95); show up to 4 alternatives ordered by `P` then wait. If none meets the target, return the highest-`P` candidate and say the target was not met.
5. Return reasons as structured data (wait minutes, `P`, why filtered).
- Validations: V-R3 (deterministic output on a fixed input), V-R4 (preferences are respected), V-R5 (never returns a flight before the transfer allowance).
- Commit: `feat(recommend): rank onward flights by calibrated success probability`.

**S5.2b API route** `POST /rank` (contract §11).
- Commit: `feat(api): expose recommender endpoint`.

**S5.3 Offline evaluation E2.** Using **test-split** real outcomes: for each sampled inbound flight, build the feasible candidate set from that date's real departures; the ranker may only use schedule data and the model; the outcome is whether `L + D >= T` with realised delays. Compare: model policy vs (a) earliest feasible, (b) fixed `T + 60`, (c) longest-wait feasible. Report success rate and mean wait with bootstrap intervals by day.
- Validations: V-R6 (rankers get no realised delay information), V-R7 (E2 report generated with counts and intervals).
- Commit: `feat(eval): evaluate recommender on real held-out outcomes`.

### P6 — RAG policy search (target 55 min) → tag `milestone-B`

**S6.1 Corpus validation and chunking.** Validate every `policy/*.md` front matter (Appendix D). Chunk by heading (about 300 tokens, overlap ≤ 40 tokens). Chunk ids are stable.
- Validations: V-G4 (every file has the required front matter fields), V-RG1 (no chunk empty or > 600 tokens), V-RG2 (chunking deterministic).
- Commit: `feat(rag): validate policy corpus and chunk by heading`.

**S6.2 Embeddings and storage.** Embed chunks with the local model, write to `policy_chunks` (training DB for now). Confirm the embedding dimension from the model and make the DDL match.
- Validations: V-RG3 (dimension matches column), V-RG4 (re-ingest is idempotent).
- Commit: `feat(rag): embed policy chunks into pgvector`.

**S6.3 Hybrid retrieval.** Implement vector top-20 and full-text top-20, merged with **Reciprocal Rank Fusion** (Guide §7.6), final top-5. Provide `POST /policy/search`.
- Validations: V-RG5 (known query returns the known chunk in top 3 on a synthetic mini-corpus), V-RG6 (results include `chunk_id`, `source_url`, `retrieved_on`).
- Commit: `feat(rag): add hybrid retrieval with reciprocal rank fusion`.

**S6.4 Cited answers with verification.** `answer.py` asks the LLM to return `{answer, citations: [{chunk_id, quote}]}`. `citations.py` verifies each quote appears (after whitespace and case normalisation) inside the cited chunk. If verification fails: retry once; if still failing, return "I couldn't find that in the sources." Add abstention for out-of-scope questions (low retrieval scores).
- Validations: V-RG7 (citation checker rejects a fabricated quote in a unit test), V-RG8 (abstains on an out-of-scope query).
- Commit: `feat(rag): produce cited answers with mechanical citation checks`.

**S6.5 Evaluation E3.** Run on `eval/rag_questions.json` (user-written). Report hit@3, citation validity rate, abstention correctness. If the file is a template, report `SKIPPED (no labels)`.
- Commit: `feat(eval): add retrieval and citation evaluation`.

**Gate P6 / Milestone B:** tag `milestone-B`.

### P7 — Agent (target 45 min)

**S7.1 Schemas.** Pydantic models for `Itinerary`, tool inputs/outputs and the final answer (§11.3). Strict validation, enums for airports from the loaded set.
- Validations: V-AG1 (invalid itinerary rejected with a clear error), V-AG2 (schemas export JSON Schema used by the tool declarations).
- Commit: `feat(agent): define itinerary and tool schemas`.

**S7.2 Memory.** `memory.py` + tools `save_preference` and preference read. Preference keys are an enum: `avoid_airline`, `max_wait_minutes`, `has_checked_bag`, `target_probability`.
- Validations: V-AG3 (preference persists across two separate requests), V-AG4 (unknown key rejected).
- Commit: `feat(agent): persist user preferences in postgres`.

**S7.3 Tool loop.** Using `google-genai` (check the current docs first, and record the doc page and version in the commit body): system prompt in `prompts/system.md`, function declarations for four tools, a loop with **maximum 4 tool steps**, temperature at or near zero, one retry on schema-invalid output. Missing itinerary fields → ask a clarifying question rather than guessing.
- Validations: V-AG5 (step limit enforced), V-AG6 (invalid LLM output triggers exactly one retry, then a safe error), V-AG7 (a test with a **fake LLM client** exercises the loop without network).
- Commit: `feat(agent): add tool-calling loop with step limit and retry`.

**S7.4 Grounded explanation.** `numbers.py` extracts numbers from the final answer and checks each against the tool outputs or the user message. Answers that fail are regenerated once, then replaced by a template answer built directly from tool output.
- Validations: V-AG8 (a test where the LLM adds an unsupported number is caught), V-AG9 (template fallback works).
- Commit: `feat(agent): enforce number grounding with template fallback`.

**S7.5 Chat API.** `POST /chat` and `POST /feedback` (contract §11). Anonymous UUID; rate limiting; daily cap on LLM calls; cache identical requests.
- Validations: V-A4 (rate limit returns 429), V-A5 (daily cap returns a clear message), V-SEC1 (no secrets in logs).
- Commit: `feat(api): add chat and feedback endpoints with limits`.

### P8 — Evaluation suites (target 40 min)

**S8.1 E4 tool sequence, E5 extraction, E6 number consistency, and the aggregate runner** (`make eval`) writing `docs/results.json` and a human-readable `docs/eval_report.md`. Cache LLM calls to disk keyed by (prompt, model, parameters). Use deterministic scoring first. An LLM judge is optional and **only** if time remains; if used, validate it against a hand-labelled subset and report agreement.
- Validations: V-E1 (runner is idempotent), V-E2 (every report includes sample counts), V-E3 (reports with template labels say `SKIPPED`, never fabricate).
- Commit: `feat(eval): add extraction, tool-use and number-consistency suites`.

### P9 — Serving split, deployment and CI (target 40 min)

**S9.1 Export serving tables.** `make export-serving` writes `typical_schedule`, `policy_chunks`, and the user/memory schema to the database named by `SERVING_DATABASE_URL`. Model artifacts are baked into the production image (check size).
- Validations: V-X1 (export idempotent), V-X2 (serving DB size reported, stays within the host's free limit as read from its docs today), V-X3 (API runs with **only** the serving DB and the model files).
- Commit: `feat(serving): export compact serving tables`.

**S9.2 Production image and deploy docs.** Production `Dockerfile` target, listens on the port the host requires (read the host docs), environment-driven config. Write `docs/deploy.md` with exact steps for the chosen free host.
- Validations: V-D11 (image size reported), V-D12 (container passes healthcheck with a read-only filesystem where feasible).
- Commit: `build(deploy): add production image and deployment guide`.

**S9.3 CI pipeline run.** Extend CI: build image; start compose on **synthetic fixtures**; run migrations, loader, a small train, API smoke test, `make eval` on fixtures (LLM disabled with the fake client).
- Validations: V-CI1 (CI green on a clean runner), V-CI2 (CI uses no secrets).
- Commit: `ci: run full pipeline on synthetic fixtures`.

**S9.4 Usage reporting.** Script `make usage-report` outputs real counts of chats, unique anonymous users and thumbs from `chat_log` and `feedback`. It reports zeros when there are zeros.
- Commit: `feat(ops): add honest usage report`.

### P10 — Documentation and finish (target 25 min) → tag `milestone-C`

**S10.1 Limitations and architecture.** `docs/limitations.md`, `docs/architecture.md` (include a diagram in Mermaid).
**S10.2 README generated from `docs/results.json`.** A script fills result tables; no hand-typed numbers.
**S10.3 Final review.** Run `code-review-and-quality`. Fix real issues in new commits.
**S10.4 Fresh-clone test.** Clone into a temp directory, follow the README, record the outcome.

- Validations: V-F1 (README numbers all appear in `results.json`), V-F2 (fresh clone works), V-F3 (`git log` has one commit per slice), V-F4 (no secrets: scan the full history for key patterns).
- Commits: `docs: add limitations and architecture`, `docs: generate README from results`, `chore: final review fixes`.

---

## 11. Interfaces

### 11.1 REST API

Base path `/`. All responses are JSON. Errors use `{ "error": {"code": str, "message": str} }`.

**`GET /health`** → `{status, db_ok, data_window:{min_date,max_date}, model_version, airports:[...]}`.

**`GET /buffer`** query: `airport` (IATA, must be loaded), `arrival_hour` (0–23), `weekday` (0–6), `transfer_minutes` (int 15–240, default 60), `target` (0.5–0.99, default 0.95), optional `inbound_carrier`, `outbound_carrier`.
→ `{required_layover_min, target, transfer_minutes, achieved_probability_at_required, extrapolated: bool, method:"calibrated_quantile", notes:[...]}`.

**`POST /rank`** body: `{airport, arrival_minutes (0–1439), weekday, inbound_carrier?, has_checked_bag?, target?, preferences?}`
→ `{recommended: {...}|null, alternatives:[...], target_met: bool, notes:[...]}`.

**`POST /policy/search`** body: `{query, k?}` → `{results:[{chunk_id, heading, text, source_url, retrieved_on, score}]}`.

**`POST /chat`** body: `{user_id?, message}` → `{chat_id, user_id, reply, tool_calls:[...], clarification_needed: bool, disclaimer: str}`.

**`POST /feedback`** body: `{chat_id, thumbs: -1|1}` → `{ok: true}`.

Do not change these contracts silently; new fields may be added, existing ones not renamed or removed.

### 11.2 Rate limiting

Per-client sliding window (for example 20 requests per minute on `/chat`) and a global daily cap on LLM calls (`DAILY_LLM_CAP`). The in-memory limiter works for a single instance; document that limitation.

### 11.3 Agent schemas (Pydantic, illustrative)

```python
class Itinerary(BaseModel):
    airport: str                      # IATA, validated against loaded airports
    arrival_time_local: str           # "HH:MM" 24h
    weekday: int | None               # 0-6 if stated or inferable, else None
    inbound_carrier: str | None
    outbound_departure_local: str | None
    outbound_carrier: str | None
    has_checked_bag: bool | None
    missing_fields: list[str]         # fields needed but absent

class ToolCall(BaseModel):
    name: Literal["get_buffer","rank_flights","search_policy","save_preference"]
    args: dict
```

Tools:

| Tool | Input | Output | Notes |
|---|---|---|---|
| `get_buffer` | airport, arrival_hour, weekday, transfer_minutes, target, optional carriers | as `/buffer` | |
| `rank_flights` | as `/rank` | as `/rank` | uses saved preferences by default |
| `search_policy` | query | cited answer or abstention | uses §S6.4 |
| `save_preference` | key (enum), value | `{ok}` | validates key and value type |

### 11.4 System prompt rules (put in `prompts/system.md`)

1. You are a travel-connection assistant. You do not know flight delays yourself.
2. Any number you state must come from a tool result or the user's message.
3. If key information is missing, ask one concise question.
4. Always include the statement that results are statistical estimates from US domestic historical data, not guarantees.
5. Never claim airline policies without a `search_policy` citation.
6. Respect saved preferences; confirm when you save one.

---

## 12. Evaluation specification

All reports are written to `docs/results.json` with keys `{suite, n, metrics, intervals, notes, skipped}`.

### 12.1 E1 — Buffer model

- **Metrics:** pinball loss per α (model vs B1 baseline) on test; **empirical coverage** `mean(y >= q_cal_α)` vs `1 − α`; per-airport and per-arrival-hour coverage deviation; mean recommended buffer at target 0.95 vs baseline B2's achieved success.
- **Sensitivity:** repeat the success analysis for `T ∈ {45, 60, 90}`.
- **Pass/investigate rule:** if overall coverage differs from `1 − α` by more than 3 percentage points at any reported α, investigate and document (drift between periods is a legitimate cause). This is an investigation trigger, not a claim of success.

### 12.2 E2 — Recommender (real outcomes)

Described in S5.3. Report success rate, mean wait and bootstrap intervals (resample days) for the model policy and the three baselines.

### 12.3 E3 — RAG

`eval/rag_questions.json` entries: `{question, expected_doc_id, answerable: bool}`. Metrics: hit@3 for answerable questions, citation validity rate, correct abstention rate on unanswerable ones.

### 12.4 E4 — Tool sequence

`eval/tool_sequences.json` entries: `{message, expected_tools: [...], expected_args_subset: {...}}`. Metric: exact tool-name sequence match and argument subset match.

### 12.5 E5 — Extraction

`eval/extraction_messages.json` entries: `{message, expected: {...Itinerary fields...}}`. Metric: per-field accuracy, full-record accuracy, correct clarification rate when `missing_fields` is expected.

### 12.6 E6 — Number consistency

For each end-to-end answer in E4/E5 runs: every number in the reply must appear in the tool outputs or the user message (with unit-aware matching). Metric: share of answers fully grounded.

### 12.7 Rules

- Labels in `eval/*.json` are written by the **user**. If a file is a template, report `SKIPPED`.
- Cache LLM calls so evaluation is repeatable.
- Always report counts next to rates.

---

## 13. Testing matrix

| Area | Tests |
|---|---|
| Time utilities | hhmm parsing, `2400`, rollover, boundaries |
| Data | loader idempotency, required-field checks, constraint rejection |
| SQL | connection correctness vs independent Python recomputation |
| Split | no date overlap; calibration and test untouched in training |
| Features | no leakage (V-L1, V-L2) |
| Model | non-crossing, determinism, artifact reload equality |
| Probability | monotonicity, inverse consistency, extrapolation flag |
| API | validation errors, health, buffer, rank, chat with fake LLM, rate limit |
| RAG | chunk determinism, hybrid retrieval on a mini-corpus, citation rejection, abstention |
| Agent | step limit, retry, number grounding, memory persistence |
| Security | no secrets in logs, SQL parameterisation (grep test), input bounds |

Coverage is not a goal in itself; every validation ID above must map to at least one test or a scripted check.

---

## 14. Docker and Compose specification

Services:

| Service | Type | Notes |
|---|---|---|
| `db` | long-running | pgvector-enabled Postgres 16, named volume, healthcheck `pg_isready`, init SQL mounted read-only |
| `load` | one-shot | `depends_on: db (service_healthy)`, mounts `./data/raw` read-only |
| `train` | one-shot | `depends_on: load (service_completed_successfully)`, `mem_limit`, writes `models/` volume |
| `api` | long-running | `depends_on: db healthy`, mounts `models` read-only, healthcheck on `/health` |

Practices (checked in P0 and P9): multi-stage build, pinned base tag, non-root user, `.dockerignore`, no secrets baked into images, environment from `.env`, resource limits on heavy services, separate production target, logs to stdout in JSON.

---

## 15. CI specification

On every push and pull request: install from the lock file, `ruff`, `pytest`, then (after P9) build the image and run the compose pipeline on synthetic fixtures. No real data, no secrets, no network calls to the LLM (fake client). Cache pip layers.

---

## 16. Security and privacy checklist

- No secrets in code, history, images or logs (scan before final tag, V-F4).
- All SQL parameterised; SQL files static.
- API inputs validated (enums, ranges, length limits on `message`).
- Rate limiting and a daily cap on LLM calls.
- Anonymous UUIDs only; no personal data stored; free-text messages not stored by default.
- Policy corpus: short excerpts with source and retrieval date; publisher terms noted in front matter.
- Dependencies pinned; note any known-vulnerable package reported by the installer.
- LLM safety: tool outputs are the only numeric source; user text is treated as untrusted input (it cannot change tool schemas or system rules).

---

## 17. Code standards

- Python 3.11, type hints on all public functions, `ruff` clean.
- **Every shared/exported function has a concise purpose comment immediately above it** stating what it does and why it exists.
- Inline comments only where their absence would make the code materially harder to understand: non-obvious ordering, constraints, the reason for a magic number, why the obvious approach was rejected, an important invariant. Never comment what the code already says.
- Pure logic separated from I/O; no business logic inside route handlers.
- SQL in `.sql` files; parameters never concatenated.
- Pydantic models at every boundary; no bare `dict` across module boundaries.
- Logging via the standard logger (JSON formatter); no `print` in library code.
- Configuration only from environment variables (single `config.py`).
- Deterministic seeds recorded in artifacts.
- Keep functions short and cohesive; prefer clarity over cleverness.

---

## 18. Stop rules, cut order and failure handling

- **Time budget** (guidance, not a license to skip validations): P0 25 · P1 50 · P2 30 · P3 45 · P4 30 · P5 40 · P6 55 · P7 45 · P8 40 · P9 40 · P10 25 minutes.
- **If behind schedule, cut in this order:** (1) LLM-judge evaluation, (2) E6 extras beyond the basic check, (3) per-hour coverage plots, (4) CI polish beyond green. **Never cut:** leakage tests, split tests, citation checks, number grounding, the slice-report discipline.
- **Loader trouble > 20 min:** switch to `COPY` from a prepared CSV, record a decision.
- **LLM rate limits:** rely on the cache; reduce evaluation sample size and say so in the report.
- **Coverage far from target:** do not tune on the test set. Report, investigate drift, and document.
- **Repeated gate failures:** H5.

---

## 19. Required limitations (must appear in README and API disclaimer)

1. US domestic data only; method may transfer but results do not.
2. Transfer allowance `T` is an assumption, not measured passenger time.
3. Cancelled and diverted flights are excluded, so risk is **underestimated**.
4. Data is a sample of connections from two airports and three months; seasonal effects are not captured.
5. Observational analysis; no causal claims.
6. Typical schedule is not live availability or fares.
7. Policy answers depend on a small hand-curated corpus with retrieval dates; rules change.
8. Probabilities are calibrated on a past period and can degrade under drift.

---

## 20. Final deliverables checklist and report

When P10 completes, write `docs/FINAL_REPORT.md` containing:

1. A table of all slices with commit hashes (from `git log`).
2. The DONE-1…DONE-10 checklist with ✔/✘ and evidence paths.
3. A list of validation IDs with pass/fail and where the evidence lives.
4. All numbers from `docs/results.json` (copied, not recomputed).
5. Open issues and backlog items.
6. The exact commands a stranger runs to reproduce everything.

Then stop. Do not push. Do not delete anything.

---

## Appendix A — Makefile targets

| Target | Action |
|---|---|
| `make check` | `ruff` + `pytest -q` (must be green before every commit) |
| `make test` / `make lint` | individual steps |
| `make up` / `make down` | start / stop compose stack |
| `make migrate` | apply SQL migrations |
| `make inspect` | run raw-data inspection |
| `make load` | load cleaned flights |
| `make connections` | build and sample connections |
| `make train` | train, calibrate, export artifacts |
| `make rag-ingest` | chunk, embed, store policy |
| `make eval` | run all evaluation suites |
| `make export-serving` | write compact serving tables |
| `make usage-report` | honest usage counts |

Provide PowerShell equivalents in `scripts/` for Windows machines without `make`.

## Appendix B — Environment variables (`.env.example`)

```
DATABASE_URL=postgresql://user:password@db:5432/connectsafe
SERVING_DATABASE_URL=
GEMINI_API_KEY=
GEMINI_MODEL=              # set from current docs
AIRPORTS=                  # optional override, e.g. two IATA codes
SEED=42
DAILY_LLM_CAP=200
STORE_MESSAGES=false
LOG_LEVEL=INFO
```

## Appendix C — Commit message example

```
feat(model): add conformal calibration with held-out coverage check

- Implements one-sided conformalised quantile adjustment per alpha
  (Guide §7.4) using the calibration split only.
- Validations run: V-M5 (coverage vs 1-alpha reported for 6 alphas),
  V-M6 (assert calibration/test separation) — both executed, results in
  docs/results.json.
- Decision: docs/decisions/006-conformal-method.md
```

## Appendix D — Policy file front matter

```
---
doc_id: dot-delayed-bags
publisher: <organisation>
source_url: <exact URL>
retrieved_on: YYYY-MM-DD
licence_note: <e.g. US government work / short excerpt with link>
---
# Heading
Short excerpt text...
```

## Appendix E — The ten most common ways this project goes wrong (check each)

1. Using realised delays as features (leakage).
2. Random instead of date-based split.
3. Calibrating on the same rows used to evaluate.
4. Mishandling flights that cross midnight.
5. Forgetting that excluding cancellations makes results optimistic.
6. Reporting a metric without its sample size.
7. Letting the LLM state numbers not returned by a tool.
8. Citations that look right but are not in the cited chunk.
9. Baking secrets or raw data into images or commits.
10. Reporting an improvement that is within noise.
