# Format: formats code with ruff
$env:PYTHONPATH = "src"
python -m ruff format src tests
python -m ruff check --fix src tests
