"""Crop expense & season P&L ledger calculations."""
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.core.provenance import Provenance

ExpenseCategory = Literal[
    "seed",
    "fertilizer",
    "pesticide",
    "labor",
    "machinery",
    "irrigation",
    "other",
]

EXPENSE_CATEGORIES: tuple[str, ...] = (
    "seed",
    "fertilizer",
    "pesticide",
    "labor",
    "machinery",
    "irrigation",
    "other",
)


class CropCycleCreate(BaseModel):
    farm_id: int | None = None
    crop_name: str = Field(min_length=1, max_length=100)
    season: Literal["Kharif", "Rabi", "Summer", "Perennial"] = "Kharif"
    year: int = Field(default=2026, ge=2020, le=2050)
    area_hectares: float = Field(gt=0, le=10000)
    expected_yield_qtl_per_ha: float = Field(default=20.0, gt=0, le=2000)
    expected_price_per_qtl: float = Field(default=4000.0, gt=0, le=1000000)


class CropCycleHarvestUpdate(BaseModel):
    actual_yield_qtl: float | None = Field(default=None, ge=0)
    actual_revenue_inr: float | None = Field(default=None, ge=0)
    status: Literal["active", "harvested", "closed"] | None = None


class CropExpenseCreate(BaseModel):
    category: ExpenseCategory
    description: str = Field(default="", max_length=240)
    amount_inr: float = Field(gt=0, le=100000000)
    expense_date: date


class CropExpenseOut(BaseModel):
    id: int
    cycle_id: int
    category: str
    description: str
    amount_inr: float
    expense_date: date
    provenance: str
    created_at: datetime
    model_config = {"from_attributes": True}


class CropCycleSummary(BaseModel):
    id: int
    user_id: int
    farm_id: int | None = None
    crop_name: str
    season: str
    year: int
    area_hectares: float
    expected_yield_qtl_per_ha: float
    expected_price_per_qtl: float
    actual_yield_qtl: float | None = None
    actual_revenue_inr: float | None = None
    status: str
    expense_count: int
    category_breakdown: dict[str, float]
    total_expense_inr: float
    cost_per_hectare_inr: float
    projected_revenue_inr: float
    effective_revenue_inr: float
    net_profit_inr: float
    roi_percentage: float
    break_even_price_per_qtl: float
    expenses_provenance: Provenance = Provenance.USER_PROVIDED
    calculations_provenance: Provenance = Provenance.ESTIMATED
    created_at: datetime


class CropCycleDetail(CropCycleSummary):
    expenses: list[CropExpenseOut]


def summarize_crop_cycle(cycle, expenses: list) -> CropCycleSummary:
    """Aggregate user-logged expenses and compute deterministic P&L metrics."""
    breakdown: dict[str, float] = {cat: 0.0 for cat in EXPENSE_CATEGORIES}
    for exp in expenses:
        cat = exp.category if exp.category in breakdown else "other"
        breakdown[cat] = round(breakdown[cat] + float(exp.amount_inr), 2)

    total_expense = round(sum(breakdown.values()), 2)
    cost_per_ha = round(total_expense / cycle.area_hectares, 2) if cycle.area_hectares > 0 else 0.0
    expected_total_yield = round(cycle.expected_yield_qtl_per_ha * cycle.area_hectares, 2)
    projected_revenue = round(expected_total_yield * cycle.expected_price_per_qtl, 2)

    if cycle.actual_revenue_inr is not None:
        effective_revenue = round(float(cycle.actual_revenue_inr), 2)
    elif cycle.actual_yield_qtl is not None:
        effective_revenue = round(float(cycle.actual_yield_qtl) * cycle.expected_price_per_qtl, 2)
    else:
        effective_revenue = projected_revenue

    net_profit = round(effective_revenue - total_expense, 2)
    roi_pct = round((net_profit / total_expense) * 100.0, 2) if total_expense > 0 else 0.0

    denom_yield = (
        float(cycle.actual_yield_qtl)
        if cycle.actual_yield_qtl is not None and cycle.actual_yield_qtl > 0
        else expected_total_yield
    )
    break_even_price = round(total_expense / denom_yield, 2) if denom_yield > 0 else 0.0

    return CropCycleSummary(
        id=cycle.id,
        user_id=cycle.user_id,
        farm_id=cycle.farm_id,
        crop_name=cycle.crop_name,
        season=cycle.season,
        year=cycle.year,
        area_hectares=cycle.area_hectares,
        expected_yield_qtl_per_ha=cycle.expected_yield_qtl_per_ha,
        expected_price_per_qtl=cycle.expected_price_per_qtl,
        actual_yield_qtl=cycle.actual_yield_qtl,
        actual_revenue_inr=cycle.actual_revenue_inr,
        status=cycle.status,
        expense_count=len(expenses),
        category_breakdown=breakdown,
        total_expense_inr=total_expense,
        cost_per_hectare_inr=cost_per_ha,
        projected_revenue_inr=projected_revenue,
        effective_revenue_inr=effective_revenue,
        net_profit_inr=net_profit,
        roi_percentage=roi_pct,
        break_even_price_per_qtl=break_even_price,
        created_at=cycle.created_at,
    )
