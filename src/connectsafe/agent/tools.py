"""Tool declarations and schema specifications for LLM function calling (§11.3)."""

from __future__ import annotations

from typing import Any

TOOL_DECLARATIONS: list[dict[str, Any]] = [
    {
        "name": "get_buffer",
        "description": (
            "Calculates the calibrated connection buffer and required layover min "
            "for a given arrival airport, hour, and target probability."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "airport": {
                    "type": "string",
                    "description": "3-letter IATA connection airport code (e.g., ORD, ATL, DEN).",
                },
                "arrival_hour": {
                    "type": "integer",
                    "description": "Scheduled arrival hour (0-23).",
                },
                "weekday": {
                    "type": "integer",
                    "description": "Day of the week (0=Monday, 6=Sunday).",
                },
                "transfer_minutes": {
                    "type": "integer",
                    "description": "Minimum transfer time needed (e.g. 60 with checked bags).",
                },
                "target": {
                    "type": "number",
                    "description": "Target connection success probability (e.g., 0.95).",
                },
                "inbound_carrier": {
                    "type": "string",
                    "description": "Operating carrier of the inbound flight (optional).",
                },
                "outbound_carrier": {
                    "type": "string",
                    "description": "Operating carrier of the onward flight (optional).",
                },
            },
            "required": ["airport", "arrival_hour"],
        },
    },
    {
        "name": "rank_flights",
        "description": (
            "Ranks scheduled onward departures from the connection hub by "
            "calibrated success probability, wait time, and user preferences."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "airport": {
                    "type": "string",
                    "description": "3-letter IATA connection airport code.",
                },
                "arrival_minutes": {
                    "type": "integer",
                    "description": "Scheduled arrival time in minutes from midnight (0-1439).",
                },
                "weekday": {
                    "type": "integer",
                    "description": "Day of the week (0=Monday, 6=Sunday).",
                },
                "has_checked_bag": {
                    "type": "boolean",
                    "description": "Whether the passenger has checked bags requiring re-check.",
                },
                "target": {
                    "type": "number",
                    "description": "Target probability threshold (default 0.95).",
                },
            },
            "required": ["airport", "arrival_minutes", "weekday"],
        },
    },
    {
        "name": "search_policy",
        "description": (
            "Searches curated DOT and airline regulations on baggage retrieval, "
            "re-check cutoffs, and passenger rights on separate tickets."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "query": {
                    "type": "string",
                    "description": "Natural language question regarding airline policy or rights.",
                },
            },
            "required": ["query"],
        },
    },
    {
        "name": "save_preference",
        "description": "Saves a persistent user travel preference for onward connections.",
        "parameters": {
            "type": "object",
            "properties": {
                "key": {
                    "type": "string",
                    "enum": [
                        "avoid_airline",
                        "max_wait_minutes",
                        "has_checked_bag",
                        "target_probability",
                    ],
                    "description": "Preference key name.",
                },
                "value": {
                    "description": "Preference value.",
                },
            },
            "required": ["key", "value"],
        },
    },
]


def get_tool_declaration_by_name(name: str) -> dict[str, Any] | None:
    for tool in TOOL_DECLARATIONS:
        if tool["name"] == name:
            return tool
    return None
