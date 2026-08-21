# Database Schema — ER Diagram

```mermaid
erDiagram
    users {
        uuid id PK
        varchar email UK "NOT NULL, INDEXED"
        varchar password_hash "NOT NULL"
        varchar full_name "NOT NULL"
        varchar role "admin | operations | sales"
    }

    items {
        uuid id PK
        varchar name "NOT NULL"
        varchar category "NOT NULL"
        varchar sku UK "NOT NULL, INDEXED"
    }

    locations {
        uuid id PK
        varchar name "NOT NULL"
        varchar code UK "NOT NULL, INDEXED"
    }

    inventory {
        uuid id PK
        uuid item_id FK "NOT NULL"
        uuid location_id FK "NOT NULL"
        varchar batch "DEFAULT"
        int physical_qty "CHECK >= 0"
        int reserved_qty "CHECK >= 0, <= physical_qty"
    }

    work_orders {
        uuid id PK
        uuid location_id FK "NOT NULL"
        uuid item_id FK "NOT NULL"
        int required_qty "NOT NULL"
        uuid assigned_user_id FK "NOT NULL"
        varchar status "Assigned | In Progress | Completed"
        timestamp created_at
        timestamp updated_at
    }

    wo_materials {
        uuid id PK
        uuid work_order_id FK "CASCADE DELETE"
        uuid item_id FK "NOT NULL"
        int required_qty "NOT NULL"
        int available_qty "Computed"
    }

    internal_transfers {
        uuid id PK
        uuid source_location_id FK "NOT NULL"
        uuid dest_location_id FK "NOT NULL"
        uuid item_id FK "NOT NULL"
        int quantity "NOT NULL"
        varchar status "Requested | Dispatched | Received"
        timestamp created_at
        timestamp dispatched_at "NULL until dispatched"
        timestamp received_at "NULL until received"
    }

    customer_orders {
        uuid id PK
        varchar customer_name "NOT NULL"
        uuid created_by FK "NOT NULL"
        varchar status "Pending | Confirmed | Cancelled"
        timestamp created_at
        timestamp updated_at
    }

    order_lines {
        uuid id PK
        uuid order_id FK "CASCADE DELETE"
        uuid item_id FK "NOT NULL"
        uuid location_id FK "NOT NULL"
        int quantity "NOT NULL"
        boolean reserved "DEFAULT false"
    }

    inventory_transactions {
        uuid id PK
        uuid inventory_id FK "NOT NULL"
        varchar txn_type "RESERVE | RELEASE | TRANSFER_OUT | TRANSFER_IN"
        int quantity "NOT NULL"
        varchar reference_type "ORDER | TRANSFER | WORK_ORDER"
        varchar reference_id "NOT NULL"
        varchar idempotency_key UK "Prevents duplicate transactions"
        timestamp created_at
    }

    users ||--o{ work_orders : "assigned to"
    users ||--o{ customer_orders : "created by"
    items ||--o{ inventory : "stocked as"
    locations ||--o{ inventory : "stored at"
    inventory ||--o{ inventory_transactions : "audit log"
    items ||--o{ work_orders : "produces"
    locations ||--o{ work_orders : "at location"
    work_orders ||--o{ wo_materials : "requires materials"
    items ||--o{ wo_materials : "material item"
    locations ||--o{ internal_transfers : "source"
    locations ||--o{ internal_transfers : "destination"
    items ||--o{ internal_transfers : "transferred item"
    customer_orders ||--o{ order_lines : "contains"
    items ||--o{ order_lines : "ordered item"
    locations ||--o{ order_lines : "from location"
```

## Key Constraints

| Constraint | Table | Description |
|------------|-------|-------------|
| `UNIQUE(item_id, location_id, batch)` | `inventory` | One record per item/location/batch |
| `CHECK(physical_qty >= 0)` | `inventory` | No negative physical stock |
| `CHECK(reserved_qty >= 0)` | `inventory` | No negative reservations |
| `CHECK(reserved_qty <= physical_qty)` | `inventory` | Cannot reserve more than physical |
| `UNIQUE(idempotency_key)` | `inventory_transactions` | Prevents duplicate transactions |
| `UNIQUE(email)` | `users` | Unique user emails |
| `UNIQUE(sku)` | `items` | Unique item SKUs |
| `UNIQUE(code)` | `locations` | Unique location codes |

## Concurrency Control

- **Stock Reservation**: `SELECT ... FOR UPDATE` on `inventory` rows during reservation
- **Transfer Receipt**: Status check + idempotency key prevents double processing
- **Transaction Logging**: Unique `idempotency_key` prevents duplicate audit records
