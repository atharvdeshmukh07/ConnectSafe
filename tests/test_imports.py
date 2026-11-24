"""Smoke test for top-level dependencies (V-G3)."""


def test_top_level_imports():
    """Verify all required top-level packages import cleanly."""
    import fastapi
    import google.genai
    import lightgbm
    import psycopg
    import pydantic
    import sentence_transformers

    assert fastapi.__name__ == "fastapi"
    assert lightgbm.__name__ == "lightgbm"
    assert psycopg.__name__ == "psycopg"
    assert pydantic.__name__ == "pydantic"
    assert sentence_transformers.__name__ == "sentence_transformers"
    assert google.genai.__name__ == "google.genai"
