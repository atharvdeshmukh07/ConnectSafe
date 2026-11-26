"""Application configuration loaded from environment variables."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

# Load .env if present
load_dotenv(Path(__file__).resolve().parents[2] / ".env")


def _get_default_airports() -> list[str]:
    raw = os.getenv("AIRPORTS", "")
    if raw.strip():
        return [a.strip().upper() for a in raw.split(",") if a.strip()]
    return [
        "ORD",
        "ATL",
        "DFW",
        "DEN",
        "LAX",
        "LGA",
        "JFK",
        "MIA",
        "EWR",
        "BOS",
        "SEA",
        "PHX",
        "SFO",
    ]


pg_port = os.getenv("POSTGRES_PORT", "5433")
DEFAULT_DB_URL = f"postgresql://connectsafe:connectsafe@localhost:{pg_port}/connectsafe"
DEFAULT_SERVING_DB_URL = (
    f"postgresql://connectsafe:connectsafe@localhost:{pg_port}/connectsafe_serving"
)


# Immutable configuration container for application settings.
@dataclass(frozen=True)
class Config:
    database_url: str = os.getenv("DATABASE_URL", DEFAULT_DB_URL)
    serving_database_url: str = os.getenv("SERVING_DATABASE_URL", DEFAULT_SERVING_DB_URL)
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "")
    gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    airports: list[str] = field(default_factory=_get_default_airports)
    seed: int = int(os.getenv("SEED", "42"))
    daily_llm_cap: int = int(os.getenv("DAILY_LLM_CAP", "200"))
    store_messages: bool = os.getenv("STORE_MESSAGES", "false").lower() == "true"
    log_level: str = os.getenv("LOG_LEVEL", "INFO").upper()


settings = Config()
