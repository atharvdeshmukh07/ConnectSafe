"""Mechanical citation quote verifier ensuring grounded RAG answers (§7.8, §S6.4)."""

from __future__ import annotations

import re


# Normalizes whitespace and casing for robust verbatim citation matching.
def normalize_text_for_comparison(text: str) -> str:
    text = text.lower()
    text = re.sub(r"\s+", " ", text)
    return text.strip()


# Mechanically verifies that a quoted excerpt appears verbatim inside the cited chunk text (V-RG7).
def verify_citation_quote(quote: str, chunk_text: str) -> bool:
    if not quote or not chunk_text:
        return False

    norm_quote = normalize_text_for_comparison(quote)
    norm_chunk = normalize_text_for_comparison(chunk_text)

    # Exact substring match after whitespace and casing normalization
    return norm_quote in norm_chunk


# Validates a list of citation objects against retrieved document chunks.
def validate_citations(
    citations: list[dict[str, str]],
    chunks_map: dict[str, str],
) -> tuple[bool, list[str]]:
    if not citations:
        return True, []

    errors: list[str] = []
    for cit in citations:
        c_id = cit.get("chunk_id")
        quote = cit.get("quote", "")

        if not c_id or c_id not in chunks_map:
            errors.append(f"Citation references unknown or un-retrieved chunk_id: {c_id!r}")
            continue

        chunk_text = chunks_map[c_id]
        if not verify_citation_quote(quote, chunk_text):
            errors.append(
                f"Citation quote verification failed: {quote!r} does not appear in chunk {c_id}"
            )

    is_valid = len(errors) == 0
    return is_valid, errors
