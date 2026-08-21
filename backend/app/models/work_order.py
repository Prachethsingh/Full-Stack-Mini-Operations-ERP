"""
Work Order model + Work Order Material (BOM line).
Supports statuses: Assigned → In Progress → Completed.
WorkOrderMaterial computes shortage automatically.
"""

import uuid
from datetime import datetime, timezone
from sqlalchemy import String, Integer, ForeignKey, DateTime
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.ext.hybrid import hybrid_property
from app.database import Base


class WorkOrder(Base):
    __tablename__ = "work_orders"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    location_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("locations.id"), nullable=False
    )
    item_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("items.id"), nullable=False
    )
    required_qty: Mapped[int] = mapped_column(Integer, nullable=False)
    assigned_user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )
    status: Mapped[str] = mapped_column(
        String(50), nullable=False, default="Assigned"
    )  # Assigned | In Progress | Completed
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    # Relationships
    location = relationship("Location")
    item = relationship("Item")
    assigned_user = relationship("User", back_populates="assigned_work_orders")
    materials = relationship(
        "WorkOrderMaterial", back_populates="work_order", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<WorkOrder {self.id} status={self.status}>"


class WorkOrderMaterial(Base):
    __tablename__ = "wo_materials"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    work_order_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("work_orders.id", ondelete="CASCADE"), nullable=False
    )
    item_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("items.id"), nullable=False
    )
    required_qty: Mapped[int] = mapped_column(Integer, nullable=False)
    available_qty: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    # Relationships
    work_order = relationship("WorkOrder", back_populates="materials")
    item = relationship("Item")

    @hybrid_property
    def shortage_qty(self) -> int:
        """Shortage = max(0, required - available)"""
        diff = self.required_qty - self.available_qty
        return diff if diff > 0 else 0

    def __repr__(self) -> str:
        return (
            f"<WOMaterial wo={self.work_order_id} item={self.item_id} "
            f"req={self.required_qty} avail={self.available_qty} "
            f"short={self.shortage_qty}>"
        )
