"""
SQLAlchemy models package.
Import all models here so Base.metadata knows about them.
"""

from app.models.user import User
from app.models.item import Item
from app.models.location import Location
from app.models.inventory import Inventory
from app.models.work_order import WorkOrder, WorkOrderMaterial
from app.models.internal_transfer import InternalTransfer
from app.models.customer_order import CustomerOrder, OrderLine
from app.models.inventory_transaction import InventoryTransaction

__all__ = [
    "User",
    "Item",
    "Location",
    "Inventory",
    "WorkOrder",
    "WorkOrderMaterial",
    "InternalTransfer",
    "CustomerOrder",
    "OrderLine",
    "InventoryTransaction",
]
