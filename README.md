# Mini Operations ERP

**Live demo:** https://mini-operations-erp-nine.vercel.app — animated 3D warehouse UI, sample data in the browser, one-click demo sign-in (no backend needed for the demo; full stack runs via Docker below).

A production-oriented full-stack Operations ERP covering the flow:  
**Inventory → Work Order → Stock Check → Internal Transfer / Shortage → Customer Reservation**

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18 + TypeScript + Vite |
| Backend | FastAPI (Python 3.12) |
| Database | PostgreSQL 16 |
| Authentication | JWT (HS256) |
| Container | Docker + Docker Compose |
| CI/CD | GitHub Actions |
| Styling | Bauhaus geometric + Glassmorphism CSS |

---

## Quick Start

### Prerequisites
- Docker + Docker Compose
- Git

### Run with Docker Compose

```bash
# Clone the repository
git clone <repository-url>
cd mini-operations-erp

# Start all services
docker compose up --build
```

### Access Points

| Service | URL |
|---------|-----|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:8000 |
| Swagger Docs | http://localhost:8000/docs |
| ReDoc | http://localhost:8000/redoc |

### Demo Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@erp.local | Admin@12345 |
| Operations | ops@erp.local | Ops@12345 |
| Sales | sales@erp.local | Sales@12345 |

---

## Project Structure

```
mini-operations-erp/
├── docker-compose.yml          # Orchestration
├── er-diagram.md               # Database ER diagram
├── .github/workflows/ci.yml    # CI pipeline
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py             # FastAPI app entry
│   │   ├── config.py           # Environment config
│   │   ├── database.py         # Async SQLAlchemy
│   │   ├── seed.py             # Demo data seeder
│   │   ├── models/             # SQLAlchemy models
│   │   ├── schemas/            # Pydantic schemas
│   │   ├── auth/               # JWT + RBAC
│   │   ├── routers/            # API endpoints
│   │   └── services/           # Business logic
│   └── tests/                  # Pytest test suite
└── frontend/
    ├── Dockerfile
    ├── package.json
    └── src/
        ├── App.tsx
        ├── api/                # Axios client
        ├── contexts/           # Auth context
        ├── components/         # Reusable UI
        ├── pages/              # Screen components
        └── styles/             # Bauhaus + Glass CSS
```

---

## Database Setup

The database is automatically created and seeded when the application starts.

### Tables
- `users` — User accounts with roles (admin/operations/sales)
- `items` — Products and materials with SKU
- `locations` — Warehouses and facilities
- `inventory` — Stock per item/location/batch with CHECK constraints
- `work_orders` — Production orders with status lifecycle
- `wo_materials` — Bill of materials with shortage calculation
- `internal_transfers` — Stock movement between locations
- `customer_orders` — Customer orders
- `order_lines` — Order line items with reservation status
- `inventory_transactions` — Audit log with idempotency keys

### Key Constraints
- Non-negative physical and reserved quantities
- Reserved cannot exceed physical
- Unique idempotency key per transaction (prevents duplicates)
- Unique item/location/batch combination

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `postgresql+asyncpg://...` | Async database URL |
| `JWT_SECRET_KEY` | `super-secret-key...` | JWT signing secret |
| `JWT_ALGORITHM` | `HS256` | JWT algorithm |
| `JWT_EXPIRATION_MINUTES` | `480` | Token expiry (8 hours) |
| `CORS_ORIGINS` | `["http://localhost:5173"]` | Allowed CORS origins |
| `DEBUG` | `false` | Enable debug mode |
| `VITE_API_URL` | `http://localhost:8000` | Frontend API base URL |

---

## API Documentation

Full Swagger/OpenAPI documentation is available at:
- **Swagger UI**: http://localhost:8000/docs
- **ReDoc**: http://localhost:8000/redoc

### API Endpoints

| Method | Endpoint | Description | Roles |
|--------|----------|-------------|-------|
| POST | `/api/auth/login` | Login | Public |
| GET | `/api/auth/me` | Current user | All |
| GET | `/api/auth/users` | List users | All |
| GET | `/api/inventory` | List inventory | All |
| POST | `/api/inventory` | Create inventory | Admin, Ops |
| PUT | `/api/inventory/{id}` | Update inventory | Admin, Ops |
| GET | `/api/inventory/items` | List items | All |
| POST | `/api/inventory/items` | Create item | Admin, Ops |
| GET | `/api/inventory/locations` | List locations | All |
| POST | `/api/inventory/locations` | Create location | Admin, Ops |
| GET | `/api/inventory/transactions` | Transaction audit log | All |
| GET | `/api/work-orders` | List work orders | All |
| POST | `/api/work-orders` | Create work order | Admin |
| PATCH | `/api/work-orders/{id}` | Update WO status | Admin |
| GET | `/api/work-orders/{id}/shortages` | Shortage analysis | All |
| GET | `/api/transfers` | List transfers | All |
| POST | `/api/transfers` | Create transfer | Admin, Ops |
| PATCH | `/api/transfers/{id}/status` | Dispatch / Receive | Admin, Ops |
| GET | `/api/orders` | List orders | All |
| POST | `/api/orders` | Create order + reserve | Sales |
| PATCH | `/api/orders/{id}/cancel` | Cancel + release stock | Admin, Sales |

---

## Business Rules

### Inventory
- **Available Quantity** = Physical Quantity − Reserved Quantity
- Physical and reserved quantities cannot be negative (CHECK constraints)
- Reserved quantity cannot exceed physical quantity
- Duplicate transactions prevented via idempotency keys

### Work Orders
- Status lifecycle: **Assigned → In Progress → Completed**
- Material shortage calculated automatically based on available stock at WO location
- Cross-location stock availability shown for transfer suggestions

### Internal Transfers
- Status lifecycle: **Requested → Dispatched → Received**
- **On Dispatch**: Source inventory physical qty decreases immediately
- **Before Receipt**: Destination inventory does NOT increase
- **On Receipt**: Destination inventory physical qty increases
- **Duplicate receipt protection**: Same transfer cannot be received twice (status check + idempotency key)

### Customer Orders
- **Concurrent reservation protection**: `SELECT ... FOR UPDATE` row locking
- Two users cannot both succeed if combined reservation exceeds available stock
- **Atomic reservation**: All order lines succeed or all fail
- **Cancel**: Releases all reserved quantities back to available pool

---

## How to Test

### Run backend tests
```bash
cd backend
pip install -r requirements.txt
python -m pytest tests/ -v
```

### Test descriptions

| # | Test | File |
|---|------|------|
| 1 | Cannot reserve more than available inventory | `test_reservation.py` |
| 2 | Cannot transfer more than available inventory | `test_transfer_qty.py` |
| 3 | Destination stock increases only after transfer receipt | `test_transfer_receipt.py` |
| 4 | Same transfer cannot be received twice | `test_duplicate_receipt.py` |
| 5 | Unauthorized user cannot perform restricted operation | `test_authorization.py` |

---

## Demo Flow

1. **Login** as Admin → Create items, locations, inventory
2. **Work Order** → Create a work order, see material shortage
3. **Transfer** → Create internal transfer to resolve shortage
4. **Dispatch** → Source inventory decreases
5. **Receive** → Destination inventory increases
6. **Login** as Sales → Create customer order with stock reservation
7. **Verify** → Reserved quantity increases, available decreases
8. **Cancel** → Released stock returns to available pool

---

## Role-Based Access Control (RBAC)

| Capability | Admin | Operations | Sales |
|------------|-------|------------|-------|
| Create Work Orders | ✅ | ❌ | ❌ |
| Manage Inventory | ✅ | ✅ | ❌ |
| Manage Transfers | ✅ | ✅ | ❌ |
| Create Customer Orders | ❌ | ❌ | ✅ |
| Reserve Stock | ❌ | ❌ | ✅ |
| Cancel Orders | ✅ | ❌ | ✅ |
| View Everything | ✅ | ✅ | ✅ |

---

## Architecture Decisions

1. **Async SQLAlchemy** — Non-blocking DB operations for FastAPI's async model
2. **Row-level locking** — `SELECT FOR UPDATE` prevents race conditions in reservations
3. **Idempotency keys** — Prevents duplicate inventory transactions at the database level
4. **CHECK constraints** — Database enforces non-negative stock as a last line of defense
5. **Service layer** — Business logic separated from routes for testability
6. **Hybrid properties** — Available qty and shortage computed in real-time, not cached
