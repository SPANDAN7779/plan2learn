"""Ensure all application tables and columns exist on Turso/SQLite

Revision ID: fix_turso_missing_tables
Revises: add_otp_challenges_table
Create Date: 2026-12-01 23:50:00.000000

Repairs fresh-database deployments where earlier migrations skipped creating
`exams` or omitted `user_sessions` / `otp_challenges` / incremental columns.
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "fix_turso_missing_tables"
down_revision: Union[str, Sequence[str], None] = "add_otp_challenges_table"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _ensure_index(inspector: sa.Inspector, table: str, index_name: str, columns: list[str], unique: bool = False) -> None:
    existing = {idx["name"] for idx in inspector.get_indexes(table)}
    if index_name not in existing:
        op.create_index(index_name, table, columns, unique=unique)


def upgrade() -> None:
    conn = op.get_bind()
    insp = sa.inspect(conn)
    tables = set(insp.get_table_names())

    if "exams" not in tables:
        op.create_table(
            "exams",
            sa.Column("id", sa.String(length=36), nullable=False),
            sa.Column("user_id", sa.String(length=36), nullable=False),
            sa.Column("name", sa.String(length=150), nullable=False),
            sa.Column("subject_name", sa.String(length=100), nullable=True),
            sa.Column("exam_date", sa.Date(), nullable=False),
            sa.Column("target_score", sa.Integer(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_exams_user_id", "exams", ["user_id"], unique=False)
    else:
        _ensure_index(insp, "exams", "ix_exams_user_id", ["user_id"])

    if "user_sessions" not in tables:
        op.create_table(
            "user_sessions",
            sa.Column("id", sa.String(length=36), nullable=False),
            sa.Column("user_id", sa.String(length=36), nullable=False),
            sa.Column("device_id", sa.String(length=100), nullable=False),
            sa.Column("device_name", sa.String(length=150), nullable=False),
            sa.Column("device_type", sa.String(length=50), nullable=False, server_default="desktop"),
            sa.Column("ip_address", sa.String(length=50), nullable=True),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("1")),
            sa.Column("last_active_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_user_sessions_user_id", "user_sessions", ["user_id"], unique=False)
        op.create_index("ix_user_sessions_device_id", "user_sessions", ["device_id"], unique=False)
        op.create_index("ix_user_sessions_is_active", "user_sessions", ["is_active"], unique=False)
    else:
        _ensure_index(insp, "user_sessions", "ix_user_sessions_user_id", ["user_id"])
        _ensure_index(insp, "user_sessions", "ix_user_sessions_device_id", ["device_id"])
        _ensure_index(insp, "user_sessions", "ix_user_sessions_is_active", ["is_active"])

    if "otp_challenges" not in tables:
        op.create_table(
            "otp_challenges",
            sa.Column("id", sa.String(length=36), primary_key=True),
            sa.Column("user_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("email", sa.String(length=255), nullable=False),
            sa.Column("otp_hash", sa.String(length=255), nullable=False),
            sa.Column("salt", sa.String(length=64), nullable=False),
            sa.Column("purpose", sa.String(length=50), nullable=False, server_default="login"),
            sa.Column("attempts", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("max_attempts", sa.Integer(), nullable=False, server_default="5"),
            sa.Column("is_used", sa.Boolean(), nullable=False, server_default=sa.text("0")),
            sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("resend_available_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("device_id", sa.String(length=100), nullable=True),
            sa.Column("device_name", sa.String(length=150), nullable=True),
            sa.Column("device_type", sa.String(length=50), nullable=True),
            sa.Column("ip_address", sa.String(length=50), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_otp_challenges_user_id", "otp_challenges", ["user_id"])
        op.create_index("ix_otp_challenges_email", "otp_challenges", ["email"])
        op.create_index("ix_otp_challenges_expires_at", "otp_challenges", ["expires_at"])
        op.create_index("ix_otp_challenges_is_used", "otp_challenges", ["is_used"])
    else:
        _ensure_index(insp, "otp_challenges", "ix_otp_challenges_is_used", ["is_used"])


def downgrade() -> None:
    pass
