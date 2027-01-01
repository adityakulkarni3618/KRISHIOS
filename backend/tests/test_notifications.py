"""Tests for the unified /notifications/inbox endpoint and DB health probe."""
from unittest.mock import patch

from app.core.provenance import Provenance
from app.modules.weather.adapter import DailyForecastItem, WeatherAdvisoryResponse


def _mock_hot_rainy_weather():
    return WeatherAdvisoryResponse(
        district="Nashik",
        latitude=20.0,
        longitude=73.78,
        temperature=39.5,
        relative_humidity=86.0,
        precipitation=18.0,
        wind_speed=22.0,
        daily_forecast=[
            DailyForecastItem(
                date="2027-01-02",
                temp_max=39.5,
                temp_min=24.0,
                precipitation_sum=30.0,
                precipitation_probability=85,
            )
        ],
        advisories=["Heavy rain and high wind expected"],
        source="Open-Meteo",
        fetched_at="2027-01-01T06:00:00Z",
        provenance=Provenance.LIVE,
        is_available=True,
    )


def test_health_includes_db_probe(client):
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["db"] == "ok"


def test_anonymous_inbox_returns_weather_alerts(client):
    with patch("app.modules.notifications.inbox.weather_service.get_weather_advisory", return_value=_mock_hot_rainy_weather()):
        r = client.get("/notifications/inbox?district=Nashik")
    assert r.status_code == 200
    data = r.json()
    assert data["district"] == "Nashik"
    assert data["critical_count"] >= 1
    assert any(item["category"] == "weather" for item in data["items"])


def test_authenticated_inbox_combines_iot_and_bazaar(client):
    reg = client.post(
        "/auth/register",
        json={"username": "inbox_farmer", "email": "inbox@example.com", "password": "password123", "role": "farmer"},
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Register IoT node and push critical low-moisture reading
    dev = client.post(
        "/iot/devices",
        json={"device_uid": "INBOX-NODE-1", "name": "Vineyard Drip", "sensor_type": "soil_moisture", "district": "Nashik"},
        headers=headers,
    )
    assert dev.status_code == 201
    reading = client.post(
        "/iot/readings",
        json={"device_uid": "INBOX-NODE-1", "soil_moisture_pct": 16.0, "ec_ds_m": 1.2, "pump_running": False},
        headers=headers,
    )
    assert reading.status_code == 201

    # Create a produce lot + inquiry from a buyer
    lot = client.post(
        "/market-linkage/lots",
        json={
            "commodity": "Onion",
            "variety": "Garva",
            "quantity_quintals": 20,
            "expected_price_per_quintal": 2200,
            "district": "Nashik",
            "contact_phone": "9876543210",
        },
        headers=headers,
    )
    assert lot.status_code == 201
    lot_id = lot.json()["id"]

    buyer_reg = client.post(
        "/auth/register",
        json={"username": "inbox_buyer", "email": "buyer_inbox@example.com", "password": "password123", "role": "buyer"},
    )
    buyer_headers = {"Authorization": f"Bearer {buyer_reg.json()['access_token']}"}
    inq = client.post(
        "/market-linkage/inquiries",
        json={
            "listing_id": lot_id,
            "offered_price_per_quintal": 2150,
            "quantity_quintals": 15,
            "message": "Can pick up tomorrow",
            "contact_phone": "9822001122",
        },
        headers=buyer_headers,
    )
    assert inq.status_code == 201

    with patch("app.modules.notifications.inbox.weather_service.get_weather_advisory", return_value=_mock_hot_rainy_weather()):
        inbox_res = client.get("/notifications/inbox?district=Nashik", headers=headers)
    assert inbox_res.status_code == 200
    inbox = inbox_res.json()
    categories = {item["category"] for item in inbox["items"]}
    assert "weather" in categories
    assert "iot" in categories
    assert "marketplace" in categories
