"""
Work Orders Router — create, list, update status, shortage calculation.
Only Admin can create work orders. All roles can view.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
import uuid

from app.database import get_db
from app.models.user import User
from app.models.work_order import WorkOrder, WorkOrderMaterial
from app.schemas.work_order import (
    WorkOrderCreate,
    WorkOrderUpdate,
    WorkOrderResponse,
    WorkOrderMaterialResponse,
)
from app.auth.deps import get_current_user, RoleChecker
from app.services.work_order_service import (
    calculate_material_shortage,
    find_stock_at_other_locations,
)

router = APIRouter(prefix="/api/work-orders", tags=["Work Orders"])

admin_only = RoleChecker(["admin"])
any_role = RoleChecker(["admin", "operations", "sales"])

VALID_STATUSES = {"Assigned", "In Progress", "Completed"}
VALID_TRANSITIONS = {
    "Assigned": {"In Progress"},
    "In Progress": {"Completed"},
    "Completed": set(),
}


def _build_response(wo: WorkOrder) -> WorkOrderResponse:
    """Build a WorkOrderResponse from a WorkOrder with loaded relationships."""
    return WorkOrderResponse(
        id=wo.id,
        location_id=wo.location_id,
        location_name=wo.location.name if wo.location else None,
        location_code=wo.location.code if wo.location else None,
        item_id=wo.item_id,
        item_name=wo.item.name if wo.item else None,
        item_sku=wo.item.sku if wo.item else None,
        required_qty=wo.required_qty,
        assigned_user_id=wo.assigned_user_id,
        assigned_user_name=wo.assigned_user.full_name if wo.assigned_user else None,
        status=wo.status,
        materials=[
            WorkOrderMaterialResponse(
                id=m.id,
                item_id=m.item_id,
                item_name=m.item.name if m.item else None,
                item_sku=m.item.sku if m.item else None,
                required_qty=m.required_qty,
                available_qty=m.available_qty,
                shortage_qty=max(0, m.required_qty - m.available_qty),
            )
            for m in wo.materials
        ],
        created_at=wo.created_at,
        updated_at=wo.updated_at,
    )


@router.get("", response_model=list[WorkOrderResponse])
async def list_work_orders(
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(any_role),
):
    """List all work orders with materials and shortage info."""
    result = await db.execute(
        select(WorkOrder)
        .options(
            selectinload(WorkOrder.location),
            selectinload(WorkOrder.item),
            selectinload(WorkOrder.assigned_user),
            selectinload(WorkOrder.materials).selectinload(WorkOrderMaterial.item),
        )
        .order_by(WorkOrder.created_at.desc())
    )
    work_orders = result.scalars().all()
    return [_build_response(wo) for wo in work_orders]


@router.get("/{wo_id}", response_model=WorkOrderResponse)
async def get_work_order(
    wo_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(any_role),
):
    """Get a single work order with shortage details."""
    result = await db.execute(
        select(WorkOrder)
        .where(WorkOrder.id == wo_id)
        .options(
            selectinload(WorkOrder.location),
            selectinload(WorkOrder.item),
            selectinload(WorkOrder.assigned_user),
            selectinload(WorkOrder.materials).selectinload(WorkOrderMaterial.item),
        )
    )
    wo = result.scalar_one_or_none()
    if wo is None:
        raise HTTPException(status_code=404, detail="Work order not found")
    return _build_response(wo)


@router.post("", response_model=WorkOrderResponse, status_code=201)
async def create_work_order(
    data: WorkOrderCreate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(admin_only),
):
    """
    Create a new work order. Admin only.
    Automatically calculates material shortage based on available inventory.
    """
    wo = WorkOrder(
        location_id=data.location_id,
        item_id=data.item_id,
        required_qty=data.required_qty,
        assigned_user_id=data.assigned_user_id,
        status="Assigned",
    )
    db.add(wo)
    await db.flush()

    # Add materials
    for mat in data.materials:
        wo_mat = WorkOrderMaterial(
            work_order_id=wo.id,
            item_id=mat.item_id,
            required_qty=mat.required_qty,
            available_qty=0,
        )
        db.add(wo_mat)

    await db.flush()

    # Reload with relationships
    result = await db.execute(
        select(WorkOrder)
        .where(WorkOrder.id == wo.id)
        .options(
            selectinload(WorkOrder.location),
            selectinload(WorkOrder.item),
            selectinload(WorkOrder.assigned_user),
            selectinload(WorkOrder.materials).selectinload(WorkOrderMaterial.item),
        )
    )
    wo = result.scalar_one()

    # Calculate shortages
    await calculate_material_shortage(db, wo)

    await db.commit()

    # Reload for response
    result = await db.execute(
        select(WorkOrder)
        .where(WorkOrder.id == wo.id)
        .options(
            selectinload(WorkOrder.location),
            selectinload(WorkOrder.item),
            selectinload(WorkOrder.assigned_user),
            selectinload(WorkOrder.materials).selectinload(WorkOrderMaterial.item),
        )
    )
    wo = result.scalar_one()

    return _build_response(wo)


@router.patch("/{wo_id}", response_model=WorkOrderResponse)
async def update_work_order(
    wo_id: uuid.UUID,
    data: WorkOrderUpdate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(admin_only),
):
    """Update work order status with valid transitions."""
    result = await db.execute(
        select(WorkOrder)
        .where(WorkOrder.id == wo_id)
        .options(
            selectinload(WorkOrder.location),
            selectinload(WorkOrder.item),
            selectinload(WorkOrder.assigned_user),
            selectinload(WorkOrder.materials).selectinload(WorkOrderMaterial.item),
        )
    )
    wo = result.scalar_one_or_none()
    if wo is None:
        raise HTTPException(status_code=404, detail="Work order not found")

    if data.status:
        if data.status not in VALID_STATUSES:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid status '{data.status}'. Valid: {VALID_STATUSES}",
            )
        allowed = VALID_TRANSITIONS.get(wo.status, set())
        if data.status not in allowed:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot transition from '{wo.status}' to '{data.status}'. Allowed: {allowed}",
            )
        wo.status = data.status

    if data.required_qty is not None:
        wo.required_qty = data.required_qty

    # Recalculate shortages
    await calculate_material_shortage(db, wo)

    await db.commit()

    # Reload
    result = await db.execute(
        select(WorkOrder)
        .where(WorkOrder.id == wo.id)
        .options(
            selectinload(WorkOrder.location),
            selectinload(WorkOrder.item),
            selectinload(WorkOrder.assigned_user),
            selectinload(WorkOrder.materials).selectinload(WorkOrderMaterial.item),
        )
    )
    wo = result.scalar_one()

    return _build_response(wo)


@router.get("/{wo_id}/shortages")
async def get_shortage_suggestions(
    wo_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(any_role),
):
    """
    Get shortage details and transfer suggestions for a work order.
    For each material with a shortage, shows stock available at other locations.
    """
    result = await db.execute(
        select(WorkOrder)
        .where(WorkOrder.id == wo_id)
        .options(
            selectinload(WorkOrder.materials).selectinload(WorkOrderMaterial.item),
        )
    )
    wo = result.scalar_one_or_none()
    if wo is None:
        raise HTTPException(status_code=404, detail="Work order not found")

    shortages = await calculate_material_shortage(db, wo)
    await db.commit()

    suggestions = []
    for s in shortages:
        if s["shortage_qty"] > 0:
            other_stock = await find_stock_at_other_locations(
                db, uuid.UUID(s["item_id"]), wo.location_id
            )
            suggestions.append({**s, "available_at_other_locations": other_stock})
        else:
            suggestions.append({**s, "available_at_other_locations": []})

    return suggestions
