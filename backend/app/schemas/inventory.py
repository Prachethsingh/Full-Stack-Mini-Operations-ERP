"""
Inventory schemas — request/response models for inventory endpoints.
"""

from pydantic import BaseModel, Field
import uuid


class InventoryCreate(BaseModel):
    item_id: uuid.UUID
    location_id: uuid.UUID
    batch: str = "DEFAULT"
    physical_qty: int = Field(ge=0)
    reserved_qty: int = Field(ge=0, default=0)


class InventoryUpdate(BaseModel):
    physical_qty: int | None = Field(ge=0, default=None)
    reserved_qty: int | None = Field(ge=0, default=None)
    batch: str | None = None


class InventoryResponse(BaseModel):
    id: uuid.UUID
    item_id: uuid.UUID
    location_id: uuid.UUID
    batch: str
    physical_qty: int
    reserved_qty: int
    available_qty: int
    item_name: str | None = None
    item_sku: str | None = None
    item_category: str | None = None
    location_name: str | None = None
    location_code: str | None = None

    model_config = {"from_attributes": True}


class ItemCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    category: str = Field(min_length=1, max_length=100)
    sku: str = Field(min_length=1, max_length=100)


class ItemResponse(BaseModel):
    id: uuid.UUID
    name: str
    category: str
    sku: str

    model_config = {"from_attributes": True}


class LocationCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    code: str = Field(min_length=1, max_length=50)


class LocationResponse(BaseModel):
    id: uuid.UUID
    name: str
    code: str

    model_config = {"from_attributes": True}


class InventoryTransactionResponse(BaseModel):
    id: uuid.UUID
    inventory_id: uuid.UUID
    txn_type: str
    quantity: int
    reference_type: str
    reference_id: str
    idempotency_key: str

    model_config = {"from_attributes": True}
