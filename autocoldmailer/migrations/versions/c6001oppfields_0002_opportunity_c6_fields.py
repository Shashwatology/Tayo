"""0002_opportunity_c6_fields

Revision ID: c6001oppfields
Revises: 845a9286863c
Create Date: 2026-10-04 23:25:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'c6001oppfields'
down_revision: str | Sequence[str] | None = '845a9286863c'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema with C6 Opportunity Intelligence fields."""
    with op.batch_alter_table('opportunities', schema=None) as batch_op:
        batch_op.add_column(sa.Column('verification_status', sa.String(length=50), server_default='UNVERIFIED', nullable=False))
        batch_op.add_column(sa.Column('freshness', sa.String(length=50), server_default='CURRENT', nullable=False))
        batch_op.add_column(sa.Column('external_id', sa.String(length=255), nullable=True))
        batch_op.add_column(sa.Column('location_text', sa.String(length=255), nullable=True))
        batch_op.add_column(sa.Column('is_remote', sa.Boolean(), server_default='0', nullable=False))
        batch_op.add_column(sa.Column('confidence', sa.Float(), server_default='1.0', nullable=False))
        batch_op.add_column(sa.Column('raw_data_json', sa.Text(), nullable=True))
        batch_op.add_column(sa.Column('last_seen_at', sa.DateTime(), server_default=sa.func.now(), nullable=False))
        batch_op.create_index(batch_op.f('ix_opportunities_verification_status'), ['verification_status'], unique=False)
        batch_op.create_index(batch_op.f('ix_opportunities_freshness'), ['freshness'], unique=False)
        batch_op.create_index(batch_op.f('ix_opportunities_external_id'), ['external_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_opportunities_last_seen_at'), ['last_seen_at'], unique=False)

    with op.batch_alter_table('opportunity_sources', schema=None) as batch_op:
        batch_op.add_column(sa.Column('adapter_name', sa.String(length=100), nullable=True))
        batch_op.add_column(sa.Column('content_hash', sa.String(length=64), nullable=True))
        batch_op.add_column(sa.Column('http_status', sa.Integer(), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    with op.batch_alter_table('opportunity_sources', schema=None) as batch_op:
        batch_op.drop_column('http_status')
        batch_op.drop_column('content_hash')
        batch_op.drop_column('adapter_name')

    with op.batch_alter_table('opportunities', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_opportunities_last_seen_at'))
        batch_op.drop_index(batch_op.f('ix_opportunities_external_id'))
        batch_op.drop_index(batch_op.f('ix_opportunities_freshness'))
        batch_op.drop_index(batch_op.f('ix_opportunities_verification_status'))
        batch_op.drop_column('last_seen_at')
        batch_op.drop_column('raw_data_json')
        batch_op.drop_column('confidence')
        batch_op.drop_column('is_remote')
        batch_op.drop_column('location_text')
        batch_op.drop_column('external_id')
        batch_op.drop_column('freshness')
        batch_op.drop_column('verification_status')
