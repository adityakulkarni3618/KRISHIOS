from datetime import date, datetime, timezone

from sqlalchemy import Date, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


def _now():
    return datetime.now(timezone.utc)


class CropCycle(Base):
    __tablename__ = "crop_cycles"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    farm_id: Mapped[int | None] = mapped_column(ForeignKey("farms.id"), nullable=True)
    crop_name: Mapped[str] = mapped_column(String(100))
    season: Mapped[str] = mapped_column(String(30), default="Kharif")  # Kharif | Rabi | Summer | Perennial
    year: Mapped[int] = mapped_column(Integer, default=2026)
    area_hectares: Mapped[float] = mapped_column(Float, default=1.0)
    expected_yield_qtl_per_ha: Mapped[float] = mapped_column(Float, default=20.0)
    expected_price_per_qtl: Mapped[float] = mapped_column(Float, default=4000.0)
    actual_yield_qtl: Mapped[float | None] = mapped_column(Float, nullable=True)
    actual_revenue_inr: Mapped[float | None] = mapped_column(Float, nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="active")  # active | harvested | closed
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    expenses: Mapped[list["CropExpense"]] = relationship(
        back_populates="cycle", cascade="all, delete-orphan"
    )


class CropExpense(Base):
    __tablename__ = "crop_expenses"

    id: Mapped[int] = mapped_column(primary_key=True)
    cycle_id: Mapped[int] = mapped_column(ForeignKey("crop_cycles.id"), index=True)
    category: Mapped[str] = mapped_column(String(30))  # seed | fertilizer | pesticide | labor | machinery | irrigation | other
    description: Mapped[str] = mapped_column(String(240), default="")
    amount_inr: Mapped[float] = mapped_column(Float)
    expense_date: Mapped[date] = mapped_column(Date)
    provenance: Mapped[str] = mapped_column(String(20), default="USER_PROVIDED")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    cycle: Mapped[CropCycle] = relationship(back_populates="expenses")
