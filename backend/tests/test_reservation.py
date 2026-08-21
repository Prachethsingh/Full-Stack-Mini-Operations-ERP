"""
Test 1: Cannot reserve more than available inventory.

Verifies that the system correctly prevents a customer order from
reserving more stock than what is physically available (physical - reserved).
"""

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_cannot_reserve_more_than_available(
    client: AsyncClient,
    sales_user,
    sample_item,
    sample_locations,
    inventory_at_loc_a,
):
    """
    Given: 100 units available at location A
    When: Sales user tries to reserve 150 units
    Then: Request is rejected with 400 status
    """
    user, token = sales_user
    loc_a, _ = sample_locations

    response = await client.post(
        "/api/orders",
        json={
            "customer_name": "Test Customer",
            "lines": [
                {
                    "item_id": str(sample_item.id),
                    "location_id": str(loc_a.id),
                    "quantity": 150,  # More than the 100 available
                }
            ],
        },
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    assert "available" in response.json()["detail"].lower() or "Cannot reserve" in response.json()["detail"]


@pytest.mark.asyncio
async def test_reservation_reduces_available_stock(
    client: AsyncClient,
    sales_user,
    sample_item,
    sample_locations,
    inventory_at_loc_a,
):
    """
    Given: 100 units available at location A
    When: Sales user reserves 60 units, then tries to reserve 50 more
    Then: Second reservation fails (only 40 remain available)
    """
    user, token = sales_user
    loc_a, _ = sample_locations

    # First reservation: 60 units — should succeed
    response1 = await client.post(
        "/api/orders",
        json={
            "customer_name": "Customer One",
            "lines": [
                {
                    "item_id": str(sample_item.id),
                    "location_id": str(loc_a.id),
                    "quantity": 60,
                }
            ],
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response1.status_code == 201

    # Second reservation: 50 units — should fail (only 40 available)
    response2 = await client.post(
        "/api/orders",
        json={
            "customer_name": "Customer Two",
            "lines": [
                {
                    "item_id": str(sample_item.id),
                    "location_id": str(loc_a.id),
                    "quantity": 50,
                }
            ],
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response2.status_code == 400


@pytest.mark.asyncio
async def test_reservation_exact_available_succeeds(
    client: AsyncClient,
    sales_user,
    sample_item,
    sample_locations,
    inventory_at_loc_a,
):
    """
    Given: 100 units available
    When: Sales user reserves exactly 100 units
    Then: Reservation succeeds
    """
    user, token = sales_user
    loc_a, _ = sample_locations

    response = await client.post(
        "/api/orders",
        json={
            "customer_name": "Exact Customer",
            "lines": [
                {
                    "item_id": str(sample_item.id),
                    "location_id": str(loc_a.id),
                    "quantity": 100,
                }
            ],
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 201
    data = response.json()
    assert data["status"] == "Confirmed"
    assert data["lines"][0]["reserved"] is True
