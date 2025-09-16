from unittest.mock import Mock

import pytest
from gotrue import User
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker


@pytest.fixture
def mock_supabase_user():
    user = Mock(spec=User)
    user.id = "test_user_id"
    user.email = "john.doe@example.com"
    return user


@pytest.fixture
def mock_session_maker():
    return Mock(spec=async_sessionmaker[AsyncSession])
