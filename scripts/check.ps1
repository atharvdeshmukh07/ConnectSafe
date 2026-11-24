# Check: runs lint and unit tests
$env:PYTHONPATH = "src"
python -m ruff check src tests
python -m ruff format --check src tests
python -m pytest -q
