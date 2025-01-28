
# PostgreSQL Database with pgvector extension

## Connecting to the database - Local

Directly with `psql` to container:
`psql postgresql://tyce_user:secure_password@localhost:5432`

Enter into `psql` shell of db container (e.g. to execute SQL commands):
`docker compose exec db psql -U tyce_user -d tyce_db`

## GUI tools
You can install TablePlus if you are on Mac or pgAdmin if you are on Windows or Mac.

## SQL commands:
See database records:
`SELECT id, substring(content, 1, 50) as content_sample, substring(fts::text, 1, 50) as fts_sample, substring(embedding::text, 1, 50) as embedding_sample FROM documents ORDER BY created_at DESC LIMIT 2;`

Delete all records and reset auto-increment:
`TRUNCATE TABLE documents RESTART IDENTITY;`
