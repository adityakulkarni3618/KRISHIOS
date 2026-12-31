"""Farm Analytics & Season Benchmarking Engine (T_analytics)."""
from pydantic import BaseModel

from app.core.provenance import Provenance


class SeasonBenchmarkItem(BaseModel):
    cycle_id: int
    crop_name: str
    season: str
    year: int
    area_hectares: float
    total_expense_inr: float
    cost_per_hectare_inr: float
    effective_revenue_inr: float
    net_profit_inr: float
    status: str


class FarmAnalyticsOverview(BaseModel):
    farms_count: int
    total_area_hectares: float
    soil_tests_count: int
    average_soil_ph: float | None = None
    active_alert_subscriptions: int
    crop_cycles_count: int
    total_season_expenses_inr: float
    total_season_revenue_inr: float
    net_farm_profit_inr: float
    top_expense_category: str | None = None
    expense_by_category: dict[str, float]
    marketplace_lots_count: int
    marketplace_orders_count: int
    marketplace_sales_revenue_inr: float
    estimated_middleman_fees_saved_inr: float
    season_benchmarks: list[SeasonBenchmarkItem]
    records_provenance: Provenance = Provenance.USER_PROVIDED
    analytics_provenance: Provenance = Provenance.ESTIMATED
    disclaimer: str


def compute_farm_analytics(
    farms: list,
    soil_tests: list,
    cycles: list,
    orders: list,
    lots: list,
    alert_subs_count: int,
    user_id: int,
) -> FarmAnalyticsOverview:
    total_area = round(sum(float(f.area_hectares) for f in farms), 2)
    ph_values = [float(st.ph) for st in soil_tests if st.ph is not None]
    avg_ph = round(sum(ph_values) / len(ph_values), 2) if ph_values else None

    cat_totals: dict[str, float] = {}
    total_exp = 0.0
    total_rev = 0.0
    benchmarks: list[SeasonBenchmarkItem] = []

    for c in cycles:
        c_exp = 0.0
        for e in c.expenses:
            amt = float(e.amount_inr)
            c_exp += amt
            cat_totals[e.category] = round(cat_totals.get(e.category, 0.0) + amt, 2)
        c_exp = round(c_exp, 2)
        total_exp += c_exp

        if c.actual_revenue_inr is not None:
            c_rev = float(c.actual_revenue_inr)
        elif c.actual_yield_qtl is not None:
            c_rev = float(c.actual_yield_qtl) * float(c.expected_price_per_qtl)
        else:
            c_rev = float(c.expected_yield_qtl_per_ha) * float(c.area_hectares) * float(c.expected_price_per_qtl)
        c_rev = round(c_rev, 2)
        total_rev += c_rev

        benchmarks.append(
            SeasonBenchmarkItem(
                cycle_id=c.id,
                crop_name=c.crop_name,
                season=c.season,
                year=c.year,
                area_hectares=c.area_hectares,
                total_expense_inr=c_exp,
                cost_per_hectare_inr=round(c_exp / c.area_hectares, 2) if c.area_hectares > 0 else 0.0,
                effective_revenue_inr=c_rev,
                net_profit_inr=round(c_rev - c_exp, 2),
                status=c.status,
            )
        )

    top_cat = max(cat_totals.items(), key=lambda kv: kv[1])[0] if cat_totals else None

    seller_orders = [o for o in orders if o.seller_user_id == user_id]
    mkt_sales = round(sum(float(o.quantity_quintals) * float(o.unit_price_per_quintal) for o in seller_orders), 2)
    fees_saved = round(mkt_sales * 0.06, 2)

    return FarmAnalyticsOverview(
        farms_count=len(farms),
        total_area_hectares=total_area,
        soil_tests_count=len(soil_tests),
        average_soil_ph=avg_ph,
        active_alert_subscriptions=alert_subs_count,
        crop_cycles_count=len(cycles),
        total_season_expenses_inr=round(total_exp, 2),
        total_season_revenue_inr=round(total_rev, 2),
        net_farm_profit_inr=round(total_rev - total_exp, 2),
        top_expense_category=top_cat,
        expense_by_category=cat_totals,
        marketplace_lots_count=len(lots),
        marketplace_orders_count=len(orders),
        marketplace_sales_revenue_inr=mkt_sales,
        estimated_middleman_fees_saved_inr=fees_saved,
        season_benchmarks=benchmarks,
        disclaimer="Computed directly from your persisted farm, soil, expense, and marketplace records; savings assume 6% typical mandi intermediary commission.",
    )
