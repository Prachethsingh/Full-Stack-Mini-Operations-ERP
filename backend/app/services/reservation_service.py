"""
Reservation Service — handles stock reservation for customer orders
with database-level row locking (SELECT FOR UPDATE) to prevent
concurrent over-reservation.

Key guarantee: Two concurrent requests cannot both succeed if combined
reserved quantity exceeds available stock.
"""

import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from fastapi import HTTPException, status

from app.models.inventory import Inventory
from app.models.customer_order import CustomerOrder, OrderLine
from app.services.inventory_service import record_transaction


async def reserve_stock_for_order(
    db: AsyncSession,
    order: CustomerOrder,
) -> CustomerOrder:
    """
    Reserve stock for all lines in a customer order.
    Uses SELECT FOR UPDATE to lock inventory rows and prevent
    concurrent over-reservation.

    This is an atomic operation — either all lines succeed or none do.
    """
    for line in order.lines:
        # Lock the inventory row — this is the critical concurrency control
        result = await db.execute(
            select(Inventory)
            .where(
                Inventory.item_id == line.item_id,
                Inventory.location_id == line.location_id,
            )
            .with_for_update()  # Row-level lock
        )
        inv = result.scalar_one_or_none()

        if inv is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"No inventory found for item {line.item_id} "
                    f"at location {line.location_id}"
                ),
            )

        # Check available quantity (physical - reserved)
        available = inv.physical_qty - inv.reserved_qty
        if line.quantity > available:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Cannot reserve {line.quantity} units. "
                    f"Only {available} available "
                    f"(Physical: {inv.physical_qty}, Already Reserved: {inv.reserved_qty})"
                ),
            )

        # Reserve the stock
        inv.reserved_qty += line.quantity
        line.reserved = True

        # Record the reservation transaction
        idempotency_key = f"RESERVE:{order.id}:{line.id}"
        await record_transaction(
            db=db,
            inventory_id=inv.id,
            txn_type="RESERVE",
            quantity=line.quantity,
            reference_type="ORDER",
            reference_id=str(order.id),
            idempotency_key=idempotency_key,
        )

    order.status = "Confirmed"
    await db.flush()
    return order


async def release_reservation(
    db: AsyncSession,
    order: CustomerOrder,
) -> CustomerOrder:
    """
    Release reserved stock when an order is cancelled.
    Decrements reserved_qty on each inventory row.
    """
    for line in order.lines:
        if not line.reserved:
            continue

        result = await db.execute(
            select(Inventory)
            .where(
                Inventory.item_id == line.item_id,
                Inventory.location_id == line.location_id,
            )
            .with_for_update()
        )
        inv = result.scalar_one_or_none()
        if inv is None:
            continue

        inv.reserved_qty -= line.quantity
        line.reserved = False

        idempotency_key = f"RELEASE:{order.id}:{line.id}"
        await record_transaction(
            db=db,
            inventory_id=inv.id,
            txn_type="RELEASE",
            quantity=line.quantity,
            reference_type="ORDER",
            reference_id=str(order.id),
            idempotency_key=idempotency_key,
        )

    order.status = "Cancelled"
    await db.flush()
    return order
