"""Policy document ingestion, validation, embedding, and vector storage (§S6.1, §S6.2)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from connectsafe.config import settings
from connectsafe.data.db import check_db_health, get_db_connection
from connectsafe.logging_setup import logger
from connectsafe.rag.chunk import chunk_markdown_by_heading, parse_and_validate_front_matter
from connectsafe.rag.embed import embed_texts


# Ingests, validates, chunks, embeds, and stores policy documents (V-G4, V-RG1..V-RG4).
def ingest_policy_documents(
    policy_dir: str | Path = "policy",
    database_url: str | None = None,
    output_backup: str | Path = "models/policy_chunks.json",
) -> list[dict[str, Any]]:
    p_dir = Path(policy_dir)
    md_files = sorted(list(p_dir.glob("*.md")))
    logger.info(f"Discovered {len(md_files)} policy markdown files in {p_dir}")

    all_chunks = []
    for f in md_files:
        content = f.read_text(encoding="utf-8")
        # 1. Front-matter validation (V-G4)
        parse_and_validate_front_matter(content, str(f))

        # 2. Chunking by heading (V-RG1, V-RG2)
        chunks = chunk_markdown_by_heading(content, str(f))
        all_chunks.extend(chunks)
        logger.info(f"Chunked {f.name} into {len(chunks)} heading-based chunks")

    # 3. Embedding chunks with sentence-transformers (V-RG3)
    texts = [c.text for c in all_chunks]
    embeddings = embed_texts(texts)

    serialized_chunks: list[dict[str, Any]] = []
    for c, emb in zip(all_chunks, embeddings, strict=True):
        serialized_chunks.append(
            {
                "chunk_id": c.chunk_id,
                "doc_id": c.doc_id,
                "heading": c.heading,
                "text": c.text,
                "source_url": c.source_url,
                "retrieved_on": c.retrieved_on,
                "token_count": c.token_count,
                "embedding": emb.tolist(),
            }
        )

    # 4. Storage into PostgreSQL pgvector (V-RG4)
    target_url = database_url or settings.serving_database_url or settings.database_url
    if check_db_health(target_url):
        with get_db_connection(target_url) as conn:
            with conn.cursor() as cur:
                # Ensure table exists
                cur.execute(
                    """
                    CREATE TABLE IF NOT EXISTS policy_chunks (
                        chunk_id     BIGSERIAL PRIMARY KEY,
                        doc_id       TEXT NOT NULL,
                        heading      TEXT,
                        text         TEXT NOT NULL,
                        source_url   TEXT NOT NULL,
                        retrieved_on DATE NOT NULL,
                        embedding    vector(384) NOT NULL,
                        tsv          tsvector GENERATED ALWAYS AS (
                            to_tsvector('english', text)
                        ) STORED
                    );
                    CREATE INDEX IF NOT EXISTS policy_chunks_tsv_idx
                        ON policy_chunks USING GIN (tsv);
                    """
                )
                for item in serialized_chunks:
                    # Idempotent re-ingest: delete then insert
                    cur.execute(
                        "DELETE FROM policy_chunks WHERE doc_id = %s AND heading = %s;",
                        (item["doc_id"], item["heading"]),
                    )
                    emb_str = f"[{','.join(str(x) for x in item['embedding'])}]"
                    insert_sql = """
                        INSERT INTO policy_chunks (
                            doc_id, heading, text, source_url, retrieved_on, embedding
                        )
                        VALUES (%s, %s, %s, %s, %s, %s::vector);
                    """
                    cur.execute(
                        insert_sql,
                        (
                            item["doc_id"],
                            item["heading"],
                            item["text"],
                            item["source_url"],
                            item["retrieved_on"],
                            emb_str,
                        ),
                    )
        logger.info(f"Successfully loaded {len(serialized_chunks)} chunks into PostgreSQL pgvector")

    # 5. Save local backup for standalone serving and CI tests
    out_path = Path(output_backup)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(serialized_chunks, indent=2), encoding="utf-8")
    logger.info(f"Recorded policy chunks artifact in {output_backup}")

    return serialized_chunks


if __name__ == "__main__":
    ingest_policy_documents()
