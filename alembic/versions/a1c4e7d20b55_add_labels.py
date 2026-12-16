"""add labels

Revision ID: a1c4e7d20b55
Revises: f308607ea514
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'a1c4e7d20b55'
down_revision: Union[str, Sequence[str], None] = 'f308607ea514'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    label = op.create_table('label',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('name', sa.String(), nullable=False),
    sa.Column('color', sa.String(), nullable=False),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('name')
    )
    op.bulk_insert(label, [
        {'name': 'Family', 'color': 'red'},
        {'name': 'Close friends', 'color': 'yellow'},
        {'name': 'Friends', 'color': 'green'},
        {'name': 'Work colleagues', 'color': 'blue'},
        {'name': 'School and university', 'color': 'violet'},
        {'name': 'Neighbours', 'color': 'teal'},
        {'name': 'Other', 'color': 'grey'},
    ])
    # People saved before labels existed become Other.
    op.add_column('person', sa.Column('label_id', sa.Integer(), nullable=True))
    op.execute("UPDATE person SET label_id = (SELECT id FROM label WHERE name = 'Other')")
    op.alter_column('person', 'label_id', nullable=False)
    op.create_foreign_key('person_label_id_fkey', 'person', 'label', ['label_id'], ['id'])


def downgrade() -> None:
    op.drop_column('person', 'label_id')
    op.drop_table('label')
