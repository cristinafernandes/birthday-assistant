"""saved colours the user can add to and remove from

Revision ID: d8e2b6c4a913
Revises: c3f9a1b7e2d4
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'd8e2b6c4a913'
down_revision: Union[str, Sequence[str], None] = 'c3f9a1b7e2d4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    color = op.create_table('color',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('hex', sa.String(), nullable=False),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('hex')
    )
    op.bulk_insert(color, [{'hex': hex_code} for hex_code in [
        '#e8635a', '#f9a64a', '#f8e06a', '#86d672', '#2fa898',
        '#8fd8f7', '#5b84f0', '#c9a5fa', '#ff86c8', '#b9c1be',
    ]])


def downgrade() -> None:
    op.drop_table('color')
