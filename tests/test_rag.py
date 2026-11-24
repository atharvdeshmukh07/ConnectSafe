"""Tests for RAG chunking, hybrid retrieval, and mechanical citation validation (V-G4 to V-RG8)."""

import pytest
from fastapi.testclient import TestClient

from connectsafe.api.main import app
from connectsafe.errors import DataValidationError
from connectsafe.rag.answer import answer_policy_question
from connectsafe.rag.chunk import chunk_markdown_by_heading, parse_and_validate_front_matter
from connectsafe.rag.citations import validate_citations, verify_citation_quote
from connectsafe.rag.embed import EMBEDDING_DIM, embed_texts
from connectsafe.rag.retrieve import HybridRetriever, reciprocal_rank_fusion


@pytest.fixture
def sample_policy_doc():
    return """---
doc_id: dot-baggage-rules
publisher: US Department of Transportation
source_url: https://www.transportation.gov/airconsumer/baggage
retrieved_on: 2026-01-15
licence_note: US government public information
---
# Baggage Retrieval on Separate Tickets
Passengers on separate tickets must collect checked bags at the carousel in the hub.
You must re-check bags at the onward airline counter prior to the baggage cutoff.

# Missed Connections Liability
The connecting airline has no obligation to rebook passengers who miss their flight.
"""


def test_front_matter_validation(sample_policy_doc):
    """Verify complete front matter parses and invalid front matter raises error (V-G4)."""
    meta, body = parse_and_validate_front_matter(sample_policy_doc)
    assert meta["doc_id"] == "dot-baggage-rules"
    assert "Baggage Retrieval" in body

    # Missing required field raises DataValidationError
    bad_doc = """---
doc_id: bad-doc
source_url: https://example.com
---
# Content
"""
    with pytest.raises(DataValidationError):
        parse_and_validate_front_matter(bad_doc)


def test_chunking_bounds_and_determinism(sample_policy_doc):
    """Verify chunking produces bounded token counts and deterministic IDs (V-RG1, V-RG2)."""
    chunks1 = chunk_markdown_by_heading(sample_policy_doc)
    chunks2 = chunk_markdown_by_heading(sample_policy_doc)

    assert len(chunks1) == 2
    for c in chunks1:
        assert 0 < c.token_count <= 600
        assert c.chunk_id.startswith("dot-baggage-rules_")

    # V-RG2: Deterministic chunk IDs
    assert [c.chunk_id for c in chunks1] == [c.chunk_id for c in chunks2]


def test_embedding_dimension():
    """Verify embedding dimension matches database schema 384 dimensions (V-RG3)."""
    vecs = embed_texts(["Test flight layover policy"])
    assert vecs.shape == (1, EMBEDDING_DIM)
    assert vecs.shape[1] == 384


def test_reciprocal_rank_fusion_logic():
    """Verify RRF rank merging scores (V-RG5)."""
    list1 = ["chunk_A", "chunk_B", "chunk_C"]
    list2 = ["chunk_B", "chunk_A", "chunk_D"]

    scores = reciprocal_rank_fusion([list1, list2], k=60)
    # chunk_A and chunk_B appear in top positions in both lists
    assert scores["chunk_A"] > scores["chunk_C"]
    assert scores["chunk_B"] > scores["chunk_D"]


def test_hybrid_retriever_finds_relevant_chunk(sample_policy_doc):
    """Verify hybrid search ranks query relevant passage in top results (V-RG5, V-RG6)."""
    chunks = chunk_markdown_by_heading(sample_policy_doc)
    retriever = HybridRetriever(chunks)

    results = retriever.search("baggage collection on separate tickets", top_k=2)
    assert len(results) > 0
    top = results[0]
    assert top["doc_id"] == "dot-baggage-rules"
    assert "carousel" in top["text"]
    assert "source_url" in top


def test_mechanical_citation_verifier_rejects_fabrications():
    """Verify mechanical verifier rejects quotes not present in chunk (V-RG7)."""
    chunk_text = "Passengers must collect their checked bags at the carousel in the hub airport."

    # Authentic quote
    valid_quote = "collect their checked bags at the carousel"
    assert verify_citation_quote(valid_quote, chunk_text) is True

    # Hallucinated / modified quote
    fabricated_quote = "Airlines will always transfer your bags automatically"
    assert verify_citation_quote(fabricated_quote, chunk_text) is False

    # Validation helper
    is_valid, errors = validate_citations(
        [{"chunk_id": "c1", "quote": fabricated_quote}],
        {"c1": chunk_text},
    )
    assert is_valid is False
    assert len(errors) == 1


def test_answer_generation_and_abstention(sample_policy_doc):
    """Verify verified answers are produced and out-of-scope queries abstain (V-RG8)."""
    chunks = chunk_markdown_by_heading(sample_policy_doc)
    retriever = HybridRetriever(chunks)

    # In-scope question
    ans = answer_policy_question("What happens to checked bags on separate tickets?", retriever)
    assert ans["abstained"] is False
    assert ans["verified"] is True
    assert len(ans["citations"]) > 0

    # Out-of-scope question with zero overlap
    ans_out = answer_policy_question("What is the recipe for chocolate chip cookies?", retriever)
    # Either abstains or reports low relevance
    assert ans_out["abstained"] is True


def test_policy_search_api_route():
    """Verify POST /policy/search returns retrieved passages."""
    client = TestClient(app)
    response = client.post("/policy/search", json={"query": "baggage re-check", "k": 3})
    assert response.status_code == 200
    data = response.json()
    assert "results" in data
    assert len(data["results"]) > 0
