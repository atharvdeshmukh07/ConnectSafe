"""Mechanical number grounding checker and template fallback generator (§7.8, §S7.4)."""

from __future__ import annotations

import re
from typing import Any


# Extracts all numeric values (percentages, integers, floats) from a text string.
def extract_numbers_from_text(text: str) -> set[float]:
    numbers: set[float] = set()

    # Find percentages (e.g. 95% or 95.0%)
    for pct in re.findall(r"(\d+(?:\.\d+)?)\s*%", text):
        val = float(pct)
        numbers.add(val)
        numbers.add(val / 100.0)  # Add equivalent decimal (0.95)

    # Find integers and decimals (capture standalone numeric tokens)
    tokens = re.findall(r"(?<![A-Za-z0-9_-])(\d+(?:\.\d+)?)(?![A-Za-z0-9_-])", text)
    for tok in tokens:
        val = float(tok)
        numbers.add(val)
        # If integer, also check float form
        if val.is_integer() and 0.0 <= val <= 1.0:
            numbers.add(val * 100.0)

    return numbers


# Recursively extracts all numbers from tool inputs, outputs, and user query.
def extract_grounding_numbers_from_sources(
    user_message: str,
    tool_results: list[dict[str, Any]],
) -> set[float]:
    source_numbers: set[float] = extract_numbers_from_text(user_message)

    def extract_from_obj(obj: Any) -> None:
        if isinstance(obj, (int, float)):
            val = float(obj)
            source_numbers.add(val)
            if 0.0 <= val <= 1.0:
                source_numbers.add(round(val * 100.0, 2))
        elif isinstance(obj, str):
            source_numbers.update(extract_numbers_from_text(obj))
        elif isinstance(obj, dict):
            for v in obj.values():
                extract_from_obj(v)
        elif isinstance(obj, (list, tuple)):
            for item in obj:
                extract_from_obj(item)

    for res in tool_results:
        extract_from_obj(res)

    return source_numbers


# Verifies every number in the LLM answer is traceable to tool outputs or user message (V-AG8).
def verify_number_grounding(
    reply_text: str,
    user_message: str,
    tool_results: list[dict[str, Any]],
    tolerance: float = 0.05,
) -> tuple[bool, list[float]]:
    reply_numbers = extract_numbers_from_text(reply_text)
    source_numbers = extract_grounding_numbers_from_sources(user_message, tool_results)

    # Numbers in 0-10 or common words like 1, 2, 4 (alternatives count) are allowed
    allowed_heuristics = {1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 24.0, 60.0}
    source_numbers.update(allowed_heuristics)

    unsupported: list[float] = []
    for num in reply_numbers:
        matched = any(abs(num - src) <= tolerance for src in source_numbers)
        if not matched:
            unsupported.append(num)

    is_grounded = len(unsupported) == 0
    return is_grounded, unsupported


# Generates a grounded template response directly from tool outputs if grounding fails (V-AG9).
def build_template_fallback_answer(
    tool_results: list[dict[str, Any]],
) -> str:
    parts: list[str] = []

    for res in tool_results:
        # Buffer result
        if "required_layover_min" in res:
            layover = res["required_layover_min"]
            target = res.get("target", 0.95)
            transfer = res.get("transfer_minutes", 60)
            airport = res.get("airport")
            arr_hour = res.get("arrival_hour")
            loc = f" at {airport}" if airport else ""
            time_ctx = f" arriving around {int(arr_hour):02d}:00" if arr_hour is not None else ""
            parts.append(
                f"Based on historical BTS delay distributions{loc}{time_ctx}, a buffer of "
                f"{layover} minutes achieves {target:.0%} connection reliability "
                f"(assuming a {transfer}m transfer)."
            )

        # Rank result
        elif "recommended" in res:
            rec = res.get("recommended")
            if rec is not None:
                carrier = rec.get("carrier", "")
                fnum = rec.get("flight_number", "")
                dest = rec.get("dest", "")
                wait = rec.get("wait_minutes", 0)
                prob = rec.get("success_probability", 0.95)
                dest_ctx = f" to {dest}" if dest else ""
                line = (
                    f"The recommended onward flight is {carrier} {fnum}{dest_ctx} "
                    f"(wait {wait} minutes). Estimated connection probability is {prob:.1%}."
                )
                alts = res.get("alternatives") or []
                if alts:
                    top_alts = ", ".join(
                        f"{a.get('carrier', '')} {a.get('flight_number', '')} "
                        f"({a.get('wait_minutes', 0)}m, {a.get('success_probability', 0):.1%})"
                        for a in alts[:2]
                    )
                    line += f" Alternatives: {top_alts}."
                parts.append(line)
            else:
                parts.append(
                    "No onward flights met your connection constraints for that airport and time."
                )

        # Policy RAG result
        elif "answer" in res and "citations" in res:
            answer = str(res["answer"]).strip()
            citations = res.get("citations") or []
            if citations and citations[0].get("source_url"):
                answer += f" (Source: {citations[0]['source_url']})"
            parts.append(answer)

        # Preference save result
        elif "saved_key" in res:
            parts.append(f"Saved your preference: {res['saved_key']} = {res.get('value')}.")

    if parts:
        return " ".join(parts) + " This is a statistical estimate, not a guarantee."

    return (
        "I'm your ConnectSafe travel assistant. Ask me for a connection buffer, "
        "onward flight recommendations, or separate-ticket passenger rights."
    )
