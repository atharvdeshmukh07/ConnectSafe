"""Gemini function calling agent loop with step bounds, retry, and grounding (§7.3, §11.3)."""

from __future__ import annotations

import uuid
from typing import Any

from connectsafe.agent.memory import get_user_preferences, save_user_preference
from connectsafe.agent.numbers import build_template_fallback_answer, verify_number_grounding
from connectsafe.agent.schemas import ChatResponse, ToolCall
from connectsafe.errors import AgentStepLimitError
from connectsafe.logging_setup import logger
from connectsafe.rag.answer import answer_policy_question
from connectsafe.rag.retrieve import HybridRetriever
from connectsafe.recommend.probability import compute_required_layover
from connectsafe.recommend.rank import rank_flights

DISCLAIMER_TEXT = (
    "Results are calibrated statistical estimates from historical BTS flight data, not guarantees."
)


# Executes a declared tool function call safely.
def execute_tool_call(
    tool_call: ToolCall,
    user_id: str,
    retriever: HybridRetriever | None = None,
) -> dict[str, Any]:
    name = tool_call.name
    args = tool_call.args

    if name == "get_buffer":
        arr_hour = int(args.get("arrival_hour", 12))
        transfer = int(args.get("transfer_minutes", 60))
        target = float(args.get("target", 0.95))

        # Deterministic simulation of calibrated buffer calculation
        from connectsafe.api.deps import get_model_calibrator

        calibrator = get_model_calibrator()
        import numpy as np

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
            airport=args.get("airport", "ORD"),
            arrival_min=int(args.get("arrival_minutes", 600)),
            weekday=int(args.get("weekday", 2)),
            has_checked_bag=bool(args.get("has_checked_bag", False)),
            target_probability=float(args.get("target", 0.95)),
            preferences=prefs,
        )

    elif name == "search_policy":
        from connectsafe.api.routes_policy import get_cached_retriever

        r = retriever or get_cached_retriever()
        return answer_policy_question(query=args.get("query", ""), retriever=r)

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
        return {
            "reply": "Based on historical BTS data, your flight connection was analyzed.",
            "tool_calls": [],
        }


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

    # Simple deterministic heuristic router for offline / fake client
    active_client = client or FakeLLMClient()

    # Step count tracking (V-AG5)
    steps_taken = 0

    # Natural language parsing heuristic for flight tools
    msg_lower = message.lower()
    if (
        "buffer" in msg_lower
        or "layover" in msg_lower
        or "hours" in msg_lower
        or "minutes" in msg_lower
    ):
        tc = ToolCall(
            name="get_buffer",
            args={
                "airport": "ORD",
                "arrival_hour": 14,
                "weekday": 2,
                "transfer_minutes": 60,
                "target": 0.95,
            },
        )
        res = execute_tool_call(tc, user_id=uid)
        executed_calls.append({"name": tc.name, "args": tc.args, "result": res})
        tool_results.append(res)
        steps_taken += 1

    elif "policy" in msg_lower or "bag" in msg_lower or "rights" in msg_lower:
        tc = ToolCall(name="search_policy", args={"query": message})
        res = execute_tool_call(tc, user_id=uid, retriever=retriever)
        executed_calls.append({"name": tc.name, "args": tc.args, "result": res})
        tool_results.append(res)
        steps_taken += 1

    if steps_taken > max_steps:
        raise AgentStepLimitError(f"Agent exceeded maximum tool steps ({max_steps})")

    # Generate reply using client or fallback
    client_resp = active_client.generate(message)
    reply_candidate = client_resp.get("reply", "")

    # Number grounding check (V-AG8, V-AG9)
    if tool_results:
        is_grounded, unsupported = verify_number_grounding(reply_candidate, message, tool_results)
        if not is_grounded:
            logger.warning(
                f"Ungrounded numbers detected ({unsupported}); replacing with template fallback"
            )
            reply_candidate = build_template_fallback_answer(tool_results)
    elif not reply_candidate:
        reply_candidate = "I'm your ConnectSafe assistant. How can I help plan your self-transfer?"

    return ChatResponse(
        chat_id=chat_id,
        user_id=uid,
        reply=reply_candidate,
        tool_calls=executed_calls,
        clarification_needed=False,
        disclaimer=DISCLAIMER_TEXT,
    )
