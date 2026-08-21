"""
Test 5: Unauthorized user cannot perform restricted operations.

Verifies RBAC enforcement:
- Sales cannot create work orders (admin only)
- Operations cannot create customer orders (sales only)
- Unauthenticated requests are rejected
"""

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_sales_cannot_create_work_order(
    client: AsyncClient,
    sales_user,
    sample_item,
    sample_locations,
):
    """Sales role should be forbidden from creating work orders."""
    user, token = sales_user
    loc_a, _ = sample_locations

    response = await client.post(
        "/api/work-orders",
        json={
            "location_id": str(loc_a.id),
            "item_id": str(sample_item.id),
            "required_qty": 10,
            "assigned_user_id": str(user.id),
            "materials": [],
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_ops_cannot_create_customer_order(
    client: AsyncClient,
    ops_user,
    sample_item,
    sample_locations,
    inventory_at_loc_a,
):
    """Operations role should be forbidden from creating customer orders."""
    user, token = ops_user
    loc_a, _ = sample_locations

    response = await client.post(
        "/api/orders",
        json={
            "customer_name": "Should Fail",
            "lines": [
                {
                    "item_id": str(sample_item.id),
                    "location_id": str(loc_a.id),
                    "quantity": 10,
                }
            ],
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_unauthenticated_request_rejected(client: AsyncClient):
    """Requests without a valid token should be rejected."""
    response = await client.get("/api/inventory")
    assert response.status_code in (401, 403)


@pytest.mark.asyncio
async def test_invalid_token_rejected(client: AsyncClient):
    """Requests with an invalid token should be rejected."""
    response = await client.get(
        "/api/inventory",
        headers={"Authorization": "Bearer invalid-token-xyz"},
    )
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_sales_cannot_manage_transfers(
    client: AsyncClient,
    sales_user,
    sample_item,
    sample_locations,
):
    """Sales role should be forbidden from creating transfers."""
    user, token = sales_user
    loc_a, loc_b = sample_locations

    response = await client.post(
        "/api/transfers",
        json={
            "source_location_id": str(loc_a.id),
            "dest_location_id": str(loc_b.id),
            "item_id": str(sample_item.id),
            "quantity": 10,
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 403
