"""Gemini function calling agent loop with step bounds, retry, and grounding (§7.3, §11.3)."""

from __future__ import annotations

import re
import uuid
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from connectsafe.agent.memory import get_user_preferences, save_user_preference
from connectsafe.agent.numbers import build_template_fallback_answer, verify_number_grounding
from connectsafe.agent.schemas import ChatResponse, ToolCall
from connectsafe.config import settings
from connectsafe.errors import AgentStepLimitError
from connectsafe.logging_setup import logger
from connectsafe.rag.answer import answer_policy_question
from connectsafe.rag.retrieve import HybridRetriever
from connectsafe.recommend.probability import compute_required_layover
from connectsafe.recommend.rank import rank_flights

DISCLAIMER_TEXT = (
    "Results are calibrated statistical estimates from historical BTS flight data, not guarantees."
)

SYSTEM_PROMPT_PATH = Path(__file__).resolve().parents[3] / "prompts" / "system.md"

WEEKDAY_MAP = {
    "monday": 0,
    "mon": 0,
    "tuesday": 1,
    "tue": 1,
    "tues": 1,
    "wednesday": 2,
    "wed": 2,
    "thursday": 3,
    "thu": 3,
    "thur": 3,
    "thurs": 3,
    "friday": 4,
    "fri": 4,
    "saturday": 5,
    "sat": 5,
    "sunday": 6,
    "sun": 6,
}

AIRLINE_NAME_TO_CODE = {
    "american": "AA",
    "delta": "DL",
    "united": "UA",
    "southwest": "WN",
    "jetblue": "B6",
    "alaska": "AS",
    "spirit": "NK",
    "frontier": "F9",
}

GREETING_REPLY = (
    "Hi! I'm the ConnectSafe assistant for separate-ticket ('self-transfer') flights. "
    "I can help with:\n"
    '• Connection buffers — e.g., "Safe layover for ORD at 14:00 with checked bags?"\n'
    '• Onward flight ranking — e.g., "Recommend onward flights departing ORD after 16:00."\n'
    '• Passenger rights & policy — e.g., "What are my baggage rights on separate tickets?"\n'
    '• Saved preferences — e.g., "Avoid Spirit and Frontier."'
)


def _load_system_prompt() -> str:
    if SYSTEM_PROMPT_PATH.exists():
        return SYSTEM_PROMPT_PATH.read_text(encoding="utf-8")
    return (
        "You are the ConnectSafe travel-connection assistant. "
        "Use tools for numbers and policy facts, never invent numbers, and include a disclaimer."
    )


def _extract_airport(message: str) -> str | None:
    upper_tokens = re.findall(r"\b[A-Z]{3}\b", message.upper())
    supported = set(settings.airports)
    for tok in upper_tokens:
        if tok in supported:
            return tok
    return None


def _extract_time(message: str) -> tuple[int, int] | None:
    # 24h format: 14:00, 16:30
    m = re.search(r"\b([01]?\d|2[0-3]):([0-5]\d)\b", message)
    if m:
        return int(m.group(1)), int(m.group(2))

    # 12h format: 4pm, 4:30 pm, 9am
    m = re.search(r"\b(1[0-2]|0?\d)(?::([0-5]\d))?\s*(am|pm)\b", message.lower())
    if m:
        hour = int(m.group(1))
        minute = int(m.group(2) or 0)
        ampm = m.group(3)
        if ampm == "pm" and hour != 12:
            hour += 12
        elif ampm == "am" and hour == 12:
            hour = 0
        return hour, minute

    return None


def _extract_weekday(message: str) -> int | None:
    msg_lower = message.lower()
    for word, idx in WEEKDAY_MAP.items():
        if re.search(rf"\b{word}\b", msg_lower):
            return idx
    return None


def _extract_target_probability(message: str) -> float | None:
    m = re.search(r"\b(5\d|6\d|7\d|8\d|9\d)\s*%", message)
    if m:
        return max(0.50, min(0.99, int(m.group(1)) / 100.0))
    return None


def _has_checked_bag_mention(message: str) -> bool:
    return bool(re.search(r"\b(checked\s+bags?|bags?|baggage|luggage|suitcase)\b", message.lower()))


def _parse_avoid_airlines(message: str) -> list[str]:
    msg_lower = message.lower()
    if not re.search(r"\b(avoid|don'?t\s+want|never\s+take|exclude|skip)\b", msg_lower):
        return []
    found: list[str] = []
    for name, code in AIRLINE_NAME_TO_CODE.items():
        if re.search(rf"\b{name}\b", msg_lower) and code not in found:
            found.append(code)
    for code in re.findall(r"\b(AA|DL|UA|WN|B6|AS|NK|F9)\b", message):
        if code not in found:
            found.append(code)
    return found


def _parse_offline_tool_calls(message: str) -> tuple[list[ToolCall], str | None, bool]:
    """Routes user messages to tools deterministically when no live LLM key is configured."""
    msg_lower = message.strip().lower()

    # Pure greetings / help
    if re.fullmatch(
        r"(hi|hello|hey|yo|sup|good\s+(morning|afternoon|evening)|help|what\s+can\s+you\s+do)[!.?]*",
        msg_lower,
    ):
        return [], GREETING_REPLY, False

    calls: list[ToolCall] = []
    airport = _extract_airport(message)
    parsed_time = _extract_time(message)
    weekday = _extract_weekday(message)
    target = _extract_target_probability(message) or 0.95
    has_bag = _has_checked_bag_mention(message)

    # Preference updates
    avoid_codes = _parse_avoid_airlines(message)
    if avoid_codes:
        calls.append(
            ToolCall(name="save_preference", args={"key": "avoid_airline", "value": avoid_codes})
        )

    max_wait_m = re.search(
        r"\b(?:max(?:imum)?\s+wait|no\s+more\s+than)\s+(\d{2,3})\s*(?:min|minutes|m)\b",
        msg_lower,
    )
    if max_wait_m:
        calls.append(
            ToolCall(
                name="save_preference",
                args={"key": "max_wait_minutes", "value": int(max_wait_m.group(1))},
            )
        )

    # Intent flags
    wants_policy = bool(
        re.search(
            r"\b(policy|policies|rights?|re-?check|refund|rebook|compensation|dot|cutoff|rules?)\b",
            msg_lower,
        )
    )
    wants_rank = bool(
        re.search(
            r"\b(recommend|onward|departing|options?|alternatives?|best\s+flights?|rank|which\s+flights?)\b",
            msg_lower,
        )
    )
    wants_buffer = bool(
        re.search(
            r"\b(buffer|layover|how\s+long|minutes|hours|safe\s+time|connection\s+time|transfer\s+time)\b",
            msg_lower,
        )
    )

    if wants_rank:
        arr_hour, arr_min = parsed_time if parsed_time else (14, 0)
        calls.append(
            ToolCall(
                name="rank_flights",
                args={
                    "airport": airport or "ORD",
                    "arrival_minutes": arr_hour * 60 + arr_min,
                    "weekday": weekday if weekday is not None else 2,
                    "has_checked_bag": has_bag,
                    "target": target,
                },
            )
        )

    if wants_buffer:
        arr_hour = parsed_time[0] if parsed_time else 14
        transfer_minutes = 60 if has_bag else 45
        calls.append(
            ToolCall(
                name="get_buffer",
                args={
                    "airport": airport or "ORD",
                    "arrival_hour": arr_hour,
                    "weekday": weekday if weekday is not None else 2,
                    "transfer_minutes": transfer_minutes,
                    "target": target,
                },
            )
        )

    if wants_policy or (has_bag and not wants_buffer and not wants_rank):
        calls.append(ToolCall(name="search_policy", args={"query": message}))

    if calls:
        return calls, None, False

    # Unrecognized / non-greeting query — guide user clearly instead of canned analysis claim
    supported_preview = ", ".join(settings.airports[:6])
    clarification = (
        f"I didn't catch a specific connection request there. {GREETING_REPLY}\n"
        f"(Supported hubs include {supported_preview}, and more.)"
    )
    return [], clarification, True


# Executes a declared tool function call safely.
def execute_tool_call(
    tool_call: ToolCall,
    user_id: str,
    retriever: HybridRetriever | None = None,
) -> dict[str, Any]:
    name = tool_call.name
    args = tool_call.args

    if name == "get_buffer":
        clean_airport = str(args.get("airport", "ORD")).strip().upper()
        arr_hour = int(args.get("arrival_hour", 14))
        weekday = int(args.get("weekday", 2))
        transfer = int(args.get("transfer_minutes", 60))
        target = float(args.get("target", 0.95))

        from connectsafe.api.deps import get_model_calibrator

        calibrator = get_model_calibrator()
        if calibrator.ensemble.models:
            from connectsafe.model.features import build_booking_features

            input_df = pd.DataFrame(
                [
                    {
                        "airport": clean_airport,
                        "arr_hour_in": arr_hour,
                        "dep_hour_out": (arr_hour + (transfer // 60) + 1) % 24,
                        "weekday": weekday,
                        "layover_min": float(transfer + 60),
                        "same_carrier": 0,
                        "carrier_in": "OTHER",
                        "carrier_out": "OTHER",
                    }
                ]
            )
            X, _ = build_booking_features(
                input_df, expected_columns=calibrator.ensemble.feature_names
            )
            q = calibrator.predict(X)[0]
        else:
            base_q = -35.0 - (5.0 if arr_hour in [16, 17, 18, 19] else 0.0)
            q = np.array(
                [base_q - 15.0, base_q - 10.0, base_q - 5.0, base_q, base_q + 5.0, base_q + 15.0]
            )

        res = compute_required_layover(
            calibrated_quantiles=q,
            alphas=calibrator.alphas,
            target_probability=target,
            transfer_min=transfer,
        )
        return {
            "airport": clean_airport,
            "arrival_hour": arr_hour,
            "weekday": weekday,
            "required_layover_min": res.required_layover_min,
            "target": res.target_probability,
            "transfer_minutes": res.transfer_minutes,
            "achieved_probability": res.achieved_probability,
        }

    elif name == "rank_flights":
        from connectsafe.api.routes_rank import get_cached_schedule

        schedule = get_cached_schedule()
        prefs = get_user_preferences(user_id)
        return rank_flights(
            schedule_df=schedule,
            airport=str(args.get("airport", "ORD")).strip().upper(),
            arrival_min=int(args.get("arrival_minutes", 840)),
            weekday=int(args.get("weekday", 2)),
            has_checked_bag=bool(args.get("has_checked_bag", False)),
            target_probability=float(args.get("target", 0.95)),
            preferences=prefs,
        )

    elif name == "search_policy":
        from connectsafe.api.routes_policy import get_cached_retriever

        r = retriever or get_cached_retriever()
        return answer_policy_question(query=str(args.get("query", "")), retriever=r)

    elif name == "save_preference":
        key = str(args.get("key", ""))
        val = args.get("value")
        if not key:
            raise ValueError("Preference key is required")
        ok = save_user_preference(user_id, key=key, value=val)
        return {"ok": ok, "saved_key": key, "value": val}

    raise ValueError(f"Unknown tool name: {name}")


# Fake LLM client for offline deterministic testing without network (V-AG7).
class FakeLLMClient:
    def __init__(self, canned_steps: list[dict[str, Any]] | None = None):
        self.canned_steps = canned_steps or []
        self.call_count = 0

    def generate(self, prompt: str) -> dict[str, Any]:
        self.call_count += 1
        if self.canned_steps:
            idx = min(self.call_count - 1, len(self.canned_steps) - 1)
            return self.canned_steps[idx]
        return {"reply": "", "tool_calls": []}


def _run_gemini_turn(
    message: str,
    user_id: str,
    max_steps: int = 4,
    retriever: HybridRetriever | None = None,
) -> tuple[str, list[dict[str, Any]], list[dict[str, Any]]]:
    """Executes a real Gemini function-calling turn using google-genai."""
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=settings.gemini_api_key)
    system_prompt = _load_system_prompt()

    declarations = [
        types.FunctionDeclaration(
            name="get_buffer",
            description="Compute calibrated required layover buffer minutes for an arrival.",
            parameters_json_schema={
                "type": "object",
                "properties": {
                    "airport": {"type": "string", "description": "3-letter IATA hub code"},
                    "arrival_hour": {"type": "integer", "minimum": 0, "maximum": 23},
                    "weekday": {"type": "integer", "minimum": 0, "maximum": 6},
                    "transfer_minutes": {"type": "integer", "minimum": 15, "maximum": 240},
                    "target": {"type": "number", "minimum": 0.5, "maximum": 0.99},
                },
                "required": ["airport", "arrival_hour", "weekday"],
            },
        ),
        types.FunctionDeclaration(
            name="rank_flights",
            description="Rank onward flights by calibrated connection probability and wait time.",
            parameters_json_schema={
                "type": "object",
                "properties": {
                    "airport": {"type": "string"},
                    "arrival_minutes": {"type": "integer", "minimum": 0, "maximum": 1439},
                    "weekday": {"type": "integer", "minimum": 0, "maximum": 6},
                    "has_checked_bag": {"type": "boolean"},
                    "target": {"type": "number", "minimum": 0.5, "maximum": 0.99},
                },
                "required": ["airport", "arrival_minutes", "weekday"],
            },
        ),
        types.FunctionDeclaration(
            name="search_policy",
            description="Search DOT and airline policy documents with verbatim citations.",
            parameters_json_schema={
                "type": "object",
                "properties": {"query": {"type": "string"}},
                "required": ["query"],
            },
        ),
        types.FunctionDeclaration(
            name="save_preference",
            description="Persist a user preference (avoid_airline, max_wait_minutes, etc.).",
            parameters_json_schema={
                "type": "object",
                "properties": {
                    "key": {"type": "string"},
                    "value": {},
                },
                "required": ["key", "value"],
            },
        ),
    ]

    config = types.GenerateContentConfig(
        system_instruction=system_prompt,
        tools=[types.Tool(function_declarations=declarations)],
        temperature=0.2,
    )

    contents: list[types.Content] = [
        types.Content(role="user", parts=[types.Part.from_text(text=message)])
    ]
    executed_calls: list[dict[str, Any]] = []
    tool_results: list[dict[str, Any]] = []

    for _step in range(max_steps + 1):
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=contents,
            config=config,
        )
        fn_calls = response.function_calls or []
        if not fn_calls:
            return (response.text or "").strip(), executed_calls, tool_results

        if _step >= max_steps:
            raise AgentStepLimitError(f"Agent exceeded maximum tool steps ({max_steps})")

        if response.candidates and response.candidates[0].content:
            contents.append(response.candidates[0].content)

        response_parts: list[types.Part] = []
        for fc in fn_calls:
            tc = ToolCall(name=fc.name, args=dict(fc.args or {}))
            res = execute_tool_call(tc, user_id=user_id, retriever=retriever)
            executed_calls.append({"name": tc.name, "args": tc.args, "result": res})
            tool_results.append(res)
            response_parts.append(
                types.Part.from_function_response(name=tc.name, response={"result": res})
            )
        contents.append(types.Content(role="tool", parts=response_parts))

    return "", executed_calls, tool_results


# Runs the agent tool loop with a hard step limit and number grounding (V-AG5 to V-AG9).
def run_agent_turn(
    message: str,
    user_id: str | None = None,
    client: Any = None,
    max_steps: int = 4,
    retriever: HybridRetriever | None = None,
) -> ChatResponse:
    uid = user_id or str(uuid.uuid4())
    chat_id = str(uuid.uuid4())
    tool_results: list[dict[str, Any]] = []
    executed_calls: list[dict[str, Any]] = []
    clarification_needed = False
    reply_candidate = ""

    # Use live Gemini function-calling when GEMINI_API_KEY is configured and no fake client passed
    if client is None and settings.gemini_api_key.strip():
        try:
            reply_candidate, executed_calls, tool_results = _run_gemini_turn(
                message=message,
                user_id=uid,
                max_steps=max_steps,
                retriever=retriever,
            )
        except AgentStepLimitError:
            raise
        except Exception as exc:
            logger.warning(f"Gemini call failed ({exc}); falling back to offline agent router")
            reply_candidate = ""
            executed_calls = []
            tool_results = []

    if not reply_candidate and not executed_calls:
        active_client = client or FakeLLMClient()
        planned_calls, direct_reply, clarification_needed = _parse_offline_tool_calls(message)

        if len(planned_calls) > max_steps:
            raise AgentStepLimitError(f"Agent exceeded maximum tool steps ({max_steps})")

        for tc in planned_calls:
            res = execute_tool_call(tc, user_id=uid, retriever=retriever)
            executed_calls.append({"name": tc.name, "args": tc.args, "result": res})
            tool_results.append(res)

        client_resp = active_client.generate(message)
        reply_candidate = (client_resp.get("reply") or "").strip()

        if not reply_candidate:
            if tool_results:
                reply_candidate = build_template_fallback_answer(tool_results)
            else:
                reply_candidate = direct_reply or GREETING_REPLY

    # Number grounding check (V-AG8, V-AG9)
    if tool_results:
        is_grounded, unsupported = verify_number_grounding(reply_candidate, message, tool_results)
        if not is_grounded:
            logger.warning(
                f"Ungrounded numbers detected ({unsupported}); replacing with template fallback"
            )
            reply_candidate = build_template_fallback_answer(tool_results)
    elif not reply_candidate:
        reply_candidate = GREETING_REPLY

    return ChatResponse(
        chat_id=chat_id,
        user_id=uid,
        reply=reply_candidate,
        tool_calls=executed_calls,
        clarification_needed=clarification_needed,
        disclaimer=DISCLAIMER_TEXT,
    )
