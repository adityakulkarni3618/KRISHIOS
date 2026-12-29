"""Local agricultural supply-demand matchmaker and demand forecasting."""
from typing import Literal

from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.geo import estimate_road_distance_km
from app.core.provenance import Provenance


class SupplyDemandMatchItem(BaseModel):
    listing_id: int
    demand_id: int
    commodity: str
    seller_name: str
    seller_role: str
    seller_district: str
    buyer_name: str
    buyer_type: str
    organization: str
    buyer_district: str
    distance_km: float | None = None
    ask_price_per_qtl: float
    buyer_max_price_per_qtl: float
    price_spread_inr: float
    matchable_quantity_qtl: float
    match_score_0_to_100: float = Field(ge=0, le=100)
    match_reasons: list[str]


class SupplyDemandMatchResponse(BaseModel):
    total_matches: int
    matches: list[SupplyDemandMatchItem]
    provenance: Provenance = Provenance.ESTIMATED
    methodology: str


class LocalDemandForecastResponse(BaseModel):
    commodity: str
    district: str
    open_listings_count: int
    open_demands_count: int
    active_supply_quintals: float
    active_demand_quintals: float
    supply_demand_gap_quintals: float
    market_signal: Literal["HIGH_DEMAND_SHORTAGE", "BALANCED", "SURPLUS_SUPPLY", "NO_ACTIVE_LISTINGS"]
    reference_apmc_modal_price_inr: float | None = None
    reference_apmc_provenance: Provenance
    supply_demand_provenance: Provenance = Provenance.USER_PROVIDED
    calculations_provenance: Provenance = Provenance.ESTIMATED
    projected_7d_demand_change_pct: float | None = None
    forecast_provenance: Provenance | None = None
    recommendation: str
    disclaimer: str


def match_supply_and_demand(
    lots: list,
    demands: list,
    commodity: str | None = None,
    district: str | None = None,
) -> SupplyDemandMatchResponse:
    """Pair open farmer/FPO produce lots with local buyer purchase demands."""
    c_filter = commodity.strip().lower() if commodity else None
    d_filter = district.strip().lower() if district else None

    matches: list[SupplyDemandMatchItem] = []
    for lot in lots:
        if lot.status == "sold":
            continue
        lot_comm = lot.commodity.lower()
        if c_filter and c_filter not in lot_comm:
            continue

        for dem in demands:
            if dem.status != "open":
                continue
            dem_comm = dem.commodity.lower()
            if c_filter and c_filter not in dem_comm:
                continue
            # Commodity name overlap (either direction substring)
            if not (lot_comm in dem_comm or dem_comm in lot_comm):
                continue

            if d_filter and (d_filter not in lot.district.lower() and d_filter not in dem.preferred_district.lower()):
                continue

            dist = estimate_road_distance_km(lot.district, dem.preferred_district)
            spread = round(float(dem.max_price_per_quintal) - float(lot.expected_price_per_quintal), 2)
            overlap_qty = round(min(float(lot.quantity_quintals), float(dem.quantity_needed_quintals)), 2)

            score = 40.0
            reasons: list[str] = [f"Commodity match ({lot.commodity})"]

            if spread >= 0:
                score += 25.0
                reasons.append(f"Buyer max price covers ask (+₹{spread}/qtl headroom)")
            elif spread >= -200:
                score += 10.0
                reasons.append(f"Close price range (₹{abs(spread)}/qtl gap negotiable)")

            if dist is not None:
                if dist <= 30.0:
                    score += 25.0
                    reasons.append(f"Hyperlocal match (~{dist} km)")
                elif dist <= 150.0:
                    score += 15.0
                    reasons.append(f"Regional match (~{dist} km)")
                else:
                    score += 5.0
                    reasons.append(f"Inter-district (~{dist} km)")

            if overlap_qty >= 20:
                score += 10.0
                reasons.append(f"{overlap_qty} qtl supply overlap")

            matches.append(
                SupplyDemandMatchItem(
                    listing_id=lot.id,
                    demand_id=dem.id,
                    commodity=lot.commodity,
                    seller_name=lot.seller_name,
                    seller_role=lot.seller_role,
                    seller_district=lot.district,
                    buyer_name=dem.buyer_name,
                    buyer_type=dem.buyer_type,
                    organization=dem.organization,
                    buyer_district=dem.preferred_district,
                    distance_km=dist,
                    ask_price_per_qtl=lot.expected_price_per_quintal,
                    buyer_max_price_per_qtl=dem.max_price_per_quintal,
                    price_spread_inr=spread,
                    matchable_quantity_qtl=overlap_qty,
                    match_score_0_to_100=min(100.0, round(score, 1)),
                    match_reasons=reasons,
                )
            )

    matches.sort(key=lambda m: m.match_score_0_to_100, reverse=True)
    return SupplyDemandMatchResponse(
        total_matches=len(matches),
        matches=matches,
        methodology="Deterministic scoring combining commodity match, buyer-seller price spread, and estimated road distance (Haversine * 1.25).",
    )


def compute_local_demand_forecast(
    commodity: str,
    district: str,
    lots: list,
    demands: list,
    reference_modal_price: float | None = None,
) -> LocalDemandForecastResponse:
    """Summarize live marketplace supply vs demand and optional DEMO_MODE demand trend."""
    c_low = commodity.strip().lower()
    d_low = district.strip().lower()

    matching_lots = [
        l for l in lots
        if l.status != "sold"
        and c_low in l.commodity.lower()
        and (not d_low or d_low == "all" or d_low in l.district.lower())
    ]
    matching_demands = [
        d for d in demands
        if d.status == "open"
        and c_low in d.commodity.lower()
        and (not d_low or d_low == "all" or d_low in d.preferred_district.lower())
    ]

    supply_qtl = round(sum(float(l.quantity_quintals) for l in matching_lots), 2)
    demand_qtl = round(sum(float(d.quantity_needed_quintals) for d in matching_demands), 2)
    gap = round(demand_qtl - supply_qtl, 2)

    if supply_qtl == 0 and demand_qtl == 0:
        signal: Literal["HIGH_DEMAND_SHORTAGE", "BALANCED", "SURPLUS_SUPPLY", "NO_ACTIVE_LISTINGS"] = "NO_ACTIVE_LISTINGS"
        rec = f"No open lots or buyer RFQs for {commodity} in {district} yet. Post a lot or RFQ to initiate matching."
    elif gap > max(10.0, supply_qtl * 0.2):
        signal = "HIGH_DEMAND_SHORTAGE"
        rec = f"Active buyer demand ({demand_qtl} qtl) exceeds listed local supply ({supply_qtl} qtl). Farmers/FPOs have strong pricing leverage."
    elif supply_qtl > max(10.0, demand_qtl * 1.3):
        signal = "SURPLUS_SUPPLY"
        rec = f"Listed supply ({supply_qtl} qtl) exceeds local open buyer RFQs ({demand_qtl} qtl). Consider neighboring districts or e-NWR storage."
    else:
        signal = "BALANCED"
        rec = f"Local supply ({supply_qtl} qtl) and buyer demand ({demand_qtl} qtl) are well balanced for direct deals."

    proj_pct: float | None = None
    forecast_prov: Provenance | None = None
    if settings.demo_mode:
        # Deterministic illustrative trend tied to current supply-demand imbalance (gated by DEMO_MODE)
        if demand_qtl > supply_qtl:
            proj_pct = 12.5
        elif supply_qtl > demand_qtl:
            proj_pct = -4.0
        else:
            proj_pct = 5.0
        forecast_prov = Provenance.SIMULATED

    return LocalDemandForecastResponse(
        commodity=commodity,
        district=district,
        open_listings_count=len(matching_lots),
        open_demands_count=len(matching_demands),
        active_supply_quintals=supply_qtl,
        active_demand_quintals=demand_qtl,
        supply_demand_gap_quintals=gap,
        market_signal=signal,
        reference_apmc_modal_price_inr=reference_modal_price,
        reference_apmc_provenance=Provenance.CURATED_REFERENCE if reference_modal_price is not None else Provenance.UNAVAILABLE,
        projected_7d_demand_change_pct=proj_pct,
        forecast_provenance=forecast_prov,
        recommendation=rec,
        disclaimer="Supply & demand quantities reflect live database entries; 7-day trend % is an illustrative DEMO_MODE indicator when enabled.",
    )
