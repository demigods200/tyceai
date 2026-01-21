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


def downgrade() -> None:
    """Downgrade schema."""
    # Drop columns
    op.drop_column("knowledge_base_document_new", "drive_type")

    # Drop enum type
    op.execute("DROP TYPE drivetype")
