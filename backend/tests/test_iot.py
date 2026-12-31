"""Tests for IoT Hardware Sensor & Pump Telemetry Ingestion (V_iot_hardware)."""


def _register(client, username: str, email: str, role: str = "farmer") -> str:
    r = client.post(
        "/auth/register",
        json={"username": username, "email": email, "password": "password123", "role": role},
    )
    assert r.status_code == 201
    return r.json()["access_token"]


def test_iot_device_registration_ingestion_and_thresholds(client):
    tok_a = _register(client, "iot_farmer_a", "iot_a@example.com")
    tok_b = _register(client, "iot_farmer_b", "iot_b@example.com")
    h_a = {"Authorization": f"Bearer {tok_a}"}
    h_b = {"Authorization": f"Bearer {tok_b}"}

    # 1. Register soil moisture node
    reg = client.post(
        "/iot/devices",
        json={
            "device_uid": "NSK-DRIP-NODE-01",
            "name": "Niphad Onion Drip Moisture Node",
            "sensor_type": "soil_moisture",
            "district": "Nashik",
        },
        headers=h_a,
    )
    assert reg.status_code == 201
    dev = reg.json()
    dev_id = dev["id"]
    api_key = dev["device_api_key"]
    assert api_key.startswith("krishi_dev_")
    assert dev["alerts"][0]["code"] == "NO_TELEMETRY_YET"

    # 2. Unauthenticated reading rejected
    unauth = client.post(
        "/iot/readings",
        json={"device_uid": "NSK-DRIP-NODE-01", "soil_moisture_pct": 18.0},
    )
    assert unauth.status_code == 401

    # 3. Device ingests reading via X-Device-Key (low moisture + high EC + low battery)
    ing = client.post(
        "/iot/readings",
        json={
            "device_uid": "NSK-DRIP-NODE-01",
            "soil_moisture_pct": 18.5,
            "soil_temp_c": 29.4,
            "ec_ds_m": 2.4,
            "tank_level_pct": 15.0,
            "pump_running": False,
            "battery_pct": 12.0,
        },
        headers={"X-Device-Key": api_key},
    )
    assert ing.status_code == 201
    assert ing.json()["provenance"] == "USER_PROVIDED"

    # 4. Owner reads device telemetry & evaluated threshold alerts
    hist = client.get(f"/iot/devices/{dev_id}/readings", headers=h_a)
    assert hist.status_code == 200
    hdata = hist.json()
    assert len(hdata["readings"]) == 1
    codes = {a["code"] for a in hdata["alerts"]}
    assert "LOW_SOIL_MOISTURE" in codes
    assert "HIGH_ROOTZONE_SALINITY" in codes
    assert "LOW_TANK_RESERVE" in codes
    assert "LOW_SENSOR_BATTERY" in codes

    # 5. Cross-user isolation
    assert client.get(f"/iot/devices/{dev_id}/readings", headers=h_b).status_code == 403


def test_mapping_classifies_iot_hardware_as_tested(client):
    r = client.post(
        "/mapping/classify",
        json={"title": "Automated drip pump controller with LoRa MQTT soil moisture hardware sensor"},
    ).json()
    assert "V_iot_hardware" in r["relevant_modules"]
    assert r["module_coverage"]["V_iot_hardware"] == "TESTED"
    assert "V_iot_hardware" not in r["missing_capabilities"]
