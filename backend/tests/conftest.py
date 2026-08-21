"""
Test configuration and fixtures.
Uses SQLite for fast, isolated test runs.
"""

import asyncio
import uuid
import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession

from app.database import Base, get_db
from app.main import app
from app.auth.jwt import create_access_token
from app.models.user import User
from app.models.item import Item
from app.models.location import Location
from app.models.inventory import Inventory
from passlib.context import CryptContext

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Use SQLite for tests
TEST_DB_URL = "sqlite+aiosqlite:///./test.db"
test_engine = create_async_engine(TEST_DB_URL, echo=False)
TestSession = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)


@pytest.fixture(scope="session")
def event_loop():
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


@pytest_asyncio.fixture(autouse=True)
async def setup_database():
    """Create tables before each test and drop after."""
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


async def override_get_db():
    async with TestSession() as session:
        try:
            yield session
        finally:
            await session.close()


app.dependency_overrides[get_db] = override_get_db


@pytest_asyncio.fixture
async def db_session():
    """Provide a test database session."""
    async with TestSession() as session:
        yield session


@pytest_asyncio.fixture
async def client():
    """Provide an async HTTP test client."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


# ─── Helper fixtures ─────────────────────────────────────────────────────────

@pytest_asyncio.fixture
async def admin_user(db_session: AsyncSession):
    """Create an admin user and return (user, token)."""
    user = User(
        id=uuid.uuid4(),
        email=f"admin-{uuid.uuid4().hex[:6]}@test.com",
        password_hash=pwd_context.hash("TestPass123"),
        full_name="Test Admin",
        role="admin",
    )
    db_session.add(user)
    await db_session.commit()
    token = create_access_token({"sub": str(user.id), "role": "admin"})
    return user, token


@pytest_asyncio.fixture
async def ops_user(db_session: AsyncSession):
    """Create an operations user and return (user, token)."""
    user = User(
        id=uuid.uuid4(),
        email=f"ops-{uuid.uuid4().hex[:6]}@test.com",
        password_hash=pwd_context.hash("TestPass123"),
        full_name="Test Ops",
        role="operations",
    )
    db_session.add(user)
    await db_session.commit()
    token = create_access_token({"sub": str(user.id), "role": "operations"})
    return user, token


@pytest_asyncio.fixture
async def sales_user(db_session: AsyncSession):
    """Create a sales user and return (user, token)."""
    user = User(
        id=uuid.uuid4(),
        email=f"sales-{uuid.uuid4().hex[:6]}@test.com",
        password_hash=pwd_context.hash("TestPass123"),
        full_name="Test Sales",
        role="sales",
    )
    db_session.add(user)
    await db_session.commit()
    token = create_access_token({"sub": str(user.id), "role": "sales"})
    return user, token


@pytest_asyncio.fixture
async def sample_item(db_session: AsyncSession):
    """Create a sample item."""
    item = Item(name="Test Widget", category="Component", sku=f"TST-{uuid.uuid4().hex[:6]}")
    db_session.add(item)
    await db_session.commit()
    return item


@pytest_asyncio.fixture
async def sample_locations(db_session: AsyncSession):
    """Create two sample locations."""
    loc_a = Location(name="Warehouse A", code=f"WH-A-{uuid.uuid4().hex[:4]}")
    loc_b = Location(name="Warehouse B", code=f"WH-B-{uuid.uuid4().hex[:4]}")
    db_session.add(loc_a)
    db_session.add(loc_b)
    await db_session.commit()
    return loc_a, loc_b


@pytest_asyncio.fixture
async def inventory_at_loc_a(db_session: AsyncSession, sample_item, sample_locations):
    """Create inventory with 100 units at location A."""
    loc_a, _ = sample_locations
    inv = Inventory(
        item_id=sample_item.id,
        location_id=loc_a.id,
        batch="TEST-BATCH",
        physical_qty=100,
        reserved_qty=0,
    )
    db_session.add(inv)
    await db_session.commit()
    return inv
