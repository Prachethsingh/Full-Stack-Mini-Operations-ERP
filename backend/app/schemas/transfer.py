"""
Transfer schemas — create, update status, and response.
"""

from pydantic import BaseModel, Field
from datetime import datetime
import uuid


class TransferCreate(BaseModel):
    source_location_id: uuid.UUID
    dest_location_id: uuid.UUID
    item_id: uuid.UUID
    quantity: int = Field(gt=0)


class TransferUpdateStatus(BaseModel):
    status: str  # Dispatched | Received


class TransferResponse(BaseModel):
    id: uuid.UUID
    source_location_id: uuid.UUID
    source_location_name: str | None = None
    source_location_code: str | None = None
    dest_location_id: uuid.UUID
    dest_location_name: str | None = None
    dest_location_code: str | None = None
    item_id: uuid.UUID
    item_name: str | None = None
    item_sku: str | None = None
    quantity: int
    status: str
    created_at: datetime
    dispatched_at: datetime | None = None
    received_at: datetime | None = None

    model_config = {"from_attributes": True}
