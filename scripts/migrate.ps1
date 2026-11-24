# Migrate: executes database schema migrations
$env:PYTHONPATH = "src"
python -m connectsafe.data.migrate
