# Load: loads cleaned flights from BTS raw CSVs
$env:PYTHONPATH = "src"
python -m connectsafe.data.load
