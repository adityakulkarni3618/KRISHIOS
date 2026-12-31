"""Tests for Personalized Scheme Matcher & Weather Alerts/Subscriptions (Slice E)."""
from datetime import datetime, timezone

from app.core.provenance import Provenance
from app.modules.weather.adapter import DailyForecast, WeatherAdvisoryResponse, weather_service


def test_scheme_eligibility_matcher_rules(client):
    # Jalna small farmer (1.2 ha) should match PoCRA (CHECK_VILLAGE_LIST) and Shet Tale (>= 0.60 ha)
    r1 = client.post(
        "/schemes/match",
        json={
            "district": "Jalna",
            "area_hectares": 1.2,
            "irrigation_source": "Rainfed",
            "crop": "Cotton",
            "has_land_record_7_12": True,
        },
    )
    assert r1.status_code == 200
    d1 = r1.json()
    assert d1["matching_provenance"] == "ESTIMATED"
    assert d1["catalog_provenance"] == "CURATED_REFERENCE"
    by_id1 = {item["scheme"]["id"]: item for item in d1["results"]}
    assert by_id1["SCH-POCRA"]["eligibility_status"] == "CHECK_VILLAGE_LIST"
    assert by_id1["SCH-SHET-TALE"]["eligibility_status"] == "LIKELY_ELIGIBLE"
    assert by_id1["SCH-PM-KISAN"]["eligibility_status"] == "LIKELY_ELIGIBLE"

    # Pune 0.4 ha farmer: outside PoCRA and below 0.60 ha Shet Tale threshold
    r2 = client.post(
        "/schemes/match",
        json={
            "district": "Pune",
            "area_hectares": 0.4,
            "has_land_record_7_12": True,
            "is_income_tax_payer": True,
        },
    )
    assert r2.status_code == 200
    by_id2 = {item["scheme"]["id"]: item for item in r2.json()["results"]}
    assert by_id2["SCH-POCRA"]["eligibility_status"] == "NOT_ELIGIBLE"
    assert by_id2["SCH-SHET-TALE"]["eligibility_status"] == "NOT_ELIGIBLE"
    assert by_id2["SCH-PM-KISAN"]["eligibility_status"] == "NOT_ELIGIBLE"


def test_weather_alerts_and_subscriptions(client, monkeypatch):
    def fake_advisory(latitude=None, longitude=None, district=None):
        return WeatherAdvisoryResponse(
            latitude=19.99,
            longitude=73.79,
            district=district or "Nashik",
            temperature=40.5,
            relative_humidity=84.0,
            precipitation=14.0,
            wind_speed=22.0,
            daily_forecast=[
                DailyForecast(date="2026-12-25", temp_max=41.0, temp_min=22.0, precipitation_sum=18.0, precipitation_probability=80.0)
            ],
            advisories=["High wind"],
            source="Open-Meteo",
            attribution="Open-Meteo CC BY 4.0",
            fetched_at=datetime.now(timezone.utc).isoformat(),
            provenance=Provenance.LIVE,
            is_available=True,
        )

    monkeypatch.setattr(weather_service, "get_weather_advisory", fake_advisory)

    r = client.get("/weather/alerts?district=Nashik&crop=Onion")
    assert r.status_code == 200
    data = r.json()
    assert data["provenance"] == "LIVE"
    codes = {a["alert_code"] for a in data["alerts"]}
    assert "HIGH_WIND_SPRAY_HOLD" in codes
    assert "HEAVY_RAIN_DRAINAGE" in codes
    assert "HEAT_STRESS_IRRIGATION" in codes

    # Register & subscribe
    reg = client.post(
        "/auth/register",
        json={"username": "alert_farmer", "email": "alert@example.com", "password": "password123", "role": "farmer"},
    )
    tok = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {tok}"}

    sub = client.post(
        "/weather/alert-subscriptions",
        json={"district": "Nashik", "crop_name": "Onion", "wind_threshold_kmh": 15.0},
        headers=headers,
    )
    assert sub.status_code == 201
    sub_id = sub.json()["id"]
    assert sub.json()["live_alerts"]["provenance"] == "LIVE"

    subs = client.get("/weather/alert-subscriptions", headers=headers)
    assert subs.status_code == 200
    assert len(subs.json()) == 1

    assert client.delete(f"/weather/alert-subscriptions/{sub_id}", headers=headers).status_code == 204
