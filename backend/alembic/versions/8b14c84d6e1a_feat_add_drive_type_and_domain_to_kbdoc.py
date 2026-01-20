"""feat: add drive_type and domain to kbdoc

Revision ID: 8b14c84d6e1a
Revises: 423d2aa18be1
Create Date: 2026-01-14 14:07:40.146569

"""

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "8b14c84d6e1a"
down_revision: Union[str, None] = "423d2aa18be1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Create enum type first
    op.execute("CREATE TYPE drivetype AS ENUM ('personal', 'shared')")

    # Add columns with defaults
    op.add_column(
        "knowledge_base_document_new",
        sa.Column(
            "drive_type", sa.Enum("personal", "shared", name="drivetype"), nullable=False, server_default="personal"
        ),
    )

    # Create indexes
    op.create_index(
        op.f("ix_knowledge_base_document_new_drive_type"), "knowledge_base_document_new", ["drive_type"], unique=False
    )
    op.create_index("kb_doc_user_drive_idx", "knowledge_base_document_new", ["user_id", "drive_type"], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    # Drop indexes
    op.drop_index("kb_doc_user_drive_idx", table_name="knowledge_base_document_new")
    op.drop_index(op.f("ix_knowledge_base_document_new_drive_type"), table_name="knowledge_base_document_new")

    # Drop columns
    op.drop_column("knowledge_base_document_new", "drive_type")

    # Drop enum type
    op.execute("DROP TYPE drivetype")
