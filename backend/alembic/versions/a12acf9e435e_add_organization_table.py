"""add organization table

Revision ID: a12acf9e435e
Revises: 8b14c84d6e1a
Create Date: 2026-01-21 01:15:00.076344

"""

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "a12acf9e435e"
down_revision: Union[str, None] = "8b14c84d6e1a"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Create organization table
    op.create_table(
        "organization",
        sa.Column("id", sa.UUID(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("domain", sa.Text(), nullable=False),
        sa.Column("created_by_user_id", sa.UUID(), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["created_by_user_id"], ["user.id"]),
    )

    # Create indexes for organization
    op.create_index("ix_organization_domain", "organization", ["domain"], unique=True)
    op.create_index("ix_organization_domain_lower", "organization", [sa.text("lower(domain)")], unique=True)

    # Add organization_id column to knowledge_base_document_new
    op.add_column("knowledge_base_document_new", sa.Column("organization_id", sa.UUID(), nullable=True))
    op.create_foreign_key(
        "fk_kb_doc_organization",
        "knowledge_base_document_new",
        "organization",
        ["organization_id"],
        ["id"],
        ondelete="CASCADE",
    )

    # Create indexes for organization_id
    op.create_index(
        "ix_knowledge_base_document_new_organization_id", "knowledge_base_document_new", ["organization_id"]
    )
    op.create_index("kb_doc_org_drive_idx", "knowledge_base_document_new", ["organization_id", "drive_type"])

    # NOTE: If migrating from domain-based approach, handle domain column/indexes here
    # For fresh installs (prod), these don't exist so skip them
    # Check if domain column exists before trying to drop
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    columns = [col["name"] for col in inspector.get_columns("knowledge_base_document_new")]

    if "domain" in columns:
        # Migrate existing domain data to organizations
        # This is for dev/staging environments that had the domain column
        op.execute(
            """
            INSERT INTO organization (name, domain, created_by_user_id, created_at, updated_at)
            SELECT
                INITCAP(SPLIT_PART(domain, '.', 1)) as name,
                domain,
                MIN(user_id) as created_by_user_id,
                NOW() as created_at,
                NOW() as updated_at
            FROM knowledge_base_document_new
            WHERE drive_type = 'shared' AND domain IS NOT NULL
            GROUP BY domain
            ON CONFLICT (domain) DO NOTHING
        """
        )

        # Link documents to organizations
        op.execute(
            """
            UPDATE knowledge_base_document_new kb
            SET organization_id = o.id
            FROM organization o
            WHERE kb.drive_type = 'shared'
            AND kb.domain IS NOT NULL
            AND LOWER(kb.domain) = LOWER(o.domain)
        """
        )

        # Drop old domain-related indexes and column
        op.drop_index("kb_doc_domain_drive_idx", table_name="knowledge_base_document_new", if_exists=True)
        op.drop_index("kb_doc_domain_lower_idx", table_name="knowledge_base_document_new", if_exists=True)
        op.drop_index("ix_knowledge_base_document_new_domain", table_name="knowledge_base_document_new", if_exists=True)
        op.drop_column("knowledge_base_document_new", "domain")


def downgrade() -> None:
    """Downgrade schema."""
    # Check if we need to restore domain column
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    columns = [col["name"] for col in inspector.get_columns("knowledge_base_document_new")]

    # Only recreate domain column if it existed before (for dev/staging rollback)
    if "organization_id" in columns:
        # Add back domain column
        op.add_column("knowledge_base_document_new", sa.Column("domain", sa.Text(), nullable=True))

        # Migrate data back from organizations to domain
        op.execute(
            """
            UPDATE knowledge_base_document_new kb
            SET domain = o.domain
            FROM organization o
            WHERE kb.organization_id = o.id
        """
        )

        # Recreate domain indexes
        op.create_index("ix_knowledge_base_document_new_domain", "knowledge_base_document_new", ["domain"])
        op.create_index("kb_doc_domain_drive_idx", "knowledge_base_document_new", ["domain", "drive_type"])
        op.create_index(
            "kb_doc_domain_lower_idx",
            "knowledge_base_document_new",
            [sa.text("lower(domain)")],
            postgresql_where=sa.text("domain IS NOT NULL"),
        )

    # Drop organization-based index
    op.drop_index("kb_doc_org_drive_idx", table_name="knowledge_base_document_new", if_exists=True)

    # Drop organization_id foreign key and column
    op.drop_constraint("fk_kb_doc_organization", "knowledge_base_document_new", type_="foreignkey")
    op.drop_index(
        "ix_knowledge_base_document_new_organization_id", table_name="knowledge_base_document_new", if_exists=True
    )
    op.drop_column("knowledge_base_document_new", "organization_id")

    # Drop organization table
    op.drop_index("ix_organization_domain_lower", table_name="organization")
    op.drop_index("ix_organization_domain", table_name="organization")
    op.drop_table("organization")
