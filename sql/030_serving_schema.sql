-- 030_serving_schema.sql
-- Serving database tables: policy chunks with pgvector embeddings, user preferences, and chat logs

CREATE TABLE IF NOT EXISTS policy_chunks (
    chunk_id     BIGSERIAL PRIMARY KEY,
    doc_id       TEXT NOT NULL,
    heading      TEXT,
    text         TEXT NOT NULL,
    source_url   TEXT NOT NULL,
    retrieved_on DATE NOT NULL,
    embedding    vector(384) NOT NULL,
    tsv          tsvector GENERATED ALWAYS AS (to_tsvector('english', text)) STORED
);

CREATE INDEX IF NOT EXISTS policy_chunks_tsv_idx ON policy_chunks USING GIN (tsv);

CREATE TABLE IF NOT EXISTS users (
    user_id    UUID PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS preferences (
    user_id    UUID REFERENCES users(user_id) ON DELETE CASCADE,
    key        TEXT NOT NULL,
    value      JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, key)
);

CREATE TABLE IF NOT EXISTS chat_log (
    chat_id       UUID PRIMARY KEY,
    user_id       UUID REFERENCES users(user_id) ON DELETE SET NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    tool_calls    JSONB,
    latency_ms    INTEGER,
    model_version TEXT,
    ok            BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS feedback (
    chat_id    UUID REFERENCES chat_log(chat_id) ON DELETE CASCADE,
    thumbs     SMALLINT NOT NULL CHECK (thumbs IN (-1, 1)),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
