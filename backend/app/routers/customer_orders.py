"""
Customer Orders Router — create orders with stock reservation.
Uses SELECT FOR UPDATE for concurrency control.
Only Sales users can create orders. Admin can view.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
import uuid

from app.database import get_db
from app.models.user import User
from app.models.customer_order import CustomerOrder, OrderLine
from app.schemas.customer_order import (
    CustomerOrderCreate,
    CustomerOrderResponse,
    OrderLineResponse,
)
from app.auth.deps import RoleChecker
from app.services.reservation_service import reserve_stock_for_order, release_reservation

router = APIRouter(prefix="/api/orders", tags=["Customer Orders"])

sales_only = RoleChecker(["sales"])
admin_or_sales = RoleChecker(["admin", "sales"])
any_role = RoleChecker(["admin", "operations", "sales"])


def _build_response(order: CustomerOrder) -> CustomerOrderResponse:
    return CustomerOrderResponse(
        id=order.id,
        customer_name=order.customer_name,
        created_by=order.created_by,
        created_by_name=order.created_by_user.full_name if order.created_by_user else None,
        status=order.status,
        lines=[
            OrderLineResponse(
                id=line.id,
                item_id=line.item_id,
                item_name=line.item.name if line.item else None,
                item_sku=line.item.sku if line.item else None,
                location_id=line.location_id,
                location_name=line.location.name if line.location else None,
                quantity=line.quantity,
                reserved=line.reserved,
            )
            for line in order.lines
        ],
        created_at=order.created_at,
        updated_at=order.updated_at,
    )


@router.get("", response_model=list[CustomerOrderResponse])
async def list_orders(
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(any_role),
):
    """List all customer orders."""
    result = await db.execute(
        select(CustomerOrder)
        .options(
            selectinload(CustomerOrder.created_by_user),
            selectinload(CustomerOrder.lines).selectinload(OrderLine.item),
            selectinload(CustomerOrder.lines).selectinload(OrderLine.location),
        )
        .order_by(CustomerOrder.created_at.desc())
    )
    orders = result.scalars().all()
    return [_build_response(o) for o in orders]


@router.get("/{order_id}", response_model=CustomerOrderResponse)
async def get_order(
    order_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(any_role),
):
    """Get a single customer order."""
    result = await db.execute(
        select(CustomerOrder)
        .where(CustomerOrder.id == order_id)
        .options(
            selectinload(CustomerOrder.created_by_user),
            selectinload(CustomerOrder.lines).selectinload(OrderLine.item),
            selectinload(CustomerOrder.lines).selectinload(OrderLine.location),
        )
    )
    order = result.scalar_one_or_none()
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found")
    return _build_response(order)


@router.post("", response_model=CustomerOrderResponse, status_code=201)
async def create_order(
    data: CustomerOrderCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(sales_only),
):
    """
    Create a customer order and reserve stock.
    Uses SELECT FOR UPDATE to prevent concurrent over-reservation.
    This is an atomic operation — all lines succeed or all fail.
    """
    # Create order
    order = CustomerOrder(
        customer_name=data.customer_name,
        created_by=user.id,
        status="Pending",
    )
    db.add(order)
    await db.flush()

    # Create order lines
    for line_data in data.lines:
        line = OrderLine(
            order_id=order.id,
            item_id=line_data.item_id,
            location_id=line_data.location_id,
            quantity=line_data.quantity,
            reserved=False,
        )
        db.add(line)

    await db.flush()

    # Reload with relationships for reservation
    result = await db.execute(
        select(CustomerOrder)
        .where(CustomerOrder.id == order.id)
        .options(
            selectinload(CustomerOrder.lines).selectinload(OrderLine.item),
            selectinload(CustomerOrder.lines).selectinload(OrderLine.location),
            selectinload(CustomerOrder.created_by_user),
        )
    )
    order = result.scalar_one()

    # Reserve stock (with row locking)
    order = await reserve_stock_for_order(db, order)

    await db.commit()

    # Reload for response
    result = await db.execute(
        select(CustomerOrder)
        .where(CustomerOrder.id == order.id)
        .options(
            selectinload(CustomerOrder.created_by_user),
            selectinload(CustomerOrder.lines).selectinload(OrderLine.item),
            selectinload(CustomerOrder.lines).selectinload(OrderLine.location),
        )
    )
    order = result.scalar_one()
    return _build_response(order)


@router.patch("/{order_id}/cancel", response_model=CustomerOrderResponse)
async def cancel_order(
    order_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(admin_or_sales),
):
    """
    Cancel an order and release all reserved stock.
    """
    result = await db.execute(
        select(CustomerOrder)
        .where(CustomerOrder.id == order_id)
        .options(
            selectinload(CustomerOrder.created_by_user),
            selectinload(CustomerOrder.lines).selectinload(OrderLine.item),
            selectinload(CustomerOrder.lines).selectinload(OrderLine.location),
        )
    )
    order = result.scalar_one_or_none()
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found")

    if order.status == "Cancelled":
        raise HTTPException(status_code=400, detail="Order is already cancelled")

    order = await release_reservation(db, order)
    await db.commit()

    # Reload
    result = await db.execute(
        select(CustomerOrder)
        .where(CustomerOrder.id == order.id)
        .options(
            selectinload(CustomerOrder.created_by_user),
            selectinload(CustomerOrder.lines).selectinload(OrderLine.item),
            selectinload(CustomerOrder.lines).selectinload(OrderLine.location),
        )
    )
    order = result.scalar_one()
    return _build_response(order)
