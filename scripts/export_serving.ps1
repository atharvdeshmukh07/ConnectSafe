# Export Serving: writes compact serving tables to target database
$env:PYTHONPATH = "src"
python -m connectsafe.serving.export
