"""FastAPI routes for conversational agent chat and user feedback (§11.1)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, Request

from connectsafe.agent.loop import run_agent_turn
from connectsafe.agent.schemas import ChatMessageRequest, ChatResponse, FeedbackRequest
from connectsafe.api.ratelimit import llm_cap_tracker, rate_limiter
from connectsafe.logging_setup import logger

router = APIRouter(tags=["chat"])

_IN_MEMORY_FEEDBACK: list[dict[str, Any]] = []


@router.post("/chat", response_model=ChatResponse)
def post_chat(request: Request, body: ChatMessageRequest) -> ChatResponse:
    # 1. Rate limiting (V-A4)
    client_ip = request.client.host if request.client else "127.0.0.1"
    if not rate_limiter.is_allowed(client_ip):
        raise HTTPException(status_code=429, detail="Too many requests; rate limit exceeded.")

    # 2. Daily LLM quota cap (V-A5)
    if not llm_cap_tracker.can_call():
        raise HTTPException(
            status_code=429,
            detail="Daily LLM evaluation cap reached. Please try again tomorrow.",
        )

    llm_cap_tracker.record_call()

    # 3. Execute turn
    resp = run_agent_turn(message=body.message, user_id=body.user_id)
    return resp


@router.post("/feedback")
def post_feedback(body: FeedbackRequest) -> dict[str, bool]:
    _IN_MEMORY_FEEDBACK.append({"chat_id": body.chat_id, "thumbs": body.thumbs})
    logger.info(f"Recorded feedback: chat_id={body.chat_id}, thumbs={body.thumbs}")
    return {"ok": True}
