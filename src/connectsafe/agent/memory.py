"""User preference persistence in PostgreSQL with in-memory caching (§S7.2)."""

from __future__ import annotations

import json
import uuid
from typing import Any

from connectsafe.agent.schemas import PreferenceKey
from connectsafe.config import settings
from connectsafe.data.db import get_db_connection
from connectsafe.logging_setup import logger

# In-memory memory store for standalone / testing mode (V-AG3)
_IN_MEMORY_PREFS: dict[str, dict[str, Any]] = {}


# Saves a user preference setting (V-AG3, V-AG4).
def save_user_preference(
    user_id: str | uuid.UUID,
    key: str | PreferenceKey,
    value: Any,
    database_url: str | None = None,
) -> bool:
    uid_str = str(user_id)

    # Validate key enum (V-AG4)
    if isinstance(key, PreferenceKey):
        pref_key = key.value
    else:
        try:
            pref_key = PreferenceKey(str(key)).value
        except ValueError as e:
            raise ValueError(f"Unknown preference key: {key!r}") from e

    # Store in cache
    if uid_str not in _IN_MEMORY_PREFS:
        _IN_MEMORY_PREFS[uid_str] = {}
    _IN_MEMORY_PREFS[uid_str][pref_key] = value

    # Persist in DB if reachable
    try:
        with get_db_connection(database_url or settings.database_url) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO preferences (user_id, key, value, updated_at)
                    VALUES (%s, %s, %s, NOW())
                    ON CONFLICT (user_id, key) DO UPDATE
                    SET value = EXCLUDED.value, updated_at = NOW();
                    """,
                    (uid_str, pref_key, json.dumps(value)),
                )
    except Exception as e:
        logger.debug(f"DB preference persistence unavailable; stored in memory: {e}")

    logger.info(f"Saved preference for user {uid_str}: {pref_key} = {value}")
    return True


# Retrieves all stored preferences for a given user.
def get_user_preferences(
    user_id: str | uuid.UUID,
    database_url: str | None = None,
) -> dict[str, Any]:
    uid_str = str(user_id)
    cached = dict(_IN_MEMORY_PREFS.get(uid_str, {}))

    try:
        with get_db_connection(database_url or settings.database_url) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT key, value FROM preferences WHERE user_id = %s;",
                    (uid_str,),
                )
                for row in cur.fetchall():
                    val = row["value"]
                    if isinstance(val, str):
                        val = json.loads(val)
                    cached[row["key"]] = val
    except Exception as e:
        logger.debug(f"DB read unavailable; returning in-memory preferences: {e}")

    return cached
