.PHONY: check test lint format serve up down migrate inspect load connections train rag-ingest eval export-serving usage-report frontend-dev frontend-build clean

VENV ?= .venv
PYTHON ?= $(VENV)/bin/python
PIP ?= $(VENV)/bin/pip
UVICORN ?= $(VENV)/bin/uvicorn

check: lint test

serve:
	PYTHONPATH=src $(PYTHON) -m uvicorn connectsafe.api.main:app --host 0.0.0.0 --port 8000

test:
	OMP_NUM_THREADS=1 $(PYTHON) -m pytest -q

lint:
	$(PYTHON) -m ruff check src tests
	$(PYTHON) -m ruff format --check src tests
	@cd frontend && npm run lint

frontend-dev:
	cd frontend && npm run dev

frontend-build:
	cd frontend && npm run build

format:
	$(PYTHON) -m ruff format src tests
	$(PYTHON) -m ruff check --fix src tests

up:
	docker compose up -d db

down:
	docker compose down

migrate:
	$(PYTHON) -m connectsafe.data.migrate

inspect:
	$(PYTHON) -m connectsafe.data.inspect_raw

load:
	$(PYTHON) -m connectsafe.data.load

connections:
	$(PYTHON) -m connectsafe.data.connections

train:
	$(PYTHON) -m connectsafe.model.train

rag-ingest:
	$(PYTHON) -m connectsafe.rag.ingest

eval:
	$(PYTHON) -m connectsafe.evals.run_all

export-serving:
	$(PYTHON) -m connectsafe.serving.export

usage-report:
	$(PYTHON) -m connectsafe.serving.usage_report

clean:
	find . -type d -name "__pycache__" -exec rm -rf {} +
	find . -type d -name ".pytest_cache" -exec rm -rf {} +
	find . -type d -name ".ruff_cache" -exec rm -rf {} +
