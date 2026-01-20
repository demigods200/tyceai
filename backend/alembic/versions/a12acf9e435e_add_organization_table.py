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


def downgrade() -> None:
    """Downgrade schema."""
    # Drop organization-based indexes
    op.drop_index("kb_doc_org_drive_idx", table_name="knowledge_base_document_new", if_exists=True)
    op.drop_index(
        "ix_knowledge_base_document_new_organization_id", table_name="knowledge_base_document_new", if_exists=True
    )

    # Drop organization_id foreign key and column
    op.drop_constraint("fk_kb_doc_organization", "knowledge_base_document_new", type_="foreignkey")
    op.drop_column("knowledge_base_document_new", "organization_id")

    # Drop organization table
    op.drop_index("ix_organization_domain_lower", table_name="organization")
    op.drop_index("ix_organization_domain", table_name="organization")
    op.drop_table("organization")
