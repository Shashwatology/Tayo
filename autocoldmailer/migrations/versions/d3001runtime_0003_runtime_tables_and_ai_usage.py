"""0003 runtime tables and AI usage

Revision ID: d3001runtime
Revises: c6001oppfields
Create Date: 2026-12-03 15:31:56.912845

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "d3001runtime"
down_revision: str | Sequence[str] | None = "c6001oppfields"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Add the runtime tables and AI usage fields used by the API."""
    op.create_table(
        "email_delivery_events",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("execution_id", sa.String(length=64), nullable=False),
        sa.Column("provider", sa.String(length=50), nullable=False),
        sa.Column("message_id", sa.String(length=100), nullable=True),
        sa.Column("recipient", sa.String(length=255), nullable=False),
        sa.Column("subject", sa.String(length=255), nullable=False),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("latency_ms", sa.Integer(), nullable=False),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    with op.batch_alter_table("email_delivery_events", schema=None) as batch_op:
        batch_op.create_index(batch_op.f("ix_email_delivery_events_created_at"), ["created_at"], unique=False)
        batch_op.create_index(batch_op.f("ix_email_delivery_events_execution_id"), ["execution_id"], unique=False)
        batch_op.create_index(batch_op.f("ix_email_delivery_events_provider"), ["provider"], unique=False)

    op.create_table(
        "integration_usage",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("provider", sa.String(length=50), nullable=False),
        sa.Column("service_category", sa.String(length=50), nullable=False),
        sa.Column("operation", sa.String(length=100), nullable=False),
        sa.Column("units", sa.Integer(), nullable=False),
        sa.Column("latency_ms", sa.Integer(), nullable=False),
        sa.Column("status_code", sa.Integer(), nullable=False),
        sa.Column("cost_estimate_usd", sa.Float(), nullable=False),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    with op.batch_alter_table("integration_usage", schema=None) as batch_op:
        batch_op.create_index(batch_op.f("ix_integration_usage_created_at"), ["created_at"], unique=False)
        batch_op.create_index(batch_op.f("ix_integration_usage_provider"), ["provider"], unique=False)
        batch_op.create_index(batch_op.f("ix_integration_usage_service_category"), ["service_category"], unique=False)

    op.create_table(
        "refresh_tokens",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column("family_id", sa.String(length=36), nullable=False),
        sa.Column("is_revoked", sa.Boolean(), nullable=False),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    with op.batch_alter_table("refresh_tokens", schema=None) as batch_op:
        batch_op.create_index(batch_op.f("ix_refresh_tokens_created_at"), ["created_at"], unique=False)
        batch_op.create_index(batch_op.f("ix_refresh_tokens_family_id"), ["family_id"], unique=False)
        batch_op.create_index(batch_op.f("ix_refresh_tokens_token_hash"), ["token_hash"], unique=True)
        batch_op.create_index(batch_op.f("ix_refresh_tokens_user_id"), ["user_id"], unique=False)

    op.create_table(
        "application_outcomes",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("opportunity_id", sa.Integer(), nullable=True),
        sa.Column("outcome_status", sa.String(length=50), nullable=False),
        sa.Column("organization_name", sa.String(length=255), nullable=True),
        sa.Column("role_title", sa.String(length=255), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("applied_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["opportunity_id"], ["opportunities.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    with op.batch_alter_table("application_outcomes", schema=None) as batch_op:
        batch_op.create_index(batch_op.f("ix_application_outcomes_created_at"), ["created_at"], unique=False)
        batch_op.create_index(batch_op.f("ix_application_outcomes_opportunity_id"), ["opportunity_id"], unique=False)
        batch_op.create_index(batch_op.f("ix_application_outcomes_user_id"), ["user_id"], unique=False)

    with op.batch_alter_table("ai_usage", schema=None) as batch_op:
        batch_op.add_column(sa.Column("cost_mode", sa.String(length=30), nullable=True))
        batch_op.add_column(sa.Column("task", sa.String(length=50), nullable=True))
        batch_op.add_column(sa.Column("capability", sa.String(length=50), nullable=True))
        batch_op.add_column(sa.Column("status", sa.String(length=30), nullable=True))
        batch_op.add_column(sa.Column("fallback_used", sa.Boolean(), nullable=True))
        batch_op.add_column(sa.Column("validation_result", sa.String(length=50), nullable=True))
        batch_op.add_column(sa.Column("error_message", sa.Text(), nullable=True))
        batch_op.add_column(sa.Column("data_destination", sa.String(length=100), nullable=True))
        batch_op.add_column(sa.Column("data_leaves_machine", sa.Boolean(), nullable=True))


def downgrade() -> None:
    """Remove the runtime additions."""
    with op.batch_alter_table("ai_usage", schema=None) as batch_op:
        batch_op.drop_column("data_leaves_machine")
        batch_op.drop_column("data_destination")
        batch_op.drop_column("error_message")
        batch_op.drop_column("validation_result")
        batch_op.drop_column("fallback_used")
        batch_op.drop_column("status")
        batch_op.drop_column("capability")
        batch_op.drop_column("task")
        batch_op.drop_column("cost_mode")

    op.drop_table("application_outcomes")
    op.drop_table("refresh_tokens")
    op.drop_table("integration_usage")
    op.drop_table("email_delivery_events")
