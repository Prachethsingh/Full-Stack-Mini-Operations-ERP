"""
Seed data — creates demo users, items, locations, and initial inventory.
Run on application startup to populate the database with demo data.
"""

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, text
from passlib.context import CryptContext
import uuid

from app.models.user import User
from app.models.item import Item
from app.models.location import Location
from app.models.inventory import Inventory

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Fixed UUIDs for reproducible seeding (using letters to prevent SQLite numeric affinity issues)
ADMIN_ID = uuid.UUID("11111111-1111-1111-1111-11111111111a")
OPS_ID = uuid.UUID("22222222-2222-2222-2222-22222222222b")
SALES_ID = uuid.UUID("33333333-3333-3333-3333-33333333333c")


SEED_USERS = [
    {
        "id": ADMIN_ID,
        "email": "admin@erp.local",
        "password": "Admin@12345",
        "full_name": "Admin User",
        "role": "admin",
    },
    {
        "id": OPS_ID,
        "email": "ops@erp.local",
        "password": "Ops@12345",
        "full_name": "Operations Manager",
        "role": "operations",
    },
    {
        "id": SALES_ID,
        "email": "sales@erp.local",
        "password": "Sales@12345",
        "full_name": "Sales Executive",
        "role": "sales",
    },
]

SEED_ITEMS = [
    {"name": "Steel Rod 12mm", "category": "Raw Material", "sku": "RAW-STL-012"},
    {"name": "Copper Wire 2.5mm", "category": "Raw Material", "sku": "RAW-COP-025"},
    {"name": "Aluminium Sheet 3mm", "category": "Raw Material", "sku": "RAW-ALU-003"},
    {"name": "Motor Assembly A1", "category": "Component", "sku": "CMP-MOT-A01"},
    {"name": "Circuit Board CB-200", "category": "Component", "sku": "CMP-PCB-200"},
    {"name": "Bearing 6205", "category": "Component", "sku": "CMP-BRG-620"},
    {"name": "Hydraulic Pump HP-50", "category": "Finished Good", "sku": "FIN-HYD-050"},
    {"name": "Electric Motor EM-100", "category": "Finished Good", "sku": "FIN-ELM-100"},
]

SEED_LOCATIONS = [
    {"name": "Main Warehouse", "code": "WH-MAIN"},
    {"name": "Factory Floor A", "code": "FAC-A"},
    {"name": "Factory Floor B", "code": "FAC-B"},
    {"name": "Distribution Center", "code": "DC-01"},
]


async def seed_database(db: AsyncSession) -> None:
    """Seed the database with demo data if tables are empty."""
    # Check if users already exist
    result = await db.execute(select(User).limit(1))
    if result.scalar_one_or_none() is not None:
        return  # Already seeded

    # Create users
    for user_data in SEED_USERS:
        user = User(
            id=user_data["id"],
            email=user_data["email"],
            password_hash=pwd_context.hash(user_data["password"]),
            full_name=user_data["full_name"],
            role=user_data["role"],
        )
        db.add(user)

    await db.flush()

    # Create items
    items = []
    for item_data in SEED_ITEMS:
        item = Item(**item_data)
        db.add(item)
        items.append(item)

    await db.flush()

    # Create locations
    locations = []
    for loc_data in SEED_LOCATIONS:
        loc = Location(**loc_data)
        db.add(loc)
        locations.append(loc)

    await db.flush()

    # Create initial inventory — spread items across locations
    inventory_data = [
        # Main Warehouse — well stocked
        (items[0], locations[0], "BATCH-2024-01", 500, 0),   # Steel Rod
        (items[1], locations[0], "BATCH-2024-01", 300, 0),   # Copper Wire
        (items[2], locations[0], "BATCH-2024-01", 200, 0),   # Aluminium Sheet
        (items[3], locations[0], "BATCH-2024-01", 50, 0),    # Motor Assembly
        (items[4], locations[0], "BATCH-2024-01", 100, 0),   # Circuit Board
        (items[5], locations[0], "BATCH-2024-01", 150, 0),   # Bearing
        (items[6], locations[0], "BATCH-2024-01", 25, 0),    # Hydraulic Pump
        (items[7], locations[0], "BATCH-2024-01", 30, 0),    # Electric Motor
        # Factory Floor A — limited stock
        (items[0], locations[1], "BATCH-2024-01", 50, 0),    # Steel Rod
        (items[1], locations[1], "BATCH-2024-01", 20, 0),    # Copper Wire
        (items[3], locations[1], "BATCH-2024-01", 10, 0),    # Motor Assembly
        (items[5], locations[1], "BATCH-2024-01", 30, 0),    # Bearing
        # Factory Floor B — different items
        (items[2], locations[2], "BATCH-2024-01", 80, 0),    # Aluminium Sheet
        (items[4], locations[2], "BATCH-2024-01", 40, 0),    # Circuit Board
        (items[6], locations[2], "BATCH-2024-01", 15, 0),    # Hydraulic Pump
        # Distribution Center — finished goods
        (items[6], locations[3], "BATCH-2024-01", 40, 0),    # Hydraulic Pump
        (items[7], locations[3], "BATCH-2024-01", 60, 0),    # Electric Motor
    ]

    for item, location, batch, physical, reserved in inventory_data:
        inv = Inventory(
            item_id=item.id,
            location_id=location.id,
            batch=batch,
            physical_qty=physical,
            reserved_qty=reserved,
        )
        db.add(inv)

    await db.commit()
    print("[+] Database seeded with demo data")
