"""Hybrid retrieval combining dense vector similarity and full-text search with RRF (§7.6)."""

from __future__ import annotations

import re
from typing import Any

import numpy as np

from connectsafe.logging_setup import logger
from connectsafe.rag.chunk import PolicyChunk
from connectsafe.rag.embed import embed_texts

STOP_WORDS = {
    "a",
    "about",
    "above",
    "after",
    "again",
    "against",
    "all",
    "am",
    "an",
    "and",
    "any",
    "are",
    "as",
    "at",
    "be",
    "because",
    "been",
    "before",
    "being",
    "below",
    "between",
    "both",
    "but",
    "by",
    "can",
    "did",
    "do",
    "does",
    "doing",
    "don",
    "down",
    "during",
    "each",
    "few",
    "for",
    "from",
    "further",
    "had",
    "has",
    "have",
    "having",
    "he",
    "her",
    "here",
    "hers",
    "herself",
    "him",
    "himself",
    "his",
    "how",
    "if",
    "in",
    "into",
    "is",
    "it",
    "its",
    "itself",
    "just",
    "me",
    "more",
    "most",
    "my",
    "myself",
    "no",
    "nor",
    "not",
    "now",
    "of",
    "off",
    "on",
    "once",
    "only",
    "or",
    "other",
    "our",
    "ours",
    "ourselves",
    "out",
    "over",
    "own",
    "same",
    "she",
    "should",
    "so",
    "some",
    "such",
    "than",
    "that",
    "the",
    "their",
    "theirs",
    "them",
    "themselves",
    "then",
    "there",
    "these",
    "they",
    "this",
    "those",
    "through",
    "to",
    "too",
    "under",
    "until",
    "up",
    "very",
    "was",
    "we",
    "were",
    "what",
    "when",
    "where",
    "which",
    "while",
    "who",
    "whom",
    "why",
    "will",
    "with",
    "you",
    "your",
    "yours",
    "yourself",
    "yourselves",
}


# Computes Reciprocal Rank Fusion (RRF) score for items ranked across multiple lists (§7.6).
def reciprocal_rank_fusion(
    ranked_lists: list[list[str]],
    k: int = 60,
) -> dict[str, float]:
    scores: dict[str, float] = {}
    for r_list in ranked_lists:
        for rank, item_id in enumerate(r_list):
            scores[item_id] = scores.get(item_id, 0.0) + (1.0 / (k + rank + 1))
    return scores


# Performs hybrid search over policy chunks returning top passages (V-RG5, V-RG6).
class HybridRetriever:
    def __init__(self, chunks: list[PolicyChunk] | None = None):
        self.chunks: list[PolicyChunk] = chunks or []
        self.chunk_map: dict[str, PolicyChunk] = {c.chunk_id: c for c in self.chunks}
        self.embeddings: np.ndarray | None = None
        if self.chunks:
            self._index_chunks()

    def _index_chunks(self) -> None:
        texts = [f"{c.heading}\n{c.text}" for c in self.chunks]
        self.embeddings = embed_texts(texts)
        logger.info(
            f"Indexed {len(self.chunks)} policy chunks with dimension {self.embeddings.shape[1]}"
        )

    def add_chunks(self, new_chunks: list[PolicyChunk]) -> None:
        self.chunks.extend(new_chunks)
        self.chunk_map = {c.chunk_id: c for c in self.chunks}
        self._index_chunks()

    def search(
        self,
        query: str,
        top_k: int = 5,
        min_relevance_score: float = 0.005,
    ) -> list[dict[str, Any]]:
        if not self.chunks or self.embeddings is None:
            return []

        # 1. Dense vector ranking (cosine similarity)
        q_emb = embed_texts([query])[0]
        sims = np.dot(self.embeddings, q_emb)
        vector_rank_indices = np.argsort(-sims)[:20]
        vector_ranked_ids = [self.chunks[i].chunk_id for i in vector_rank_indices]
        sim_map = {self.chunks[i].chunk_id: float(sims[i]) for i in vector_rank_indices}

        # 2. Keyword lexical ranking (with stop word filtering)
        raw_terms = set(re.findall(r"\w+", query.lower()))
        q_terms = raw_terms - STOP_WORDS
        if not q_terms:
            q_terms = raw_terms

        lex_scores: list[tuple[int, float]] = []
        for idx, c in enumerate(self.chunks):
            chunk_terms = set(re.findall(r"\w+", c.text.lower())) - STOP_WORDS
            overlap = len(q_terms & chunk_terms)
            lex_scores.append((idx, float(overlap)))

        lex_scores.sort(key=lambda x: -x[1])
        lex_ranked_ids = [self.chunks[idx].chunk_id for idx, _ in lex_scores[:20]]
        lex_map = {self.chunks[idx].chunk_id: int(score) for idx, score in lex_scores[:20]}

        # 3. Reciprocal Rank Fusion (RRF)
        rrf_scores = reciprocal_rank_fusion([vector_ranked_ids, lex_ranked_ids], k=60)
        sorted_by_rrf = sorted(rrf_scores.items(), key=lambda x: -x[1])

        results: list[dict[str, Any]] = []
        for chunk_id, score in sorted_by_rrf[:top_k]:
            if score < min_relevance_score:
                continue

            c = self.chunk_map[chunk_id]
            results.append(
                {
                    "chunk_id": c.chunk_id,
                    "doc_id": c.doc_id,
                    "heading": c.heading,
                    "text": c.text,
                    "source_url": c.source_url,
                    "retrieved_on": c.retrieved_on,
                    "score": round(score, 6),
                    "cosine_sim": round(sim_map.get(chunk_id, 0.0), 4),
                    "keyword_overlap": lex_map.get(chunk_id, 0),
                }
            )

        return results
