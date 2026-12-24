"""add study_chat_messages table

Revision ID: 003_study_chat_messages
Revises: 002_coding_persistence
Create Date: 2026-12-24
"""
from alembic import op
import sqlalchemy as sa

revision = "003_study_chat_messages"
down_revision = "002_coding_persistence"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "study_chat_messages",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("note_id", sa.Integer(), nullable=True),
        sa.Column("role", sa.String(length=20), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("provider", sa.String(length=40), nullable=False, server_default="user"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["note_id"], ["lecture_notes.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_study_chat_messages_id", "study_chat_messages", ["id"])
    op.create_index("ix_study_chat_messages_user_id", "study_chat_messages", ["user_id"])
    op.create_index("ix_study_chat_messages_note_id", "study_chat_messages", ["note_id"])


def downgrade() -> None:
    op.drop_index("ix_study_chat_messages_note_id", table_name="study_chat_messages")
    op.drop_index("ix_study_chat_messages_user_id", table_name="study_chat_messages")
    op.drop_index("ix_study_chat_messages_id", table_name="study_chat_messages")
    op.drop_table("study_chat_messages")
