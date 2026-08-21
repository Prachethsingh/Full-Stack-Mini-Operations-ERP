"""
Internal Transfers Router — create, dispatch, receive with proper
inventory transactions. Admin + Operations roles.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
import uuid

from app.database import get_db
from app.models.user import User
from app.models.internal_transfer import InternalTransfer
from app.schemas.transfer import (
    TransferCreate,
    TransferUpdateStatus,
    TransferResponse,
)
from app.auth.deps import RoleChecker
from app.services.transfer_service import dispatch_transfer, receive_transfer

router = APIRouter(prefix="/api/transfers", tags=["Internal Transfers"])

admin_or_ops = RoleChecker(["admin", "operations"])
any_role = RoleChecker(["admin", "operations", "sales"])


def _build_response(t: InternalTransfer) -> TransferResponse:
    return TransferResponse(
        id=t.id,
        source_location_id=t.source_location_id,
        source_location_name=t.source_location.name if t.source_location else None,
        source_location_code=t.source_location.code if t.source_location else None,
        dest_location_id=t.dest_location_id,
        dest_location_name=t.dest_location.name if t.dest_location else None,
        dest_location_code=t.dest_location.code if t.dest_location else None,
        item_id=t.item_id,
        item_name=t.item.name if t.item else None,
        item_sku=t.item.sku if t.item else None,
        quantity=t.quantity,
        status=t.status,
        created_at=t.created_at,
        dispatched_at=t.dispatched_at,
        received_at=t.received_at,
    )


@router.get("", response_model=list[TransferResponse])
async def list_transfers(
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(any_role),
):
    """List all internal transfers."""
    result = await db.execute(
        select(InternalTransfer)
        .options(
            selectinload(InternalTransfer.source_location),
            selectinload(InternalTransfer.dest_location),
            selectinload(InternalTransfer.item),
        )
        .order_by(InternalTransfer.created_at.desc())
    )
    transfers = result.scalars().all()
    return [_build_response(t) for t in transfers]


@router.get("/{transfer_id}", response_model=TransferResponse)
async def get_transfer(
    transfer_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(any_role),
):
    """Get a single transfer."""
    result = await db.execute(
        select(InternalTransfer)
        .where(InternalTransfer.id == transfer_id)
        .options(
            selectinload(InternalTransfer.source_location),
            selectinload(InternalTransfer.dest_location),
            selectinload(InternalTransfer.item),
        )
    )
    transfer = result.scalar_one_or_none()
    if transfer is None:
        raise HTTPException(status_code=404, detail="Transfer not found")
    return _build_response(transfer)


@router.post("", response_model=TransferResponse, status_code=201)
async def create_transfer(
    data: TransferCreate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(admin_or_ops),
):
    """Create a new internal transfer request."""
    if data.source_location_id == data.dest_location_id:
        raise HTTPException(
            status_code=400,
            detail="Source and destination locations must be different.",
        )

    transfer = InternalTransfer(
        source_location_id=data.source_location_id,
        dest_location_id=data.dest_location_id,
        item_id=data.item_id,
        quantity=data.quantity,
        status="Requested",
    )
    db.add(transfer)
    await db.commit()

    # Reload with relationships
    result = await db.execute(
        select(InternalTransfer)
        .where(InternalTransfer.id == transfer.id)
        .options(
            selectinload(InternalTransfer.source_location),
            selectinload(InternalTransfer.dest_location),
            selectinload(InternalTransfer.item),
        )
    )
    transfer = result.scalar_one()
    return _build_response(transfer)


@router.patch("/{transfer_id}/status", response_model=TransferResponse)
async def update_transfer_status(
    transfer_id: uuid.UUID,
    data: TransferUpdateStatus,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(admin_or_ops),
):
    """
    Update transfer status: Dispatch or Receive.
    - Dispatch: reduces source inventory (in a DB transaction)
    - Receive: increases destination inventory (with duplicate-receipt protection)
    """
    result = await db.execute(
        select(InternalTransfer)
        .where(InternalTransfer.id == transfer_id)
        .options(
            selectinload(InternalTransfer.source_location),
            selectinload(InternalTransfer.dest_location),
            selectinload(InternalTransfer.item),
        )
    )
    transfer = result.scalar_one_or_none()
    if transfer is None:
        raise HTTPException(status_code=404, detail="Transfer not found")

    if data.status == "Dispatched":
        transfer = await dispatch_transfer(db, transfer)
    elif data.status == "Received":
        transfer = await receive_transfer(db, transfer)
    else:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid status '{data.status}'. Use 'Dispatched' or 'Received'.",
        )

    await db.commit()

    # Reload for response
    result = await db.execute(
        select(InternalTransfer)
        .where(InternalTransfer.id == transfer.id)
        .options(
            selectinload(InternalTransfer.source_location),
            selectinload(InternalTransfer.dest_location),
            selectinload(InternalTransfer.item),
        )
    )
    transfer = result.scalar_one()
    return _build_response(transfer)
