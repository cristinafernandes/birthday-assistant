"""label colours as hex, so any colour can be used

Revision ID: c3f9a1b7e2d4
Revises: a1c4e7d20b55
"""
from typing import Sequence, Union

from alembic import op


revision: str = 'c3f9a1b7e2d4'
down_revision: Union[str, Sequence[str], None] = 'a1c4e7d20b55'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

PALETTE = {
    'red': '#e8635a', 'orange': '#f9a64a', 'yellow': '#f8e06a', 'green': '#86d672', 'teal': '#2fa898',
    'sky': '#8fd8f7', 'blue': '#5b84f0', 'violet': '#c9a5fa', 'pink': '#ff86c8', 'grey': '#b9c1be',
}


def upgrade() -> None:
    for name, hex_code in PALETTE.items():
        op.execute(f"UPDATE label SET color = '{hex_code}' WHERE color = '{name}'")


def downgrade() -> None:
    for name, hex_code in PALETTE.items():
        op.execute(f"UPDATE label SET color = '{name}' WHERE color = '{hex_code}'")
    op.execute("UPDATE label SET color = 'grey' WHERE color LIKE '#%'")
