"""Sliding-window rate limiter and daily request caps for API security."""

from __future__ import annotations

import time
from collections import defaultdict
from dataclasses import dataclass, field
from threading import Lock


# In-memory sliding window rate limiter per client IP / identifier (V-A4).
@dataclass
class SlidingWindowRateLimiter:
    max_requests_per_minute: int = 60
    _windows: dict[str, list[float]] = field(default_factory=lambda: defaultdict(list))
    _lock: Lock = field(default_factory=Lock)

    def is_allowed(self, client_id: str) -> bool:
        now = time.time()
        window_start = now - 60.0

        with self._lock:
            timestamps = self._windows[client_id]
            # Prune timestamps older than 1 minute
            valid = [t for t in timestamps if t > window_start]
            if len(valid) >= self.max_requests_per_minute:
                self._windows[client_id] = valid
                return False

            valid.append(now)
            self._windows[client_id] = valid
            return True


# Daily cap tracker on external LLM calls to protect free-tier quotas (V-A5).
@dataclass
class DailyLLMCapTracker:
    daily_cap: int = 200
    _count: int = 0
    _current_day: int = field(default_factory=lambda: int(time.time() // 86400))
    _lock: Lock = field(default_factory=Lock)

    def can_call(self) -> bool:
        day_now = int(time.time() // 86400)
        with self._lock:
            if day_now != self._current_day:
                self._current_day = day_now
                self._count = 0

            return self._count < self.daily_cap

    def record_call(self) -> int:
        with self._lock:
            self._count += 1
            return self._count


rate_limiter = SlidingWindowRateLimiter(max_requests_per_minute=60)
llm_cap_tracker = DailyLLMCapTracker(daily_cap=200)
