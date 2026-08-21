"""
Transfer Service — handles the Dispatch and Receive lifecycle
with proper inventory transactions and duplicate-receipt protection.

On Dispatch:
  - Source inventory physical_qty decreases
  - Transaction record created with idempotency key

Before Receipt:
  - Destination inventory must NOT increase

On Receipt:
  - Destination inventory physical_qty increases
  - Transaction record created with idempotency key
  - Duplicate receipt is prevented by status check + idempotency key
"""

import uuid
from datetime import datetime, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from fastapi import HTTPException, status

from app.models.inventory import Inventory
from app.models.internal_transfer import InternalTransfer
from app.services.inventory_service import (
    get_or_create_inventory,
    record_transaction,
    validate_available_qty,
)


async def dispatch_transfer(
    db: AsyncSession,
    transfer: InternalTransfer,
) -> InternalTransfer:
    """
    Dispatch a transfer: reduce source inventory and update status.
    Validates available stock at source before dispatching.
    """
    if transfer.status != "Requested":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot dispatch transfer in status '{transfer.status}'. Must be 'Requested'.",
        )

    # Lock the source inventory row for update
    result = await db.execute(
        select(Inventory)
        .where(
            Inventory.item_id == transfer.item_id,
            Inventory.location_id == transfer.source_location_id,
        )
        .with_for_update()
    )
    source_inv = result.scalar_one_or_none()

    if source_inv is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No inventory found at source location for this item.",
        )

    # Validate available qty
    await validate_available_qty(source_inv, transfer.quantity, "transfer dispatch")

    # Reduce source physical qty
    source_inv.physical_qty -= transfer.quantity

    # Record transaction
    idempotency_key = f"TRANSFER_OUT:{transfer.id}"
    await record_transaction(
        db=db,
        inventory_id=source_inv.id,
        txn_type="TRANSFER_OUT",
        quantity=transfer.quantity,
        reference_type="TRANSFER",
        reference_id=str(transfer.id),
        idempotency_key=idempotency_key,
    )

    # Update transfer status
    transfer.status = "Dispatched"
    transfer.dispatched_at = datetime.now(timezone.utc)

    await db.flush()
    return transfer


async def receive_transfer(
    db: AsyncSession,
    transfer: InternalTransfer,
) -> InternalTransfer:
    """
    Receive a transfer: increase destination inventory and update status.
    Prevents duplicate receipt via status check and idempotency key.
    """
    # CRITICAL: Prevent duplicate receipt
    if transfer.status == "Received":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This transfer has already been received. Duplicate receipt is not allowed.",
        )

    if transfer.status != "Dispatched":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot receive transfer in status '{transfer.status}'. Must be 'Dispatched'.",
        )

    # Find the TRANSFER_OUT transaction to determine the batch of the transferred stock
    from app.models.inventory_transaction import InventoryTransaction
    txn_result = await db.execute(
        select(InventoryTransaction)
        .where(
            InventoryTransaction.reference_type == "TRANSFER",
            InventoryTransaction.reference_id == str(transfer.id),
            InventoryTransaction.txn_type == "TRANSFER_OUT",
        )
    )
    out_txn = txn_result.scalar_one_or_none()
    
    batch = "DEFAULT"
    if out_txn:
        inv_result = await db.execute(
            select(Inventory).where(Inventory.id == out_txn.inventory_id)
        )
        source_inv = inv_result.scalar_one_or_none()
        if source_inv:
            batch = source_inv.batch

    # Get or create destination inventory with the same batch
    dest_inv = await get_or_create_inventory(
        db=db,
        item_id=transfer.item_id,
        location_id=transfer.dest_location_id,
        batch=batch,
    )

    # Lock the destination inventory row
    result = await db.execute(
        select(Inventory)
        .where(Inventory.id == dest_inv.id)
        .with_for_update()
    )
    dest_inv = result.scalar_one()

    # Increase destination physical qty
    dest_inv.physical_qty += transfer.quantity

    # Record transaction with idempotency
    idempotency_key = f"TRANSFER_IN:{transfer.id}"
    await record_transaction(
        db=db,
        inventory_id=dest_inv.id,
        txn_type="TRANSFER_IN",
        quantity=transfer.quantity,
        reference_type="TRANSFER",
        reference_id=str(transfer.id),
        idempotency_key=idempotency_key,
    )

    # Update transfer status
    transfer.status = "Received"
    transfer.received_at = datetime.now(timezone.utc)

    await db.flush()
    return transfer
