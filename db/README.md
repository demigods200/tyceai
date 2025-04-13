
# PostgreSQL Database with pgvector extension

## Local set-up
1. Fill in `.env` file with correct values using `.env.example` as a reference
2. [Optional] Install TablePlus if you are on Mac or pgAdmin if you are on Windows or Mac for a better GUI experience.

## Connecting to the database - Local

1. Using GUI like TablePlus or pgAdmin
2. Directly with `psql` to container:
`psql postgresql://tyce_user:secure_password@localhost:5432`
3. Directly into the container.
Enter into `psql` shell of db container (e.g. to execute SQL commands):
`docker compose exec db psql -U tyce_user -d tyce_db`

## Connecting to the database - Cloud (Digital Ocean)

1. Get credentials (DATABASE_URL) from Digital Ocean
2. `psql $DATABASE_URL`

## Database Migrations
TODO: use Alembic to migrate between environments, for now it's manual. Note that we have to run the `init.sql` manually in dev/prod databases.

## Useful SQL commands:
See database records:
`SELECT file_path, substring(content, 1, 50) as content_sample, substring(fts::text, 1, 50) as fts_sample, substring(embedding::text, 1, 50) as embedding_sample FROM documents ORDER BY created_at DESC LIMIT 2;`

Delete all records and reset auto-increment:
`TRUNCATE TABLE documents RESTART IDENTITY;`

## Migrate to most recent database schema with Alembic
`docker compose exec backend uv run alembic upgrade head`
