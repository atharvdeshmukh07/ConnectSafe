"""Operational usage reporting reading actual database counts (§S9.4)."""

from __future__ import annotations

from typing import Any

from connectsafe.config import settings
from connectsafe.data.db import check_db_health, get_db_connection
from connectsafe.logging_setup import logger


# Generates honest usage statistics from chat_log and feedback tables (§S9.4).
def generate_usage_report(database_url: str | None = None) -> dict[str, Any]:
    url = database_url or settings.serving_database_url or settings.database_url
    logger.info("Generating operational usage report...")

    report = {
        "total_chats": 0,
        "unique_anonymous_users": 0,
        "positive_feedback_thumbs_up": 0,
        "negative_feedback_thumbs_down": 0,
    }

    if check_db_health(url):
        try:
            with get_db_connection(url) as conn:
                with conn.cursor() as cur:
                    # 1. Total chats
                    cur.execute("SELECT count(*) AS total_chats FROM chat_log;")
                    row = cur.fetchone()
                    if row:
                        report["total_chats"] = int(row["total_chats"])

                    # 2. Unique anonymous users
                    query = (
                        "SELECT count(DISTINCT user_id) AS uniq_users "
                        "FROM chat_log WHERE user_id IS NOT NULL;"
                    )
                    cur.execute(query)
                    row = cur.fetchone()
                    if row:
                        report["unique_anonymous_users"] = int(row["uniq_users"])

                    # 3. Feedback counts
                    cur.execute("SELECT thumbs, count(*) AS cnt FROM feedback GROUP BY thumbs;")
                    for r in cur.fetchall():
                        if r["thumbs"] == 1:
                            report["positive_feedback_thumbs_up"] = int(r["cnt"])
                        elif r["thumbs"] == -1:
                            report["negative_feedback_thumbs_down"] = int(r["cnt"])
        except Exception as e:
            logger.warning(f"Failed to query usage tables from DB: {e}")

    # Print honest stdout report
    print("\n=======================================================")
    print("             CONNECTSAFE USAGE REPORT                  ")
    print("=======================================================")
    print(f" Total chat interactions:     {report['total_chats']}")
    print(f" Unique anonymous users:       {report['unique_anonymous_users']}")
    print(f" Positive feedback (+1 thumbs): {report['positive_feedback_thumbs_up']}")
    print(f" Negative feedback (-1 thumbs): {report['negative_feedback_thumbs_down']}")
    print("=======================================================\n")

    return report


if __name__ == "__main__":
    generate_usage_report()
