"""Migration runner executing ordered SQL migration files idempotently."""

from __future__ import annotations

from collections.abc import Sequence
from pathlib import Path

import psycopg

from connectsafe.config import settings
from connectsafe.data.db import get_db_connection
from connectsafe.logging_setup import logger


# Initializes the schema migrations tracking table if not present.
def init_migrations_table(conn: psycopg.Connection) -> None:
    with conn.cursor() as cur:
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS schema_migrations (
                migration_id VARCHAR(100) PRIMARY KEY,
                applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            """
        )


# Discovers and sorts all SQL migration files in the sql directory.
def get_migration_files(sql_dir: Path | str = "sql") -> list[Path]:
    p = Path(sql_dir)
    return sorted([f for f in p.glob("*.sql") if f.is_file()])


# Applies all pending migrations in sequence (V-S1).
def run_migrations(
    database_url: str | None = None,
    sql_dir: Path | str = "sql",
    skip_extensions_on_error: bool = True,
) -> Sequence[str]:
    applied: list[str] = []
    files = get_migration_files(sql_dir)

    with get_db_connection(database_url or settings.database_url) as conn:
        init_migrations_table(conn)

        with conn.cursor() as cur:
            cur.execute("SELECT migration_id FROM schema_migrations;")
            already_applied = {row["migration_id"] for row in cur.fetchall()}

        for file_path in files:
            m_id = file_path.name
            if m_id in already_applied:
                continue

            sql_content = file_path.read_text(encoding="utf-8")
            logger.info(f"Applying migration: {m_id}")

            try:
                with conn.cursor() as cur:
                    cur.execute(sql_content)
                    cur.execute(
                        "INSERT INTO schema_migrations (migration_id) VALUES (%s);",
                        (m_id,),
                    )
                applied.append(m_id)
            except Exception as e:
                # If vector extension is not available in standard postgres without pgvector
                if "vector" in m_id and skip_extensions_on_error:
                    logger.warning(f"Extension migration {m_id} skipped: {e}")
                    continue
                logger.error(f"Failed to apply migration {m_id}: {e}")
                raise

    logger.info(f"Applied {len(applied)} migrations successfully.")
    return applied


if __name__ == "__main__":
    res = run_migrations()
    print(f"Database migrations complete. Applied {len(res)} pending migration(s).")
