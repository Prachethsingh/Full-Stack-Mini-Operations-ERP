"""
Customer Order schemas — create order with lines, response with reservation status.
"""

from pydantic import BaseModel, Field
from datetime import datetime
import uuid


class OrderLineCreate(BaseModel):
    item_id: uuid.UUID
    location_id: uuid.UUID
    quantity: int = Field(gt=0)


class OrderLineResponse(BaseModel):
    id: uuid.UUID
    item_id: uuid.UUID
    item_name: str | None = None
    item_sku: str | None = None
    location_id: uuid.UUID
    location_name: str | None = None
    quantity: int
    reserved: bool

    model_config = {"from_attributes": True}


class CustomerOrderCreate(BaseModel):
    customer_name: str = Field(min_length=1, max_length=255)
    lines: list[OrderLineCreate] = Field(min_length=1)


class CustomerOrderResponse(BaseModel):
    id: uuid.UUID
    customer_name: str
    created_by: uuid.UUID
    created_by_name: str | None = None
    status: str
    lines: list[OrderLineResponse] = []
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
