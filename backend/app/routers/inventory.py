"""
Inventory Router — CRUD for items, locations, and inventory records.
Includes available stock calculation and transaction history.
Role-based access: Admin + Operations can manage; Sales can view.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
import uuid

from app.database import get_db
from app.models.user import User
from app.models.item import Item
from app.models.location import Location
from app.models.inventory import Inventory
from app.models.inventory_transaction import InventoryTransaction
from app.schemas.inventory import (
    InventoryCreate,
    InventoryUpdate,
    InventoryResponse,
    ItemCreate,
    ItemResponse,
    LocationCreate,
    LocationResponse,
    InventoryTransactionResponse,
)
from app.auth.deps import get_current_user, RoleChecker

router = APIRouter(prefix="/api/inventory", tags=["Inventory"])

# Role dependencies
admin_or_ops = RoleChecker(["admin", "operations"])
any_role = RoleChecker(["admin", "operations", "sales"])


# ─── Items ────────────────────────────────────────────────────────────────────

@router.get("/items", response_model=list[ItemResponse])
async def list_items(
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(any_role),
):
    """List all items."""
    result = await db.execute(select(Item).order_by(Item.name))
    return [ItemResponse.model_validate(i) for i in result.scalars().all()]


@router.post("/items", response_model=ItemResponse, status_code=201)
async def create_item(
    data: ItemCreate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(admin_or_ops),
):
    """Create a new item."""
    # Check SKU uniqueness
    existing = await db.execute(select(Item).where(Item.sku == data.sku))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail=f"Item with SKU '{data.sku}' already exists")

    item = Item(**data.model_dump())
    db.add(item)
    await db.commit()
    await db.refresh(item)
    return ItemResponse.model_validate(item)


# ─── Locations ────────────────────────────────────────────────────────────────

@router.get("/locations", response_model=list[LocationResponse])
async def list_locations(
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(any_role),
):
    """List all locations."""
    result = await db.execute(select(Location).order_by(Location.name))
    return [LocationResponse.model_validate(l) for l in result.scalars().all()]


@router.post("/locations", response_model=LocationResponse, status_code=201)
async def create_location(
    data: LocationCreate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(admin_or_ops),
):
    """Create a new location."""
    existing = await db.execute(select(Location).where(Location.code == data.code))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail=f"Location with code '{data.code}' already exists")

    location = Location(**data.model_dump())
    db.add(location)
    await db.commit()
    await db.refresh(location)
    return LocationResponse.model_validate(location)


# ─── Inventory ────────────────────────────────────────────────────────────────

@router.get("", response_model=list[InventoryResponse])
async def list_inventory(
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(any_role),
):
    """List all inventory records with item and location details."""
    result = await db.execute(
        select(Inventory)
        .options(selectinload(Inventory.item), selectinload(Inventory.location))
        .order_by(Inventory.id)
    )
    inventories = result.scalars().all()
    return [
        InventoryResponse(
            id=inv.id,
            item_id=inv.item_id,
            location_id=inv.location_id,
            batch=inv.batch,
            physical_qty=inv.physical_qty,
            reserved_qty=inv.reserved_qty,
            available_qty=inv.physical_qty - inv.reserved_qty,
            item_name=inv.item.name if inv.item else None,
            item_sku=inv.item.sku if inv.item else None,
            item_category=inv.item.category if inv.item else None,
            location_name=inv.location.name if inv.location else None,
            location_code=inv.location.code if inv.location else None,
        )
        for inv in inventories
    ]


@router.post("", response_model=InventoryResponse, status_code=201)
async def create_inventory(
    data: InventoryCreate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(admin_or_ops),
):
    """Create or update inventory record for an item at a location."""
    # Check if record already exists
    result = await db.execute(
        select(Inventory).where(
            Inventory.item_id == data.item_id,
            Inventory.location_id == data.location_id,
            Inventory.batch == data.batch,
        )
    )
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=409,
            detail="Inventory record already exists for this item/location/batch combination.",
        )

    # Validate
    if data.reserved_qty > data.physical_qty:
        raise HTTPException(
            status_code=400,
            detail="Reserved quantity cannot exceed physical quantity.",
        )

    inv = Inventory(**data.model_dump())
    db.add(inv)
    await db.commit()
    await db.refresh(inv)

    # Load relationships
    result = await db.execute(
        select(Inventory)
        .where(Inventory.id == inv.id)
        .options(selectinload(Inventory.item), selectinload(Inventory.location))
    )
    inv = result.scalar_one()

    return InventoryResponse(
        id=inv.id,
        item_id=inv.item_id,
        location_id=inv.location_id,
        batch=inv.batch,
        physical_qty=inv.physical_qty,
        reserved_qty=inv.reserved_qty,
        available_qty=inv.physical_qty - inv.reserved_qty,
        item_name=inv.item.name if inv.item else None,
        item_sku=inv.item.sku if inv.item else None,
        item_category=inv.item.category if inv.item else None,
        location_name=inv.location.name if inv.location else None,
        location_code=inv.location.code if inv.location else None,
    )


@router.put("/{inventory_id}", response_model=InventoryResponse)
async def update_inventory(
    inventory_id: uuid.UUID,
    data: InventoryUpdate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(admin_or_ops),
):
    """Update inventory quantities."""
    result = await db.execute(
        select(Inventory)
        .where(Inventory.id == inventory_id)
        .options(selectinload(Inventory.item), selectinload(Inventory.location))
    )
    inv = result.scalar_one_or_none()
    if inv is None:
        raise HTTPException(status_code=404, detail="Inventory record not found")

    if data.physical_qty is not None:
        inv.physical_qty = data.physical_qty
    if data.reserved_qty is not None:
        inv.reserved_qty = data.reserved_qty
    if data.batch is not None:
        inv.batch = data.batch

    # Validate constraints
    if inv.reserved_qty > inv.physical_qty:
        raise HTTPException(
            status_code=400,
            detail="Reserved quantity cannot exceed physical quantity.",
        )

    await db.commit()
    await db.refresh(inv)

    return InventoryResponse(
        id=inv.id,
        item_id=inv.item_id,
        location_id=inv.location_id,
        batch=inv.batch,
        physical_qty=inv.physical_qty,
        reserved_qty=inv.reserved_qty,
        available_qty=inv.physical_qty - inv.reserved_qty,
        item_name=inv.item.name if inv.item else None,
        item_sku=inv.item.sku if inv.item else None,
        item_category=inv.item.category if inv.item else None,
        location_name=inv.location.name if inv.location else None,
        location_code=inv.location.code if inv.location else None,
    )


# ─── Transactions ─────────────────────────────────────────────────────────────

@router.get("/transactions", response_model=list[InventoryTransactionResponse])
async def list_transactions(
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(any_role),
):
    """List all inventory transactions (audit log)."""
    result = await db.execute(
        select(InventoryTransaction).order_by(InventoryTransaction.created_at.desc()).limit(100)
    )
    return [InventoryTransactionResponse.model_validate(t) for t in result.scalars().all()]
