from datetime import datetime, timezone

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


def _now():
    return datetime.now(timezone.utc)


class InputPoolRequest(Base):
    __tablename__ = "input_pool_requests"

    id: Mapped[int] = mapped_column(primary_key=True)
    creator_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    fpo_or_organizer_name: Mapped[str] = mapped_column(String(120))
    district: Mapped[str] = mapped_column(String(80), index=True)
    input_type: Mapped[str] = mapped_column(String(40))  # seed | fertilizer | bio_input | drip_kit
    item_name: Mapped[str] = mapped_column(String(140))
    unit_label: Mapped[str] = mapped_column(String(40), default="50kg Bag")
    target_quantity_units: Mapped[float] = mapped_column(Float)
    committed_units: Mapped[float] = mapped_column(Float, default=0.0)
    retail_price_per_unit_inr: Mapped[float] = mapped_column(Float)
    pooled_target_price_inr: Mapped[float] = mapped_column(Float)
    status: Mapped[str] = mapped_column(String(20), default="open")  # open | locked | fulfilled
    provenance: Mapped[str] = mapped_column(String(20), default="USER_PROVIDED")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class InputPoolContribution(Base):
    __tablename__ = "input_pool_contributions"

    id: Mapped[int] = mapped_column(primary_key=True)
    pool_id: Mapped[int] = mapped_column(ForeignKey("input_pool_requests.id"), index=True)
    farmer_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    farmer_name: Mapped[str] = mapped_column(String(120))
    units_pledged: Mapped[float] = mapped_column(Float)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
