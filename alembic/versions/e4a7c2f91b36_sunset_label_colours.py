"""softer label colours that match the app

Revision ID: e4a7c2f91b36
Revises: d8e2b6c4a913
"""
from typing import Sequence, Union

from alembic import op


revision: str = 'e4a7c2f91b36'
down_revision: Union[str, Sequence[str], None] = 'd8e2b6c4a913'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# Each suggested colour and its softer replacement. Colours the user added are left alone.
NEW_COLOURS = {
    '#e8635a': '#de8468',  # red -> terracotta
    '#f9a64a': '#b98aa9',  # orange -> mauve
    '#f8e06a': '#ecc86e',  # yellow -> honey
    '#86d672': '#93be86',  # green -> sage
    '#2fa898': '#5eab9d',  # teal -> eucalyptus
    '#8fd8f7': '#a9d3e6',  # sky -> sky
    '#5b84f0': '#7896d2',  # blue -> dusty blue
    '#c9a5fa': '#d2b8ea',  # violet -> lavender
    '#ff86c8': '#f0b3c2',  # pink -> rose
    '#b9c1be': '#d9cbbd',  # grey -> taupe
}


def recolour(mapping: dict[str, str]) -> None:
    for old, new in mapping.items():
        op.execute(f"UPDATE label SET color = '{new}' WHERE color = '{old}'")
        op.execute(f"UPDATE color SET hex = '{new}' WHERE hex = '{old}'")


def upgrade() -> None:
    recolour(NEW_COLOURS)


def downgrade() -> None:
    recolour({new: old for old, new in NEW_COLOURS.items()})
