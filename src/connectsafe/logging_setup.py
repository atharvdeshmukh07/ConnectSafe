"""Structured logging setup for ConnectSafe."""

from __future__ import annotations

import json
import logging
import sys
from datetime import UTC, datetime


# Formats log records into standard structured JSON output.
class JSONFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        log_obj = {
            "timestamp": datetime.now(UTC).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        if record.exc_info:
            log_obj["exception"] = self.formatException(record.exc_info)
        return json.dumps(log_obj)


# Configures the application-wide root logger with JSON formatting.
def setup_logging(level: str = "INFO") -> None:
    root = logging.getLogger("connectsafe")
    root.setLevel(level)

    # Avoid adding duplicate handlers on multiple calls
    if not root.handlers:
        handler = logging.StreamHandler(sys.stdout)
        handler.setFormatter(JSONFormatter())
        root.addHandler(handler)


logger = logging.getLogger("connectsafe")
