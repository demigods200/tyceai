from unittest.mock import AsyncMock, Mock

import pytest
from fastapi.testclient import TestClient
from gotrue import User
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.db.session import get_db_session
from app.server import app
from app.utils.constants import TEST_USER_EMAIL, TEST_USER_FULL_NAME, TEST_USER_ID
from app.utils.users import get_db_user, get_supabase_user

# < for manual use in tests >


@pytest.fixture
def mock_supabase_user():
    """Mock Supabase user for manual use in tests."""
    user = Mock(spec=User)
    user.id = TEST_USER_ID
    user.email = TEST_USER_EMAIL
    user.user_metadata = {"name": "Test User"}
    return user


@pytest.fixture
def mock_db_user():
    """Mock database user object. See app.utils.users.get_db_user for more details."""
    db_user = Mock()
    db_user.id = TEST_USER_ID
    db_user.email = TEST_USER_EMAIL
    db_user.user_metadata = {"name": TEST_USER_FULL_NAME}
    return db_user


@pytest.fixture
def mock_session_maker():
    return Mock(spec=async_sessionmaker[AsyncSession])


@pytest.fixture
def mock_session():
    """Mock database session."""
    session = AsyncMock(spec=AsyncSession)
    session.commit = AsyncMock()
    session.rollback = AsyncMock()
    return session


# </ for manual use in tests >

# < for integration / api tests that can involve multiple components like db >


def mock_get_supabase_user():
    """Mock Supabase user for all tests."""
    user = Mock(spec=User)
    user.id = TEST_USER_ID
    user.email = TEST_USER_EMAIL
    user.user_metadata = {"name": TEST_USER_FULL_NAME}
    return user


async def mock_get_db_user():
    """Mock DB user for all tests."""
    db_user = Mock()
    db_user.id = TEST_USER_ID
    db_user.email = TEST_USER_EMAIL
    db_user.supabase_user_id = TEST_USER_ID
    return db_user


# Set up global dependencies overrides which apply to ALL tests
app.dependency_overrides[get_supabase_user] = mock_get_supabase_user
app.dependency_overrides[get_db_user] = mock_get_db_user


@pytest.fixture
async def transient_db_session():
    """Real database session with data cleanup after the test."""
    async with get_db_session() as session:
        yield session

        # Cleanup test data after each test
        cleanup_statements = [
            "DELETE FROM chunk WHERE knowledge_base_document_id IN (SELECT id FROM knowledge_base_document_new WHERE user_id = :user_id)",
            "DELETE FROM knowledge_base_document_new WHERE user_id = :user_id",
            "DELETE FROM message WHERE chat_id IN (SELECT id FROM chat WHERE user_id = :user_id)",
            "DELETE FROM chat WHERE user_id = :user_id",
            "DELETE FROM file_import_progress WHERE user_id = :user_id",
        ]

        for stmt in cleanup_statements:
            try:
                await session.execute(text(stmt), {"user_id": TEST_USER_ID})
            except Exception as e:
                print(f"Cleanup warning: {e}")

        await session.commit()


@pytest.fixture
def test_client():
    """Synchronous test client for simple FastAPI API tests."""
    return TestClient(app)


@pytest.fixture
async def async_test_client():
    """Async client for more complex FastAPI API tests that involve streaming or websockets usually."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield client


@pytest.fixture
def auth_headers():
    """Mock authorization headers for authenticated requests."""
    return {"Authorization": "Bearer mock_jwt_token"}


# </ for integration / api tests that can involve multiple components like db >
