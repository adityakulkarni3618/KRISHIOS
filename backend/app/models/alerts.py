from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


def _now():
    return datetime.now(timezone.utc)


class WeatherAlertSubscription(Base):
    __tablename__ = "weather_alert_subscriptions"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    farm_id: Mapped[int | None] = mapped_column(ForeignKey("farms.id"), nullable=True)
    district: Mapped[str] = mapped_column(String(80), index=True)
    crop_name: Mapped[str] = mapped_column(String(80), default="General")
    rain_threshold_mm: Mapped[float] = mapped_column(Float, default=10.0)
    heat_threshold_c: Mapped[float] = mapped_column(Float, default=38.0)
    wind_threshold_kmh: Mapped[float] = mapped_column(Float, default=15.0)
    humidity_fungal_pct: Mapped[float] = mapped_column(Float, default=80.0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
