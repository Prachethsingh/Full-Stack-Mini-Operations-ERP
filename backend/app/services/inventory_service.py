"""
Inventory Service — handles stock validation, transaction recording,
negative-stock prevention, and idempotency enforcement.
"""

import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from fastapi import HTTPException, status

from app.models.inventory import Inventory
from app.models.inventory_transaction import InventoryTransaction


async def get_or_create_inventory(
    db: AsyncSession,
    item_id: uuid.UUID,
    location_id: uuid.UUID,
    batch: str = "DEFAULT",
) -> Inventory:
    """Get existing inventory record or create a new one with zero quantities."""
    result = await db.execute(
        select(Inventory).where(
            Inventory.item_id == item_id,
            Inventory.location_id == location_id,
            Inventory.batch == batch,
        )
    )
    inv = result.scalar_one_or_none()
    if inv is None:
        inv = Inventory(
            item_id=item_id,
            location_id=location_id,
            batch=batch,
            physical_qty=0,
            reserved_qty=0,
        )
        db.add(inv)
        await db.flush()
    return inv


async def record_transaction(
    db: AsyncSession,
    inventory_id: uuid.UUID,
    txn_type: str,
    quantity: int,
    reference_type: str,
    reference_id: str,
    idempotency_key: str,
) -> InventoryTransaction:
    """
    Record an inventory transaction with idempotency protection.
    If a transaction with the same idempotency_key already exists,
    raise a 409 Conflict.
    """
    txn = InventoryTransaction(
        inventory_id=inventory_id,
        txn_type=txn_type,
        quantity=quantity,
        reference_type=reference_type,
        reference_id=reference_id,
        idempotency_key=idempotency_key,
    )
    db.add(txn)
    try:
        await db.flush()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Duplicate transaction: {idempotency_key}",
        )
    return txn


async def validate_available_qty(
    inventory: Inventory, requested_qty: int, action: str = "operation"
) -> None:
    """
    Validate that there's enough available stock for the requested quantity.
    Raises 400 if insufficient.
    """
    available = inventory.physical_qty - inventory.reserved_qty
    if requested_qty > available:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Insufficient available stock for {action}. "
                f"Requested: {requested_qty}, Available: {available} "
                f"(Physical: {inventory.physical_qty}, Reserved: {inventory.reserved_qty})"
            ),
        )


async def validate_physical_qty(
    inventory: Inventory, deduction: int, action: str = "operation"
) -> None:
    """
    Validate that physical stock won't go negative after deduction.
    """
    if deduction > inventory.physical_qty:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Cannot {action}: would result in negative physical stock. "
                f"Deduction: {deduction}, Physical: {inventory.physical_qty}"
            ),
        )
