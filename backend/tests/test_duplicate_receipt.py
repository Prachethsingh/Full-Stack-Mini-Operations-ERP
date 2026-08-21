"""
Test 4: Same transfer cannot be received twice.

Verifies duplicate receipt protection — once a transfer is marked
as 'Received', attempting to receive it again returns an error.
"""

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_duplicate_receipt_prevented(
    client: AsyncClient,
    ops_user,
    sample_item,
    sample_locations,
    inventory_at_loc_a,
):
    """
    Given: A dispatched transfer of 20 units
    When: Transfer is received once, then receipt is attempted again
    Then: Second receipt returns 409 Conflict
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
            "quantity": 20,
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 201
    transfer_id = response.json()["id"]

    # Dispatch
    response = await client.patch(
        f"/api/transfers/{transfer_id}/status",
        json={"status": "Dispatched"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200

    # First receipt — should succeed
    response = await client.patch(
        f"/api/transfers/{transfer_id}/status",
        json={"status": "Received"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    assert response.json()["status"] == "Received"

    # Second receipt — should fail with 409
    response = await client.patch(
        f"/api/transfers/{transfer_id}/status",
        json={"status": "Received"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 409
    assert "already been received" in response.json()["detail"].lower() or "duplicate" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_cannot_receive_without_dispatch(
    client: AsyncClient,
    ops_user,
    sample_item,
    sample_locations,
    inventory_at_loc_a,
):
    """
    Given: A transfer in 'Requested' status
    When: Attempting to receive without dispatching first
    Then: Returns 400 error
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
            "quantity": 10,
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 201
    transfer_id = response.json()["id"]

    # Try to receive without dispatching
    response = await client.patch(
        f"/api/transfers/{transfer_id}/status",
        json={"status": "Received"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 400
