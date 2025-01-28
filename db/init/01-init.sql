-- Create extensions
CREATE EXTENSION IF NOT EXISTS "vector";

CREATE TABLE documents (
    id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    content text NOT NULL,
    fts tsvector GENERATED ALWAYS AS (to_tsvector('english', content)) STORED,
    embedding vector(3072) NOT NULL
);

-- Create an index for the full-text search
CREATE INDEX ON documents USING GIN (fts);

-- Note, we are not building an index as pgvector only supports hnsw for <=2000 dim vectors
-- create index on documents using hnsw (embedding vector_ip_ops);
