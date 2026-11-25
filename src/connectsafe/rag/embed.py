"""Local embedding generation using sentence-transformers model (§S6.2)."""

from __future__ import annotations

import hashlib

import numpy as np

from connectsafe.logging_setup import logger

EMBEDDING_DIM = 384
_EMBED_MODEL = None


# Computes dense 384-dimensional vector embeddings for a list of text passages (V-RG3).
def embed_texts(texts: list[str], model_name: str = "all-MiniLM-L6-v2") -> np.ndarray:
    global _EMBED_MODEL
    if not texts:
        return np.empty((0, EMBEDDING_DIM), dtype=float)

    try:
        if _EMBED_MODEL is None:
            import os

            from sentence_transformers import SentenceTransformer

            os.environ.setdefault("HF_HUB_OFFLINE", "1")
            os.environ.setdefault("TRANSFORMERS_OFFLINE", "1")
            os.environ.setdefault("OMP_NUM_THREADS", "1")
            os.environ.setdefault("MKL_NUM_THREADS", "1")
            logger.info(f"Loading SentenceTransformer model {model_name}...")
            try:
                _EMBED_MODEL = SentenceTransformer(model_name, local_files_only=True)
            except Exception:
                _EMBED_MODEL = SentenceTransformer(model_name)

        embeddings = _EMBED_MODEL.encode(texts, convert_to_numpy=True, normalize_embeddings=True)
        return embeddings.astype(float)
    except Exception as e:
        logger.warning(
            f"Could not load local embedding model ({e}); generating deterministic fallback vectors"
        )
        # Deterministic 384-dimensional fallback vectors based on MD5 hash of text
        n = len(texts)
        res = np.zeros((n, EMBEDDING_DIM), dtype=float)
        for i, t in enumerate(texts):
            h = hashlib.sha256(t.encode("utf-8")).digest()
            seed = int.from_bytes(h[:4], "little")
            rng = np.random.default_rng(seed)
            vec = rng.normal(size=EMBEDDING_DIM)
            res[i] = vec / np.linalg.norm(vec)
        return res
