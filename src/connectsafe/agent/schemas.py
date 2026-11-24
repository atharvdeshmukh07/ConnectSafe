"""Pydantic schemas for agent itinerary extraction and tool calls (§11.3)."""

from __future__ import annotations

import re
from enum import StrEnum
from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator

from connectsafe.config import settings


class PreferenceKey(StrEnum):
    AVOID_AIRLINE = "avoid_airline"
    MAX_WAIT_MINUTES = "max_wait_minutes"
    HAS_CHECKED_BAG = "has_checked_bag"
    TARGET_PROBABILITY = "target_probability"


class Itinerary(BaseModel):
    airport: str = Field(description="Three-letter IATA connection airport code")
    arrival_time_local: str = Field(description="Arrival time in HH:MM format")
    weekday: int | None = Field(default=None, ge=0, le=6, description="Weekday 0=Mon..6=Sun")
    inbound_carrier: str | None = None
    outbound_departure_local: str | None = None
    outbound_carrier: str | None = None
    has_checked_bag: bool | None = None
    missing_fields: list[str] = Field(default_factory=list)

    @field_validator("airport")
    @classmethod
    def validate_airport(cls, v: str) -> str:
        code = v.strip().upper()
        if code not in settings.airports:
            raise ValueError(f"Airport {code!r} is not in loaded airport set: {settings.airports}")
        return code

    @field_validator("arrival_time_local")
    @classmethod
    def validate_arrival_time(cls, v: str) -> str:
        v_clean = v.strip()
        if not re.match(r"^(?:[01]\d|2[0-3]):[0-5]\d$", v_clean):
            raise ValueError(f"Invalid 24h time format: {v!r}. Expected HH:MM")
        return v_clean


class ToolCall(BaseModel):
    name: Literal["get_buffer", "rank_flights", "search_policy", "save_preference"]
    args: dict[str, Any]


class ChatMessageRequest(BaseModel):
    user_id: str | None = None
    message: str = Field(min_length=1, max_length=2000)


class ChatResponse(BaseModel):
    chat_id: str
    user_id: str
    reply: str
    tool_calls: list[dict[str, Any]]
    clarification_needed: bool
    disclaimer: str


class FeedbackRequest(BaseModel):
    chat_id: str
    thumbs: Literal[-1, 1]
