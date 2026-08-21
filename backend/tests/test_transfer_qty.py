"""
Test 2: Cannot transfer more than available inventory.

Verifies that dispatching an internal transfer fails when the
transfer quantity exceeds available stock at the source location.
"""

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_cannot_transfer_more_than_available(
    client: AsyncClient,
    ops_user,
    sample_item,
    sample_locations,
    inventory_at_loc_a,
):
    """
    Given: 100 units at location A
    When: Operations user creates a transfer for 150 units and dispatches it
    Then: Dispatch is rejected because only 100 are available
    """
    user, token = ops_user
    loc_a, loc_b = sample_locations

    # Create transfer request
    response = await client.post(
        "/api/transfers",
        json={
            "source_location_id": str(loc_a.id),
            "dest_location_id": str(loc_b.id),
            "item_id": str(sample_item.id),
            "quantity": 150,
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 201
    transfer_id = response.json()["id"]

    # Try to dispatch — should fail
    response = await client.patch(
        f"/api/transfers/{transfer_id}/status",
        json={"status": "Dispatched"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 400
    assert "available" in response.json()["detail"].lower() or "Insufficient" in response.json()["detail"]


@pytest.mark.asyncio
async def test_transfer_within_available_succeeds(
    client: AsyncClient,
    ops_user,
    sample_item,
    sample_locations,
    inventory_at_loc_a,
):
    """
    Given: 100 units at location A
    When: Operations dispatches transfer for 50 units
    Then: Transfer succeeds
    """
    user, token = ops_user
    loc_a, loc_b = sample_locations

    # Create transfer
    response = await client.post(
        "/api/transfers",
        json={
            "source_location_id": str(loc_a.id),
            "dest_location_id": str(loc_b.id),
            "item_id": str(sample_item.id),
            "quantity": 50,
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 201
    transfer_id = response.json()["id"]

    # Dispatch — should succeed
    response = await client.patch(
        f"/api/transfers/{transfer_id}/status",
        json={"status": "Dispatched"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    assert response.json()["status"] == "Dispatched"
