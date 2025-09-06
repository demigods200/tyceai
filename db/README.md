
# PostgreSQL Database with pgvector extension

## Local set-up
1. Fill in `.env` file with correct values using `.env.example` as a reference
2. [Optional] Install TablePlus if you are on Mac or pgAdmin if you are on Windows or Mac for a better GUI experience. There is also [`pgcli`](https://www.pgcli.com/install) bash plugin that you can use when connecting directly to the db! pgcli in comparison to plain psql renders the output and provides autocompletion.

## Connecting to the database - Local

1. Using GUI like TablePlus or pgAdmin
2. Directly with `psql` or `pgcli` to container:
`psql postgresql://tyce_user:secure_password@localhost:5432`
3. Directly into the container.
Enter into `psql` shell of db container (e.g. to execute SQL commands):
`docker compose exec db psql -U tyce_user -d tyce_db`

## Connecting to the database - Cloud (Digital Ocean)

1. Get credentials (DATABASE_URL) from Digital Ocean
2. `psql $DATABASE_URL`

## Database Migrations with Alembic

1. Create migration script `uv run alembic revision --autogenerate -m "__commit_message__"`
2. Review migration script that it's correct and modify if needed
3. Upgrade database with this script: `docker compose exec backend uv run alembic upgrade head`

## Switching btw git branches that have different alembic branches
1. Downgrade `alembic downgrade <revision>` to common "branchpoint"
2. `git checkout <branch_name>`
3. `alembic upgrade head`

## Merging migration branches
1. Use `merge` to merge 2 alembic branches/revisions and thus creating a new migration


## Useful SQL commands:
See database records:
`SELECT file_path, substring(content, 1, 50) as content_sample, substring(fts::text, 1, 50) as fts_sample, substring(embedding::text, 1, 50) as embedding_sample FROM documents ORDER BY created_at DESC LIMIT 2;`

Delete all records and reset auto-increment:
`TRUNCATE TABLE documents RESTART IDENTITY;`
