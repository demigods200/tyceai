"""
General steps:
1. Schema migration of new tables/columns
2. Data migration script to populate new tables/columns
3. Deploy new application code that uses new tables/columns
4. Test the app, run tests if available and fix any bugs if any, rollback if necessary. For this step consider using a Feature Flag or Maintenance Mode to prevent users from accessing the app during the migration.
5. Schema migration of deleting old tables, to be run later, e.g. after a few hours or days

- You can either introduce new columns or new tables. If it's a big change of the table or multiple tables, then it's better to create a new table.
- Create backup if necessary (e.g. with pg_dump)
- In order not to block other developers, separate the deployment of steps into different deployments (e.g. push application code changes after the data migration script is run)


Step 2, data migration script:
ideally it's as simple as triggering a /knowledge-base/document/upload endpoint for each file in the knowledge base.

1. Migrate S3 files to flat structure
2. Migrate to knowledge_base_document_new table
3. Ingest chunks into Chunk table

"""
