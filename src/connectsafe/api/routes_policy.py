"""FastAPI route exposing hybrid policy search (§11.1)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from connectsafe.api.ratelimit import rate_limiter
from connectsafe.rag.chunk import PolicyChunk
from connectsafe.rag.retrieve import HybridRetriever

router = APIRouter(tags=["policy"])

_CACHED_RETRIEVER: HybridRetriever | None = None


def get_cached_retriever() -> HybridRetriever:
    global _CACHED_RETRIEVER
    if _CACHED_RETRIEVER is not None:
        return _CACHED_RETRIEVER

    # Seed sample policy chunks for standalone serving
    chunks = [
        PolicyChunk(
            chunk_id="bag_cutoffs_1",
            doc_id="dot-delayed-bags",
            heading="Baggage Cutoff Deadlines",
            text=(
                "On separate ticket itineraries, passengers must retrieve checked baggage at "
                "the connection hub, re-check it at the second counter, and clear TSA security."
            ),
            source_url="https://www.transportation.gov/airconsumer/baggage",
            retrieved_on="2026-01-15",
            token_count=35,
        ),
        PolicyChunk(
            chunk_id="self_transfer_rights_1",
            doc_id="dot-separate-tickets",
            heading="Separate Tickets and Passenger Rights",
            text=(
                "When flights are booked on separate tickets, each contract is independent. "
                "If the first flight is late, the second airline has no duty to rebook."
            ),
            source_url="https://www.transportation.gov/airconsumer/fly-rights",
            retrieved_on="2026-01-15",
            token_count=38,
        ),
    ]

    _CACHED_RETRIEVER = HybridRetriever(chunks=chunks)
    return _CACHED_RETRIEVER


class SearchRequest(BaseModel):
    query: str = Field(min_length=3, max_length=500)
    k: int = Field(default=5, ge=1, le=20)


@router.post("/policy/search")
def post_policy_search(request: Request, body: SearchRequest) -> dict[str, Any]:
    client_ip = request.client.host if request.client else "127.0.0.1"
    if not rate_limiter.is_allowed(client_ip):
        raise HTTPException(status_code=429, detail="Too many requests; rate limit exceeded.")

    retriever = get_cached_retriever()
    results = retriever.search(body.query, top_k=body.k)
    return {"results": results}
