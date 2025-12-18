"""merge heads

Revision ID: 79575d9d8ca0
Revises: 64f9db6d3463, f99f944f2bce
Create Date: 2025-12-17 19:38:49.355576

"""

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "79575d9d8ca0"
down_revision: Union[str, None] = ("64f9db6d3463", "f99f944f2bce")
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
