-- Create extensions
CREATE EXTENSION IF NOT EXISTS "vector";

CREATE TABLE knowledge_base_documents (
    file_path text PRIMARY KEY,
    id bigint GENERATED ALWAYS AS IDENTITY,
    file_name text NOT NULL,
    title text NOT NULL,
    client_name text NOT NULL,
    project_name text NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    content text NOT NULL,
    fts tsvector GENERATED ALWAYS AS (to_tsvector('english', content)) STORED,
    embedding vector(3072) NOT NULL
);

-- Create an index for the full-text search
CREATE INDEX ON knowledge_base_documents USING GIN (fts);

-- Note, we are not building an index as pgvector only supports hnsw for <=2000 dim vectors
-- create index on knowledge_base_documents using hnsw (embedding vector_ip_ops);
