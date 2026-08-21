"""
Inventory model — tracks stock per item+location+batch.
Enforces non-negative quantities via CHECK constraints.
available_qty is a hybrid property: physical_qty - reserved_qty.
"""

import uuid
from sqlalchemy import String, Integer, ForeignKey, CheckConstraint, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.ext.hybrid import hybrid_property
from app.database import Base


class Inventory(Base):
    __tablename__ = "inventory"
    __table_args__ = (
        UniqueConstraint("item_id", "location_id", "batch", name="uq_inventory_item_loc_batch"),
        CheckConstraint("physical_qty >= 0", name="ck_inventory_physical_qty_non_negative"),
        CheckConstraint("reserved_qty >= 0", name="ck_inventory_reserved_qty_non_negative"),
        CheckConstraint(
            "reserved_qty <= physical_qty",
            name="ck_inventory_reserved_lte_physical",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    item_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("items.id"), nullable=False
    )
    location_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("locations.id"), nullable=False
    )
    batch: Mapped[str] = mapped_column(String(100), nullable=False, default="DEFAULT")
    physical_qty: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    reserved_qty: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    # Relationships
    item = relationship("Item", back_populates="inventory_records")
    location = relationship("Location", back_populates="inventory_records")
    transactions = relationship("InventoryTransaction", back_populates="inventory")

    @hybrid_property
    def available_qty(self) -> int:
        """Available = Physical - Reserved"""
        return self.physical_qty - self.reserved_qty

    def __repr__(self) -> str:
        return (
            f"<Inventory item={self.item_id} loc={self.location_id} "
            f"phys={self.physical_qty} res={self.reserved_qty} "
            f"avail={self.available_qty}>"
        )
