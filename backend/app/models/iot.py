from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


def _now():
    return datetime.now(timezone.utc)


class IoTDevice(Base):
    __tablename__ = "iot_devices"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    farm_id: Mapped[int | None] = mapped_column(ForeignKey("farms.id"), nullable=True)
    device_uid: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    sensor_type: Mapped[str] = mapped_column(String(40), default="soil_moisture")  # soil_moisture | weather_station | pump_controller | water_tank
    district: Mapped[str] = mapped_column(String(80), default="Nashik")
    api_key_hash: Mapped[str] = mapped_column(String(128))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    readings: Mapped[list["IoTReading"]] = relationship(
        back_populates="device", cascade="all, delete-orphan"
    )


class IoTReading(Base):
    __tablename__ = "iot_readings"

    id: Mapped[int] = mapped_column(primary_key=True)
    device_id: Mapped[int] = mapped_column(ForeignKey("iot_devices.id"), index=True)
    soil_moisture_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    soil_temp_c: Mapped[float | None] = mapped_column(Float, nullable=True)
    ec_ds_m: Mapped[float | None] = mapped_column(Float, nullable=True)
    tank_level_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    pump_running: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    battery_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    provenance: Mapped[str] = mapped_column(String(20), default="USER_PROVIDED")
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    device: Mapped[IoTDevice] = relationship(back_populates="readings")
