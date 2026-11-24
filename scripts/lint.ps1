# Lint: runs ruff and eslint
$env:PYTHONPATH = "src"
python -m ruff check src tests
python -m ruff format --check src tests
npx eslint static/
