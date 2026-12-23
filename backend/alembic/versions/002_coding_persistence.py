"""add coding_progress and coding_submissions tables for persistent coding storage

Revision ID: 002_coding_persistence
Revises: 001_initial_unified_schema
Create Date: 2026-12-24 00:35:00.000000
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '002_coding_persistence'
down_revision: Union[str, None] = '001_initial_unified_schema'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'coding_progress',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('problem_id', sa.String(length=80), nullable=False),
        sa.Column('is_solved', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('solved_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('attempts_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('best_runtime_ms', sa.Float(), nullable=True),
        sa.Column('last_language', sa.String(length=30), nullable=False, server_default='python'),
        sa.Column('last_code', sa.Text(), nullable=True),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('user_id', 'problem_id', name='uq_user_coding_problem'),
    )
    op.create_index(op.f('ix_coding_progress_id'), 'coding_progress', ['id'], unique=False)
    op.create_index(op.f('ix_coding_progress_user_id'), 'coding_progress', ['user_id'], unique=False)
    op.create_index(op.f('ix_coding_progress_problem_id'), 'coding_progress', ['problem_id'], unique=False)

    op.create_table(
        'coding_submissions',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('problem_id', sa.String(length=80), nullable=False),
        sa.Column('language', sa.String(length=30), nullable=False),
        sa.Column('mode', sa.String(length=20), nullable=False, server_default='run'),
        sa.Column('source_code', sa.Text(), nullable=False),
        sa.Column('verdict', sa.String(length=40), nullable=False),
        sa.Column('passed_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('total_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('runtime_ms', sa.Float(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_coding_submissions_id'), 'coding_submissions', ['id'], unique=False)
    op.create_index(op.f('ix_coding_submissions_user_id'), 'coding_submissions', ['user_id'], unique=False)
    op.create_index(op.f('ix_coding_submissions_problem_id'), 'coding_submissions', ['problem_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_coding_submissions_problem_id'), table_name='coding_submissions')
    op.drop_index(op.f('ix_coding_submissions_user_id'), table_name='coding_submissions')
    op.drop_index(op.f('ix_coding_submissions_id'), table_name='coding_submissions')
    op.drop_table('coding_submissions')

    op.drop_index(op.f('ix_coding_progress_problem_id'), table_name='coding_progress')
    op.drop_index(op.f('ix_coding_progress_user_id'), table_name='coding_progress')
    op.drop_index(op.f('ix_coding_progress_id'), table_name='coding_progress')
    op.drop_table('coding_progress')
