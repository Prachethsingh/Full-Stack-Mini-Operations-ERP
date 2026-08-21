"""
Test 3: Destination stock increases only after transfer receipt.

Verifies that:
- After dispatch: source reduces, destination does NOT increase
- After receipt: destination increases
"""

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_dest_stock_increases_only_after_receipt(
    client: AsyncClient,
    ops_user,
    sample_item,
    sample_locations,
    inventory_at_loc_a,
):
    """
    Given: 100 units at location A, 0 at location B
    When: Transfer 30 units from A to B
    Then:
      - After dispatch: A has 70, B still has 0
      - After receipt: A has 70, B has 30
    """
    user, token = ops_user
    loc_a, loc_b = sample_locations

    # Check initial inventory
    inv_response = await client.get(
        "/api/inventory",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert inv_response.status_code == 200
    initial_inventory = inv_response.json()

    # Find loc_a inventory
    loc_a_inv = [i for i in initial_inventory if i["location_id"] == str(loc_a.id)]
    assert len(loc_a_inv) == 1
    assert loc_a_inv[0]["physical_qty"] == 100

    # Verify location B has no inventory for this item
    loc_b_inv = [i for i in initial_inventory if i["location_id"] == str(loc_b.id)]
    loc_b_item_inv = [i for i in loc_b_inv if i["item_id"] == str(sample_item.id)]
    assert len(loc_b_item_inv) == 0

    # Create transfer
    response = await client.post(
        "/api/transfers",
        json={
            "source_location_id": str(loc_a.id),
            "dest_location_id": str(loc_b.id),
            "item_id": str(sample_item.id),
            "quantity": 30,
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 201
    transfer_id = response.json()["id"]

    # Dispatch the transfer
    response = await client.patch(
        f"/api/transfers/{transfer_id}/status",
        json={"status": "Dispatched"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200

    # Check inventory after dispatch
    inv_response = await client.get(
        "/api/inventory",
        headers={"Authorization": f"Bearer {token}"},
    )
    after_dispatch = inv_response.json()

    # Source should be reduced
    loc_a_after = [i for i in after_dispatch if i["location_id"] == str(loc_a.id) and i["item_id"] == str(sample_item.id)]
    assert loc_a_after[0]["physical_qty"] == 70  # 100 - 30

    # Destination should NOT have increased yet
    loc_b_after = [i for i in after_dispatch if i["location_id"] == str(loc_b.id) and i["item_id"] == str(sample_item.id)]
    if loc_b_after:
        assert loc_b_after[0]["physical_qty"] == 0
    # else: no record exists, which also means 0

    # Receive the transfer
    response = await client.patch(
        f"/api/transfers/{transfer_id}/status",
        json={"status": "Received"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200

    # Check inventory after receipt
    inv_response = await client.get(
        "/api/inventory",
        headers={"Authorization": f"Bearer {token}"},
    )
    after_receipt = inv_response.json()

    # Destination should now have the stock
    loc_b_final = [i for i in after_receipt if i["location_id"] == str(loc_b.id) and i["item_id"] == str(sample_item.id)]
    assert len(loc_b_final) == 1
    assert loc_b_final[0]["physical_qty"] == 30

    # Source should still be 70
    loc_a_final = [i for i in after_receipt if i["location_id"] == str(loc_a.id) and i["item_id"] == str(sample_item.id)]
    assert loc_a_final[0]["physical_qty"] == 70
