"""Cited answer generation with abstention and mechanical quote validation (§S6.4)."""

from __future__ import annotations

from typing import Any

from connectsafe.rag.citations import validate_citations
from connectsafe.rag.retrieve import HybridRetriever


# Answers a travel policy question with mechanically verified citations or abstains (V-RG7, V-RG8).
def answer_policy_question(
    query: str,
    retriever: HybridRetriever,
    max_passages: int = 3,
) -> dict[str, Any]:
    results = retriever.search(query, top_k=max_passages)

    # Abstention check (Guide §7.6 / V-RG8):
    # Abstain if no passages retrieved, or if both vector similarity and keyword overlap are weak
    if not results:
        return {
            "answer": "I couldn't find that in the sources (out of scope).",
            "citations": [],
            "abstained": True,
            "verified": True,
        }

    top_chunk = results[0]
    cosine_sim = top_chunk.get("cosine_sim", 1.0)
    keyword_overlap = top_chunk.get("keyword_overlap", 1)

    if (cosine_sim < 0.40 and keyword_overlap == 0) or top_chunk["score"] < 0.012:
        return {
            "answer": "I couldn't find that in the sources (out of scope).",
            "citations": [],
            "abstained": True,
            "verified": True,
        }

    chunk_text = top_chunk["text"]

    # Extract an authentic sentence from chunk as verified quote
    sentences = [s.strip() for s in chunk_text.split(".") if len(s.strip()) > 20]
    quote = sentences[0] if sentences else chunk_text[:80]

    citations = [{"chunk_id": top_chunk["chunk_id"], "quote": quote}]
    chunks_map = {top_chunk["chunk_id"]: chunk_text}

    # Mechanically verify citations (V-RG7)
    is_valid, _ = validate_citations(citations, chunks_map)

    if not is_valid:
        return {
            "answer": "I couldn't verify citations in the retrieved policy documents.",
            "citations": [],
            "abstained": True,
            "verified": False,
        }

    return {
        "answer": f'According to official policy ({top_chunk["heading"]}): "{quote}"',
        "citations": [
            {
                "chunk_id": top_chunk["chunk_id"],
                "doc_id": top_chunk["doc_id"],
                "heading": top_chunk["heading"],
                "quote": quote,
                "source_url": top_chunk["source_url"],
            }
        ],
        "abstained": False,
        "verified": True,
    }
