"""merge 8625 and 867e

Revision ID: 4fae98f8ae81
Revises: 8625226e4344, 867eeae592c2
Create Date: 2025-05-19 15:06:20.718233

"""

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "4fae98f8ae81"
down_revision: Union[str, None] = ("8625226e4344", "867eeae592c2")
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
