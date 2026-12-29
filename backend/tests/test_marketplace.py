"""Tests for Farmer, FPO & Buyer Marketplace, Messaging, Orders, Invoices & Matching."""


def _register(client, username: str, email: str, role: str) -> str:
    r = client.post(
        "/auth/register",
        json={
            "username": username,
            "email": email,
            "password": "password123",
            "full_name": f"{username} Name",
            "role": role,
        },
    )
    assert r.status_code == 201
    return r.json()["access_token"]


def test_farmer_fpo_buyer_marketplace_workflow(client):
    farmer_tok = _register(client, "mkt_farmer", "mkt_f@example.com", "farmer")
    buyer_tok = _register(client, "mkt_buyer", "mkt_b@example.com", "buyer")
    fpo_tok = _register(client, "mkt_fpo", "mkt_fpo@example.com", "fpo")

    h_farmer = {"Authorization": f"Bearer {farmer_tok}"}
    h_buyer = {"Authorization": f"Bearer {buyer_tok}"}
    h_fpo = {"Authorization": f"Bearer {fpo_tok}"}

    # 1. Role enforcement: buyer cannot create a farmer sell lot
    bad_lot = client.post(
        "/market-linkage/lots",
        json={
            "commodity": "Red Onion",
            "quantity_quintals": 50,
            "expected_price_per_quintal": 2300,
            "district": "Nashik",
            "contact_phone": "9823001122",
        },
        headers=h_buyer,
    )
    assert bad_lot.status_code == 403

    # 2. Farmer creates a produce lot
    lot_resp = client.post(
        "/market-linkage/lots",
        json={
            "commodity": "Red Onion",
            "variety": "Bhima Super",
            "quantity_quintals": 80,
            "expected_price_per_quintal": 2350,
            "quality_grade": "Grade A",
            "district": "Nashik",
            "taluka": "Niphad",
            "village": "Pimpalgaon",
            "contact_phone": "9823001122",
        },
        headers=h_farmer,
    )
    assert lot_resp.status_code == 201
    lot = lot_resp.json()
    assert lot["provenance"] == "USER_PROVIDED"
    assert lot["seller_role"] == "farmer"

    # 3. Farmer cannot create a buyer demand RFQ; buyer (hotel) can
    bad_demand = client.post(
        "/market-linkage/demands",
        json={
            "buyer_type": "hotel",
            "organization": "Test Hotel",
            "commodity": "Red Onion",
            "quantity_needed_quintals": 100,
            "max_price_per_quintal": 2500,
            "preferred_district": "Nashik",
            "contact_phone": "9823009988",
        },
        headers=h_farmer,
    )
    assert bad_demand.status_code == 403

    demand_resp = client.post(
        "/market-linkage/demands",
        json={
            "buyer_type": "hotel",
            "organization": "Sahyadri Hospitality Group",
            "commodity": "Red Onion",
            "quantity_needed_quintals": 60,
            "max_price_per_quintal": 2500,
            "preferred_district": "Nashik",
            "contact_phone": "9823009988",
        },
        headers=h_buyer,
    )
    assert demand_resp.status_code == 201
    demand = demand_resp.json()
    assert demand["provenance"] == "USER_PROVIDED"
    assert demand["buyer_type"] == "hotel"

    # 4. Local Supply-Demand Matchmaker & Demand Forecast
    matches = client.get("/market-linkage/matches?commodity=Onion&district=Nashik").json()
    assert matches["total_matches"] == 1
    assert matches["matches"][0]["listing_id"] == lot["id"]
    assert matches["matches"][0]["demand_id"] == demand["id"]
    assert matches["matches"][0]["price_spread_inr"] == 150.0
    assert matches["provenance"] == "ESTIMATED"

    forecast = client.get("/market-linkage/demand-forecast?commodity=Red Onion&district=Nashik").json()
    assert forecast["active_supply_quintals"] == 80.0
    assert forecast["active_demand_quintals"] == 60.0
    assert forecast["supply_demand_gap_quintals"] == -20.0
    assert forecast["supply_demand_provenance"] == "USER_PROVIDED"

    # 5. Buyer inquires on farmer's lot; exchange messages; farmer accepts
    inq_resp = client.post(
        "/market-linkage/inquiries",
        json={
            "listing_id": lot["id"],
            "offered_price_per_quintal": 2300,
            "quantity_quintals": 60,
            "message": "Can pick up tomorrow morning from Niphad.",
            "contact_phone": "9823009988",
        },
        headers=h_buyer,
    )
    assert inq_resp.status_code == 201
    inq_id = inq_resp.json()["id"]

    # Threaded chat: buyer sends message, farmer replies, outsider FPO gets 403
    assert (
        client.post(
            f"/market-linkage/inquiries/{inq_id}/messages",
            json={"body": "Please confirm 50kg mesh bags."},
            headers=h_buyer,
        ).status_code
        == 201
    )
    assert (
        client.post(
            f"/market-linkage/inquiries/{inq_id}/messages",
            json={"body": "Confirmed, packed in 50kg red mesh bags."},
            headers=h_farmer,
        ).status_code
        == 201
    )
    assert (
        client.get(f"/market-linkage/inquiries/{inq_id}/messages", headers=h_fpo).status_code
        == 403
    )
    thread = client.get(f"/market-linkage/inquiries/{inq_id}/messages", headers=h_buyer).json()
    assert len(thread) == 2

    # FPO cannot accept an inquiry on farmer's lot
    assert (
        client.patch(
            f"/market-linkage/inquiries/{inq_id}",
            json={"status": "accepted"},
            headers=h_fpo,
        ).status_code
        == 403
    )

    accept_resp = client.patch(
        f"/market-linkage/inquiries/{inq_id}",
        json={"status": "accepted"},
        headers=h_farmer,
    )
    assert accept_resp.status_code == 200
    assert accept_resp.json()["status"] == "accepted"

    # 6. Create Order from accepted inquiry, track delivery, generate digital invoice
    order_resp = client.post(
        "/market-linkage/orders",
        json={
            "inquiry_id": inq_id,
            "buyer_type": "hotel",
            "transport_fee_inr": 1500.0,
            "delivery_district": "Nashik",
            "delivery_address": "College Road Kitchen Hub, Nashik",
        },
        headers=h_buyer,
    )
    assert order_resp.status_code == 201
    order = order_resp.json()
    assert order["order_number"].startswith("ORD-")
    assert order["invoice_number"].startswith("INV-")
    assert order["total_amount_inr"] == 60 * 2300.0 + 1500.0
    assert order["tracking_status"] == "confirmed"

    # Outsider FPO cannot track or view invoice
    assert client.get(f"/market-linkage/orders/{order['id']}/invoice", headers=h_fpo).status_code == 403

    # Farmer updates tracking to dispatched -> delivered
    trk = client.patch(
        f"/market-linkage/orders/{order['id']}/tracking",
        json={"tracking_status": "dispatched", "tracking_notes": "Pickup tempo MH-15-AB-1234 left Niphad."},
        headers=h_farmer,
    )
    assert trk.status_code == 200
    assert trk.json()["tracking_status"] == "dispatched"

    # Digital Invoice check
    inv = client.get(f"/market-linkage/orders/{order['id']}/invoice", headers=h_buyer).json()
    assert inv["invoice_number"] == order["invoice_number"]
    assert inv["subtotal_inr"] == 138000.0
    assert inv["transport_fee_inr"] == 1500.0
    assert inv["total_payable_inr"] == 139500.0
    assert inv["gst_rate_pct"] == 0.0
    assert inv["estimated_middleman_commission_saved_inr"] == 8280.0
    assert inv["provenance"] == "USER_PROVIDED"
    assert inv["calculations_provenance"] == "ESTIMATED"
