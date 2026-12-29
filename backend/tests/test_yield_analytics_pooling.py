"""Tests for Yield Prediction (H_yield), Farm Analytics (T_analytics), Input Pooling, Crop Calendar & Cold Storage."""


def _register(client, username: str, email: str, role: str) -> str:
    r = client.post(
        "/auth/register",
        json={
            "username": username,
            "email": email,
            "password": "password123",
            "full_name": f"{username} Org",
            "role": role,
        },
    )
    assert r.status_code == 201
    return r.json()["access_token"]


def test_yield_estimation_and_crop_calendar(client):
    yr = client.post(
        "/yield/estimate",
        json={
            "crop": "Onion",
            "area_hectares": 2.0,
            "irrigation_type": "drip",
            "soil_ph": 6.8,
            "organic_carbon_pct": 0.72,
            "seasonal_rainfall_adequacy": "normal",
        },
    )
    assert yr.status_code == 200
    data = yr.json()
    assert data["provenance"] == "ESTIMATED"
    assert data["estimated_yield_qtl_per_ha"] > data["benchmark_potential_qtl_per_ha"]
    assert data["estimated_total_quintals"] == round(data["estimated_yield_qtl_per_ha"] * 2.0, 2)
    assert len(data["harvest_readiness_checklist"]) >= 3

    cal = client.get("/crops/calendar?crop=Onion&sowing_date=2026-06-20")
    assert cal.status_code == 200
    cdata = cal.json()
    assert cdata["provenance"] == "ESTIMATED"
    assert cdata["duration_days"] == 120
    assert len(cdata["stages"]) == 5


def test_farm_analytics_overview(client):
    tok = _register(client, "ana_farmer", "ana@example.com", "farmer")
    headers = {"Authorization": f"Bearer {tok}"}

    # Create cycle + expense
    cyc = client.post(
        "/expenses/cycles",
        json={"crop_name": "Soybean", "season": "Kharif", "area_hectares": 2.0, "expected_yield_qtl_per_ha": 20.0, "expected_price_per_qtl": 4500.0},
        headers=headers,
    ).json()
    client.post(
        f"/expenses/cycles/{cyc['id']}/entries",
        json={"category": "seed", "description": "JS-335", "amount_inr": 6000.0, "expense_date": "2026-07-01"},
        headers=headers,
    )

    ana = client.get("/analytics/overview", headers=headers)
    assert ana.status_code == 200
    ad = ana.json()
    assert ad["crop_cycles_count"] == 1
    assert ad["total_season_expenses_inr"] == 6000.0
    assert ad["top_expense_category"] == "seed"
    assert ad["records_provenance"] == "USER_PROVIDED"
    assert ad["analytics_provenance"] == "ESTIMATED"


def test_cooperative_input_pooling_and_cold_storage(client):
    fpo_tok = _register(client, "pool_fpo", "pool_fpo@example.com", "fpo")
    farmer_tok = _register(client, "pool_farmer", "pool_f@example.com", "farmer")

    pool = client.post(
        "/operations/input-pools",
        json={
            "district": "Nashik",
            "input_type": "fertilizer",
            "item_name": "DAP 18:46:0",
            "unit_label": "50kg Bag",
            "target_quantity_units": 100.0,
            "retail_price_per_unit_inr": 1350.0,
            "pooled_target_price_inr": 1215.0,
        },
        headers={"Authorization": f"Bearer {fpo_tok}"},
    )
    assert pool.status_code == 201
    pdata = pool.json()
    assert pdata["estimated_savings_pct"] == 10.0
    assert pdata["status"] == "open"

    joined = client.post(
        f"/operations/input-pools/{pdata['id']}/join",
        json={"units_pledged": 100.0},
        headers={"Authorization": f"Bearer {farmer_tok}"},
    )
    assert joined.status_code == 200
    assert joined.json()["committed_units"] == 100.0
    assert joined.json()["status"] == "locked"

    cs = client.get("/postharvest/cold-storages?district=Nashik")
    assert cs.status_code == 200
    assert len(cs.json()) >= 1
    assert cs.json()[0]["provenance"] == "CURATED_REFERENCE"

    labs = client.get("/postharvest/soil-labs?district=Nashik")
    assert labs.status_code == 200
    assert len(labs.json()) >= 1
