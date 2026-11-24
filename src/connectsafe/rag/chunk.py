"""Corpus front-matter validation and token-aware heading chunker (§S6.1)."""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any

import yaml

from connectsafe.errors import DataValidationError
from connectsafe.logging_setup import logger

REQUIRED_FRONT_MATTER_FIELDS = {"doc_id", "publisher", "source_url", "retrieved_on", "licence_note"}


@dataclass(frozen=True)
class PolicyChunk:
    chunk_id: str
    doc_id: str
    heading: str
    text: str
    source_url: str
    retrieved_on: str
    token_count: int


# Parses and validates YAML front matter from markdown policy documents (V-G4).
def parse_and_validate_front_matter(
    content: str, file_path: str = ""
) -> tuple[dict[str, Any], str]:
    pattern = r"^---\s*\n(.*?)\n---\s*\n(.*)$"
    match = re.match(pattern, content, flags=re.DOTALL)
    if not match:
        raise DataValidationError(f"Missing YAML front matter in policy document: {file_path}")

    yaml_str, body = match.group(1), match.group(2)
    try:
        metadata = yaml.safe_load(yaml_str) or {}
    except Exception as e:
        raise DataValidationError(f"Malformed YAML in front matter ({file_path}): {e}") from e

    missing = REQUIRED_FRONT_MATTER_FIELDS - set(metadata.keys())
    if missing:
        raise DataValidationError(
            f"Front matter in {file_path} missing required fields: {sorted(missing)}"
        )

    return metadata, body.strip()


# Chunks markdown content by heading sections with token bounds (V-RG1, V-RG2).
def chunk_markdown_by_heading(
    markdown_content: str,
    file_path: str = "",
    target_tokens: int = 300,
    max_tokens: int = 600,
) -> list[PolicyChunk]:
    metadata, body = parse_and_validate_front_matter(markdown_content, file_path)
    doc_id = str(metadata["doc_id"])
    source_url = str(metadata["source_url"])
    retrieved_on = str(metadata["retrieved_on"])

    # Split by markdown headers (# or ##)
    sections = re.split(r"\n(?=#{1,3}\s+)", body)
    chunks: list[PolicyChunk] = []

    for idx, sec in enumerate(sections):
        sec = sec.strip()
        if not sec:
            continue

        lines = sec.split("\n", 1)
        if lines[0].startswith("#"):
            heading = lines[0].lstrip("#").strip()
            content = lines[1].strip() if len(lines) > 1 else lines[0]
        else:
            heading = "General Policy"
            content = sec

        words = content.split()
        token_count = len(words)

        if token_count == 0:
            continue

        # If section is very large, split into sub-chunks
        if token_count > max_tokens:
            sub_chunks = [
                words[i : i + target_tokens] for i in range(0, token_count, target_tokens - 30)
            ]
            for sub_idx, sub_words in enumerate(sub_chunks):
                text_part = " ".join(sub_words)
                chunk_id = f"{doc_id}_{idx}_{sub_idx}"
                chunks.append(
                    PolicyChunk(
                        chunk_id=chunk_id,
                        doc_id=doc_id,
                        heading=heading,
                        text=text_part,
                        source_url=source_url,
                        retrieved_on=retrieved_on,
                        token_count=len(sub_words),
                    )
                )
        else:
            chunk_id = f"{doc_id}_{idx}"
            chunks.append(
                PolicyChunk(
                    chunk_id=chunk_id,
                    doc_id=doc_id,
                    heading=heading,
                    text=content,
                    source_url=source_url,
                    retrieved_on=retrieved_on,
                    token_count=token_count,
                )
            )

    logger.info(f"Chunked document {doc_id} into {len(chunks)} passages")
    return chunks
