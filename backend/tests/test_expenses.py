"""Tests for Crop Expense & Season P&L Ledger (Slice A)."""


def _register_and_token(client, username: str, email: str, role: str = "farmer") -> str:
    r = client.post(
        "/auth/register",
        json={
            "username": username,
            "email": email,
            "password": "password123",
            "full_name": username.title(),
            "role": role,
        },
    )
    assert r.status_code == 201
    return r.json()["access_token"]


def test_expense_ledger_requires_auth(client):
    r = client.get("/expenses/cycles")
    assert r.status_code == 401


def test_crop_cycle_expenses_pnl_and_isolation(client):
    token_a = _register_and_token(client, "farmer_exp_a", "exp_a@example.com")
    token_b = _register_and_token(client, "farmer_exp_b", "exp_b@example.com")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # 1. Create a Kharif Soybean crop cycle (2 ha, 20 qtl/ha @ 4500/qtl => projected rev 180,000)
    r = client.post(
        "/expenses/cycles",
        json={
            "crop_name": "Soybean",
            "season": "Kharif",
            "year": 2026,
            "area_hectares": 2.0,
            "expected_yield_qtl_per_ha": 20.0,
            "expected_price_per_qtl": 4500.0,
        },
        headers=headers_a,
    )
    assert r.status_code == 201
    cycle_id = r.json()["id"]
    assert r.json()["projected_revenue_inr"] == 180000.0
    assert r.json()["expenses_provenance"] == "USER_PROVIDED"
    assert r.json()["calculations_provenance"] == "ESTIMATED"

    # 2. Log seed, fertilizer, labor expenses (6000 + 8000 + 6000 = 20000)
    for cat, amt, desc in [
        ("seed", 6000.0, "JS-335 certified seed bags"),
        ("fertilizer", 8000.0, "DAP & Urea basal"),
        ("labor", 6000.0, "Weeding & spraying labor"),
    ]:
        er = client.post(
            f"/expenses/cycles/{cycle_id}/entries",
            json={
                "category": cat,
                "description": desc,
                "amount_inr": amt,
                "expense_date": "2026-07-10",
            },
            headers=headers_a,
        )
        assert er.status_code == 201
        assert er.json()["provenance"] == "USER_PROVIDED"

    # 3. Verify detail & deterministic P&L math
    detail = client.get(f"/expenses/cycles/{cycle_id}", headers=headers_a)
    assert detail.status_code == 200
    d = detail.json()
    assert d["expense_count"] == 3
    assert d["total_expense_inr"] == 20000.0
    assert d["cost_per_hectare_inr"] == 10000.0
    assert d["net_profit_inr"] == 160000.0
    assert d["roi_percentage"] == 800.0
    assert d["break_even_price_per_qtl"] == 500.0
    assert d["category_breakdown"]["seed"] == 6000.0

    # 4. Cross-user isolation: Farmer B gets 403
    assert client.get(f"/expenses/cycles/{cycle_id}", headers=headers_b).status_code == 403
    assert (
        client.post(
            f"/expenses/cycles/{cycle_id}/entries",
            json={"category": "other", "description": "x", "amount_inr": 100, "expense_date": "2026-07-11"},
            headers=headers_b,
        ).status_code
        == 403
    )

    # 5. Record actual harvest revenue
    patch = client.patch(
        f"/expenses/cycles/{cycle_id}",
        json={"actual_yield_qtl": 36.0, "actual_revenue_inr": 162000.0, "status": "harvested"},
        headers=headers_a,
    )
    assert patch.status_code == 200
    assert patch.json()["effective_revenue_inr"] == 162000.0
    assert patch.json()["net_profit_inr"] == 142000.0
    assert patch.json()["status"] == "harvested"

    # 6. Delete one expense entry
    entry_id = d["expenses"][0]["id"]
    assert client.delete(f"/expenses/entries/{entry_id}", headers=headers_b).status_code == 403
    assert client.delete(f"/expenses/entries/{entry_id}", headers=headers_a).status_code == 204
