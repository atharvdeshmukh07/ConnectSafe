# ADR 002: Core Dependency Selection and Management

## Context
ConnectSafe requires libraries across five domains:
1. Tabular machine learning with quantile loss support (LightGBM, scikit-learn).
2. Data manipulation and numerical operations (pandas, numpy).
3. Relational and vector database interface (psycopg v3 with binary wheels).
4. Asynchronous REST API with typed schema validation (FastAPI, uvicorn, pydantic v2).
5. Local text embeddings (sentence-transformers with PyTorch) and LLM agent integration (google-genai).
6. Testing and code quality tooling (pytest, httpx, ruff).

## Options Considered
1. **Standard `venv` + `requirements.in` / `requirements.lock`**:
   Lightweight, universal, compatible with standard macOS/Linux Python and Docker multi-stage builds without requiring secondary packaging tools.
2. **Poetry / Pipenv**:
   Provides monolithic lock files, but introduces extra package manager layers and can cause dependency resolution friction with PyTorch/LightGBM binaries.
3. **Conda / Mamba**:
   Strong for compiled binaries, but heavyweight for containerization and CI/CD pipelines.

## Decision
Adopt Option 1: Manage top-level direct requirements via `requirements.in` and lock exact versions in `requirements.lock`. Run inside an isolated `.venv` using Python 3.12/3.11 standard library `venv`.

## Consequences
- Clean, reproducible container and local developer environments.
- Fast, predictable CI pipeline execution.
- Any new dependency must be added to `requirements.in` and re-locked.
