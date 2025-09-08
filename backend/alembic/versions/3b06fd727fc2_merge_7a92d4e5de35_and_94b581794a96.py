"""merge 7a92d4e5de35 and 94b581794a96

Revision ID: 3b06fd727fc2
Revises: 7a92d4e5de35, 94b581794a96
Create Date: 2025-09-08 14:56:42.907314

"""

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "3b06fd727fc2"
down_revision: Union[str, None] = ("7a92d4e5de35", "94b581794a96")
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
