"""Initial Sprint Desk schema."""
from alembic import op

from app.database import Base
from app import models  # noqa: F401 - ensure metadata is populated

revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    Base.metadata.create_all(bind=op.get_bind())


def downgrade() -> None:
    Base.metadata.drop_all(bind=op.get_bind())
