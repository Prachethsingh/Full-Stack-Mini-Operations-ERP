"""
User model — stores credentials and role (admin / operations / sales).
"""

import uuid
from sqlalchemy import String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(
        String(50), nullable=False, default="operations"
    )  # admin | operations | sales

    # Relationships
    assigned_work_orders = relationship("WorkOrder", back_populates="assigned_user")
    created_orders = relationship("CustomerOrder", back_populates="created_by_user")

    def __repr__(self) -> str:
        return f"<User {self.email} ({self.role})>"
