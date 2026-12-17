import os

os.environ["DATABASE_URL"] = "sqlite:////tmp/sprint_desk_test.db"
os.environ["SEED_DEMO_DATA"] = "false"
os.environ["WORKER_POLL_SECONDS"] = "60"
os.environ["BACKGROUND_WORKER_ENABLED"] = "false"

import pytest
from fastapi.testclient import TestClient

from app.database import Base, engine
from app.main import app


@pytest.fixture(scope="session", autouse=True)
def clean_database():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        yield test_client
