"""Tests for Multi-Mandi Price Comparison & Transport Net-Return Ranker (Slice C)."""


def test_mandi_compare_ranks_by_net_realization(client):
    r = client.get("/market/compare?commodity=Onion&origin_district=Nashik&quantity_quintals=20&transport_rate_per_100km=120")
    assert r.status_code == 200
    data = r.json()

    assert data["total_markets_compared"] >= 3
    assert data["price_provenance"] == "CURATED_REFERENCE"
    assert data["comparison_provenance"] == "ESTIMATED"
    assert data["best_market"] is not None

    items = data["comparisons"]
    # Strictly sorted descending by net_price_per_qtl
    net_prices = [item["net_price_per_qtl"] for item in items]
    assert net_prices == sorted(net_prices, reverse=True)

    # Lasalgaon (Nashik) should have low intra-district transport vs Pune/Solapur
    for item in items:
        assert item["net_price_per_qtl"] == round(item["modal_price"] - item["estimated_transport_cost_per_qtl"], 2)
        assert item["net_total_realization_inr"] == round(item["net_price_per_qtl"] * 20.0, 2)


def test_mandi_compare_unknown_commodity_returns_unavailable(client):
    r = client.get("/market/compare?commodity=DragonfruitXYZ&origin_district=Pune")
    assert r.status_code == 200
    data = r.json()
    assert data["total_markets_compared"] == 0
    assert data["price_provenance"] == "UNAVAILABLE"
