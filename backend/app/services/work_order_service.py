"""
Work Order Service — shortage calculation logic.
Computes material availability at the WO location and
identifies shortages that may trigger internal transfers.
"""

import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.inventory import Inventory
from app.models.work_order import WorkOrder, WorkOrderMaterial


async def calculate_material_shortage(
    db: AsyncSession,
    work_order: WorkOrder,
) -> list[dict]:
    """
    For each material in the work order, check available stock
    at the work order's location and compute shortage.
    Returns a list of shortage details.
    """
    shortages = []
    for material in work_order.materials:
        # Find inventory for this item at the WO location
        result = await db.execute(
            select(Inventory).where(
                Inventory.item_id == material.item_id,
                Inventory.location_id == work_order.location_id,
            )
        )
        inventories = result.scalars().all()

        # Sum available qty across all batches at this location
        total_available = sum(
            inv.physical_qty - inv.reserved_qty for inv in inventories
        )

        # Update the material record
        material.available_qty = total_available

        shortage = max(0, material.required_qty - total_available)
        shortages.append(
            {
                "item_id": str(material.item_id),
                "required_qty": material.required_qty,
                "available_qty": total_available,
                "shortage_qty": shortage,
            }
        )

    await db.flush()
    return shortages


async def find_stock_at_other_locations(
    db: AsyncSession,
    item_id: uuid.UUID,
    exclude_location_id: uuid.UUID,
) -> list[dict]:
    """
    Find available stock for an item at locations other than the given one.
    Used to suggest internal transfers when a shortage is detected.
    """
    result = await db.execute(
        select(Inventory).where(
            Inventory.item_id == item_id,
            Inventory.location_id != exclude_location_id,
        )
    )
    inventories = result.scalars().all()

    return [
        {
            "location_id": str(inv.location_id),
            "batch": inv.batch,
            "available_qty": inv.physical_qty - inv.reserved_qty,
        }
        for inv in inventories
        if (inv.physical_qty - inv.reserved_qty) > 0
    ]
