from alembic import context

from app.collaboration.db import engine, meta

with engine.begin() as conn:
    context.configure(connection=conn, target_metadata=meta, compare_type=True)
    context.run_migrations()
