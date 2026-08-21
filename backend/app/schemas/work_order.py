"""
Work Order schemas — create, update, response, and material shortage.
"""

from pydantic import BaseModel, Field
from datetime import datetime
import uuid


class WorkOrderMaterialCreate(BaseModel):
    item_id: uuid.UUID
    required_qty: int = Field(gt=0)


class WorkOrderMaterialResponse(BaseModel):
    id: uuid.UUID
    item_id: uuid.UUID
    item_name: str | None = None
    item_sku: str | None = None
    required_qty: int
    available_qty: int
    shortage_qty: int

    model_config = {"from_attributes": True}


class WorkOrderCreate(BaseModel):
    location_id: uuid.UUID
    item_id: uuid.UUID
    required_qty: int = Field(gt=0)
    assigned_user_id: uuid.UUID
    materials: list[WorkOrderMaterialCreate] = []


class WorkOrderUpdate(BaseModel):
    status: str | None = None  # Assigned | In Progress | Completed
    required_qty: int | None = Field(gt=0, default=None)


class WorkOrderResponse(BaseModel):
    id: uuid.UUID
    location_id: uuid.UUID
    location_name: str | None = None
    location_code: str | None = None
    item_id: uuid.UUID
    item_name: str | None = None
    item_sku: str | None = None
    required_qty: int
    assigned_user_id: uuid.UUID
    assigned_user_name: str | None = None
    status: str
    materials: list[WorkOrderMaterialResponse] = []
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
