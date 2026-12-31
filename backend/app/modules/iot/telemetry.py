"""IoT soil moisture, water-tank, and pump controller telemetry schemas & threshold logic."""
from datetime import datetime
import hashlib
import secrets
from typing import Literal

from pydantic import BaseModel, Field

from app.core.provenance import Provenance

SensorType = Literal["soil_moisture", "weather_station", "pump_controller", "water_tank"]


def hash_device_key(raw_key: str) -> str:
    return hashlib.sha256(raw_key.encode("utf-8")).hexdigest()


def generate_device_api_key() -> str:
    return f"krishi_dev_{secrets.token_hex(16)}"


class IoTDeviceCreate(BaseModel):
    farm_id: int | None = None
    device_uid: str = Field(min_length=3, max_length=80, pattern=r"^[a-zA-Z0-9_\-\.]+$")
    name: str = Field(min_length=2, max_length=120)
    sensor_type: SensorType = "soil_moisture"
    district: str = Field(default="Nashik", min_length=2, max_length=80)


class IoTReadingCreate(BaseModel):
    device_uid: str = Field(min_length=3, max_length=80)
    soil_moisture_pct: float | None = Field(default=None, ge=0.0, le=100.0)
    soil_temp_c: float | None = Field(default=None, ge=-10.0, le=70.0)
    ec_ds_m: float | None = Field(default=None, ge=0.0, le=20.0)
    tank_level_pct: float | None = Field(default=None, ge=0.0, le=100.0)
    pump_running: bool | None = None
    battery_pct: float | None = Field(default=None, ge=0.0, le=100.0)


class IoTReadingOut(BaseModel):
    id: int
    device_id: int
    soil_moisture_pct: float | None = None
    soil_temp_c: float | None = None
    ec_ds_m: float | None = None
    tank_level_pct: float | None = None
    pump_running: bool | None = None
    battery_pct: float | None = None
    provenance: Provenance
    recorded_at: datetime
    model_config = {"from_attributes": True}


class IoTAlertItem(BaseModel):
    code: str
    severity: Literal["CRITICAL", "WARNING", "WATCH", "SAFE"]
    message: str
    message_mr: str
    message_hi: str


class IoTDeviceOut(BaseModel):
    id: int
    user_id: int
    farm_id: int | None = None
    device_uid: str
    name: str
    sensor_type: str
    district: str
    is_active: bool
    created_at: datetime
    latest_reading: IoTReadingOut | None = None
    alerts: list[IoTAlertItem] = []
    alerts_provenance: Provenance = Provenance.ESTIMATED


class IoTDeviceProvisionedOut(IoTDeviceOut):
    device_api_key: str


class IoTDeviceReadingsResponse(BaseModel):
    device: IoTDeviceOut
    readings: list[IoTReadingOut]
    alerts: list[IoTAlertItem]
    readings_provenance: Provenance = Provenance.USER_PROVIDED
    alerts_provenance: Provenance = Provenance.ESTIMATED


def evaluate_iot_thresholds(reading: IoTReadingOut | None) -> list[IoTAlertItem]:
    """Evaluate soil moisture, EC salinity, tank reserve, and sensor battery thresholds."""
    if reading is None:
        return [
            IoTAlertItem(
                code="NO_TELEMETRY_YET",
                severity="WATCH",
                message="No sensor telemetry received yet. Post a reading using X-Device-Key.",
                message_mr="अद्याप सेन्सर डेटा प्राप्त झालेला नाही. X-Device-Key वापरून डेटा पाठवा.",
                message_hi="अभी तक सेंसर डेटा प्राप्त नहीं हुआ है। X-Device-Key से रीडिंग भेजें।",
            )
        ]

    alerts: list[IoTAlertItem] = []
    if reading.soil_moisture_pct is not None:
        if reading.soil_moisture_pct < 25.0:
            alerts.append(
                IoTAlertItem(
                    code="LOW_SOIL_MOISTURE",
                    severity="CRITICAL",
                    message=f"Soil moisture dropped to {reading.soil_moisture_pct}% (<25%). Start drip irrigation cycle.",
                    message_mr=f"मातीतील ओलावा {reading.soil_moisture_pct}% (<२५%) आहे. ठिबक सिंचन सुरू करा.",
                    message_hi=f"मिट्टी की नमी {reading.soil_moisture_pct}% (<25%) है। ड्रिप सिंचाई शुरू करें।",
                )
            )
        elif reading.soil_moisture_pct > 85.0:
            alerts.append(
                IoTAlertItem(
                    code="WATERLOGGING_RISK",
                    severity="WARNING",
                    message=f"Soil moisture saturated at {reading.soil_moisture_pct}% (>85%). Stop pump & check drainage.",
                    message_mr=f"मातीतील ओलावा {reading.soil_moisture_pct}% (>८५%) आहे. पंप बंद करा व निचरा तपासा.",
                    message_hi=f"मिट्टी की नमी {reading.soil_moisture_pct}% (>85%) है। पंप बंद करें।",
                )
            )

    if reading.ec_ds_m is not None and reading.ec_ds_m >= 2.0:
        alerts.append(
            IoTAlertItem(
                code="HIGH_ROOTZONE_SALINITY",
                severity="WARNING",
                message=f"Root-zone EC is {reading.ec_ds_m} dS/m (>=2.0). Flush drip lines and pause saline fertigation.",
                message_mr=f"क्षारता (EC) {reading.ec_ds_m} dS/m आहे. ठिबक फ्लश करा व रासायनिक खत थोपवा.",
                message_hi=f"मिट्टी की लवणता (EC) {reading.ec_ds_m} dS/m है। ड्रिप लाइन फ्लश करें।",
            )
        )

    if reading.tank_level_pct is not None and reading.tank_level_pct < 20.0:
        alerts.append(
            IoTAlertItem(
                code="LOW_TANK_RESERVE",
                severity="WARNING",
                message=f"Farm pond / storage tank reserve at {reading.tank_level_pct}% (<20%).",
                message_mr=f"शेततळे / टाकी पातळी {reading.tank_level_pct}% (<२०%) वर आली आहे.",
                message_hi=f"खेत तालाब / टैंक स्तर {reading.tank_level_pct}% (<20%) है।",
            )
        )

    if reading.battery_pct is not None and reading.battery_pct < 15.0:
        alerts.append(
            IoTAlertItem(
                code="LOW_SENSOR_BATTERY",
                severity="WATCH",
                message=f"Sensor node battery low ({reading.battery_pct}%). Inspect solar charger.",
                message_mr=f"सेन्सर बॅटरी कमी ({reading.battery_pct}%). सोलर पॅनेल तपासा.",
                message_hi=f"सेंसर बैटरी कम ({reading.battery_pct}%) है। सोलर चार्जर जांचें।",
            )
        )

    if not alerts:
        alerts.append(
            IoTAlertItem(
                code="IOT_PARAMETERS_OPTIMAL",
                severity="SAFE",
                message="Soil moisture, salinity, and tank levels are within optimal range.",
                message_mr="मातीचा ओलावा, क्षारता आणि पाण्याची पातळी योग्य मर्यादेत आहे.",
                message_hi="मिट्टी की नमी, लवणता और टैंक स्तर सामान्य सीमा में हैं।",
            )
        )
    return alerts
