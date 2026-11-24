.PHONY: check test lint format up down migrate inspect load connections train rag-ingest eval export-serving usage-report clean

VENV ?= .venv
PYTHON ?= $(VENV)/bin/python
PIP ?= $(VENV)/bin/pip

check: lint test

test:
	$(PYTHON) -m pytest -q

lint:
	$(PYTHON) -m ruff check src tests
	$(PYTHON) -m ruff format --check src tests
	@which npx > /dev/null 2>&1 && npx eslint static/ || true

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
