"""Database connection and execution utilities supporting PostgreSQL."""

from __future__ import annotations

from collections.abc import Generator
from contextlib import contextmanager
from typing import Any

import psycopg
from psycopg.rows import dict_row

from connectsafe.config import settings
from connectsafe.logging_setup import logger


# Yields a managed PostgreSQL connection with automatic commit and rollback.
@contextmanager
def get_db_connection(
    database_url: str | None = None,
) -> Generator[psycopg.Connection[Any], None, None]:
    url = database_url or settings.database_url
    conn = psycopg.connect(url, row_factory=dict_row, connect_timeout=2)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


# Checks whether the configured database connection is reachable.
def check_db_health(database_url: str | None = None) -> bool:
    try:
        with get_db_connection(database_url) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1 AS healthy;")
                row = cur.fetchone()
                return bool(row and row["healthy"] == 1)
    except Exception as e:
        logger.warning(f"Database health check failed: {e}")
        return False
