"""
Inventory Transaction model — audit log for every stock movement.
Uses an idempotency_key (UNIQUE) to prevent duplicate transactions.
"""

import uuid
from datetime import datetime, timezone
from sqlalchemy import String, Integer, ForeignKey, DateTime
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class InventoryTransaction(Base):
    __tablename__ = "inventory_transactions"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    inventory_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("inventory.id"), nullable=False
    )
    txn_type: Mapped[str] = mapped_column(
        String(50), nullable=False
    )  # RESERVE, RELEASE, TRANSFER_OUT, TRANSFER_IN, ADJUSTMENT
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    reference_type: Mapped[str] = mapped_column(
        String(50), nullable=False
    )  # ORDER, TRANSFER, WORK_ORDER, MANUAL
    reference_id: Mapped[str] = mapped_column(String(255), nullable=False)
    idempotency_key: Mapped[str] = mapped_column(
        String(255), unique=True, nullable=False, index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    # Relationships
    inventory = relationship("Inventory", back_populates="transactions")

    def __repr__(self) -> str:
        return (
            f"<InventoryTransaction {self.txn_type} qty={self.quantity} "
            f"ref={self.reference_type}:{self.reference_id}>"
        )
