from datetime import date, datetime, timezone
import time

import httpx
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.geo import estimate_road_distance_km
from app.core.provenance import Provenance


class MandiPriceRecord(BaseModel):
    id: str
    commodity: str
    district: str
    market: str
    variety: str
    min_price: float = Field(description="Minimum price in INR per quintal")
    modal_price: float = Field(description="Modal (most common) price in INR per quintal")
    max_price: float = Field(description="Maximum price in INR per quintal")
    arrival_quantity_quintals: float | None = None
    price_date: str
    as_of: str = "2026-10-19"
    provenance: Provenance = Provenance.CURATED_REFERENCE
    source: str
    attribution: str


class MarketQueryResponse(BaseModel):
    query_commodity: str | None = None
    query_district: str | None = None
    total_records: int
    records: list[MandiPriceRecord]
    as_of: str = "2026-10-19"
    sample_notice: str = "Sample reference rates, reference date shown, not live."
    provenance: Provenance = Provenance.CURATED_REFERENCE
    source: str
    attribution: str
    notes: list[str] = []


class MandiComparisonItem(BaseModel):
    rank: int
    id: str
    commodity: str
    district: str
    market: str
    variety: str
    min_price: float
    modal_price: float
    max_price: float
    price_date: str
    distance_km: float | None = None
    estimated_transport_cost_per_qtl: float
    net_price_per_qtl: float
    net_total_realization_inr: float
    price_provenance: Provenance
    source: str


class MandiComparisonResponse(BaseModel):
    commodity: str
    origin_district: str
    quantity_quintals: float
    transport_rate_per_qtl_per_100km: float
    total_markets_compared: int
    best_market: str | None = None
    best_net_price_per_qtl: float | None = None
    comparisons: list[MandiComparisonItem]
    price_provenance: Provenance
    comparison_provenance: Provenance = Provenance.ESTIMATED
    methodology: str
    source: str


# Benchmark APMC daily price dataset for Maharashtra key agricultural commodities
# Based on APMC / Agmarknet reference bulletins
BENCHMARK_APMC_PRICES: list[dict] = [
    {
        "id": "APMC-REF-NSK-ONION-01",
        "commodity": "Onion",
        "district": "Nashik",
        "market": "Lasalgaon",
        "variety": "Red Onion",
        "min_price": 1400.0,
        "modal_price": 2250.0,
        "max_price": 2850.0,
        "arrival_quantity_quintals": 12450.0,
        "price_date": "2026-10-19",
        "provenance": Provenance.CURATED_REFERENCE,
        "source": "Agmarknet APMC Reference",
        "attribution": "APMC Daily Reference Bulletin (Sample data, not live feed)",
    },
    {
        "id": "APMC-REF-NSK-ONION-02",
        "commodity": "Onion",
        "district": "Nashik",
        "market": "Pimpalgaon",
        "variety": "Pusa Red",
        "min_price": 1350.0,
        "modal_price": 2180.0,
        "max_price": 2720.0,
        "arrival_quantity_quintals": 9800.0,
        "price_date": "2026-10-19",
        "provenance": Provenance.CURATED_REFERENCE,
        "source": "Agmarknet APMC Reference",
        "attribution": "APMC Daily Reference Bulletin (Sample data, not live feed)",
    },
    {
        "id": "APMC-REF-PUN-ONION-01",
        "commodity": "Onion",
        "district": "Pune",
        "market": "Pune Gultekdi",
        "variety": "Local Red",
        "min_price": 1500.0,
        "modal_price": 2300.0,
        "max_price": 2900.0,
        "arrival_quantity_quintals": 8500.0,
        "price_date": "2026-10-19",
        "provenance": Provenance.CURATED_REFERENCE,
        "source": "Agmarknet APMC Reference",
        "attribution": "APMC Daily Reference Bulletin (Sample data, not live feed)",
    },
    {
        "id": "APMC-REF-SOL-ONION-01",
        "commodity": "Onion",
        "district": "Solapur",
        "market": "Solapur APMC",
        "variety": "Red Onion",
        "min_price": 1200.0,
        "modal_price": 1950.0,
        "max_price": 2550.0,
        "arrival_quantity_quintals": 15200.0,
        "price_date": "2026-10-19",
        "provenance": Provenance.CURATED_REFERENCE,
        "source": "Agmarknet APMC Reference",
        "attribution": "APMC Daily Reference Bulletin (Sample data, not live feed)",
    },
    {
        "id": "APMC-REF-NAG-SOY-01",
        "commodity": "Soybean",
        "district": "Nagpur",
        "market": "Nagpur APMC",
        "variety": "Yellow (JS-335)",
        "min_price": 4100.0,
        "modal_price": 4580.0,
        "max_price": 4820.0,
        "arrival_quantity_quintals": 4300.0,
        "price_date": "2026-10-19",
        "provenance": Provenance.CURATED_REFERENCE,
        "source": "Agmarknet APMC Reference",
        "attribution": "APMC Daily Reference Bulletin (Sample data, not live feed)",
    },
    {
        "id": "APMC-REF-AKL-SOY-01",
        "commodity": "Soybean",
        "district": "Akola",
        "market": "Akola APMC",
        "variety": "Yellow",
        "min_price": 4050.0,
        "modal_price": 4520.0,
        "max_price": 4750.0,
        "arrival_quantity_quintals": 6200.0,
        "price_date": "2026-10-19",
        "provenance": Provenance.CURATED_REFERENCE,
        "source": "Agmarknet APMC Reference",
        "attribution": "APMC Daily Reference Bulletin (Sample data, not live feed)",
    },
    {
        "id": "APMC-REF-AMR-COT-01",
        "commodity": "Cotton",
        "district": "Amravati",
        "market": "Amravati APMC",
        "variety": "Medium Staple (H-4)",
        "min_price": 6800.0,
        "modal_price": 7450.0,
        "max_price": 7820.0,
        "arrival_quantity_quintals": 3100.0,
        "price_date": "2026-10-19",
        "provenance": Provenance.CURATED_REFERENCE,
        "source": "Agmarknet APMC Reference",
        "attribution": "APMC Daily Reference Bulletin (Sample data, not live feed)",
    },
    {
        "id": "APMC-REF-AUR-COT-01",
        "commodity": "Cotton",
        "district": "Chhatrapati Sambhajinagar",
        "market": "Jalna APMC",
        "variety": "Long Staple (Bt)",
        "min_price": 7100.0,
        "modal_price": 7650.0,
        "max_price": 8050.0,
        "arrival_quantity_quintals": 4800.0,
        "price_date": "2026-10-19",
        "provenance": Provenance.CURATED_REFERENCE,
        "source": "Agmarknet APMC Reference",
        "attribution": "APMC Daily Reference Bulletin (Sample data, not live feed)",
    },
    {
        "id": "APMC-REF-PUN-TOM-01",
        "commodity": "Tomato",
        "district": "Pune",
        "market": "Narayangaon",
        "variety": "Hybrid Tomato",
        "min_price": 800.0,
        "modal_price": 1400.0,
        "max_price": 1900.0,
        "arrival_quantity_quintals": 5400.0,
        "price_date": "2026-10-19",
        "provenance": Provenance.CURATED_REFERENCE,
        "source": "Agmarknet APMC Reference",
        "attribution": "APMC Daily Reference Bulletin (Sample data, not live feed)",
    },
    {
        "id": "APMC-REF-AHM-WHT-01",
        "commodity": "Wheat",
        "district": "Ahmednagar",
        "market": "Rahuri APMC",
        "variety": "Lokwan",
        "min_price": 2450.0,
        "modal_price": 2820.0,
        "max_price": 3150.0,
        "arrival_quantity_quintals": 2800.0,
        "price_date": "2026-10-19",
        "provenance": Provenance.CURATED_REFERENCE,
        "source": "Agmarknet APMC Reference",
        "attribution": "APMC Daily Reference Bulletin (Sample data, not live feed)",
    },
    {
        "id": "APMC-REF-LAT-CHN-01",
        "commodity": "Gram (Chana)",
        "district": "Latur",
        "market": "Latur APMC",
        "variety": "Desi Chana",
        "min_price": 5400.0,
        "modal_price": 5950.0,
        "max_price": 6300.0,
        "arrival_quantity_quintals": 3900.0,
        "price_date": "2026-10-19",
        "provenance": Provenance.CURATED_REFERENCE,
        "source": "Agmarknet APMC Reference",
        "attribution": "APMC Daily Reference Bulletin (Sample data, not live feed)",
    },
    {
        "id": "APMC-REF-KOL-JAG-01",
        "commodity": "Jaggery (Gul)",
        "district": "Kolhapur",
        "market": "Kolhapur APMC",
        "variety": "Special Yellow Box",
        "min_price": 3800.0,
        "modal_price": 4350.0,
        "max_price": 4900.0,
        "arrival_quantity_quintals": 7200.0,
        "price_date": "2026-10-19",
        "provenance": Provenance.CURATED_REFERENCE,
        "source": "Agmarknet APMC Reference",
        "attribution": "APMC Daily Reference Bulletin (Sample data, not live feed)",
    },
]


class MarketService:
    DATA_GOV_RESOURCE_URL = "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070"

    def __init__(self, records: list[dict] | None = None, cache_ttl_seconds: int = 1800):
        self._records = records if records is not None else BENCHMARK_APMC_PRICES
        self._live_cache: dict[str, tuple[float, list[dict]]] = {}
        self._cache_ttl = cache_ttl_seconds

    def _fetch_live_agmarknet(self, commodity: str | None = None, district: str | None = None) -> list[dict] | None:
        api_key = (settings.data_gov_in_api_key or "").strip()
        if not api_key:
            return None
        cache_key = f"{(commodity or '').lower()}_{(district or '').lower()}"
        now = time.time()
        cached = self._live_cache.get(cache_key)
        if cached and cached[0] > now:
            return cached[1]
        params: dict[str, str | int] = {
            "api-key": api_key,
            "format": "json",
            "limit": 25,
            "filters[state]": "Maharashtra",
        }
        if commodity:
            params["filters[commodity]"] = commodity
        if district:
            params["filters[district]"] = district
        try:
            with httpx.Client(timeout=4.0) as client:
                resp = client.get(self.DATA_GOV_RESOURCE_URL, params=params)
                resp.raise_for_status()
                raw_records = resp.json().get("records", [])
        except Exception:
            return None

        parsed: list[dict] = []
        today_str = datetime.now(timezone.utc).date().isoformat()
        for idx, rec in enumerate(raw_records):
            try:
                parsed.append(
                    {
                        "id": f"AGMARKNET-LIVE-{idx}-{rec.get('market', 'MKT')}",
                        "commodity": str(rec.get("commodity", commodity or "Unknown")),
                        "district": str(rec.get("district", district or "Maharashtra")),
                        "market": str(rec.get("market", "APMC")),
                        "variety": str(rec.get("variety", "FAQ")),
                        "min_price": float(rec.get("min_price", 0)),
                        "modal_price": float(rec.get("modal_price", 0)),
                        "max_price": float(rec.get("max_price", 0)),
                        "arrival_quantity_quintals": None,
                        "price_date": str(rec.get("arrival_date", today_str)),
                        "as_of": str(rec.get("arrival_date", today_str)),
                        "provenance": Provenance.LIVE,
                        "source": "data.gov.in Agmarknet API",
                        "attribution": "Government of India Open Government Data (data.gov.in)",
                    }
                )
            except (TypeError, ValueError):
                continue
        if parsed:
            self._live_cache[cache_key] = (now + self._cache_ttl, parsed)
            return parsed
        return None

    def query_prices(
        self,
        commodity: str | None = None,
        district: str | None = None,
        market: str | None = None,
    ) -> MarketQueryResponse:
        live_records = self._fetch_live_agmarknet(commodity=commodity, district=district)
        filtered = live_records if live_records is not None else self._records
        is_live = live_records is not None

        if commodity:
            c_low = commodity.strip().lower()
            filtered = [r for r in filtered if c_low in r["commodity"].lower()]

        if district:
            d_low = district.strip().lower()
            filtered = [r for r in filtered if d_low in r["district"].lower()]

        if market:
            m_low = market.strip().lower()
            filtered = [r for r in filtered if m_low in r["market"].lower()]

        # Deduplicate records by ID
        seen_ids = set()
        deduped: list[MandiPriceRecord] = []
        for r in filtered:
            if r["id"] not in seen_ids:
                seen_ids.add(r["id"])
                deduped.append(MandiPriceRecord(**r))

        if not deduped:
            return MarketQueryResponse(
                query_commodity=commodity,
                query_district=district,
                total_records=0,
                records=[],
                provenance=Provenance.UNAVAILABLE,
                source="Agmarknet APMC Reference",
                attribution="APMC Reference Dataset (Sample, not live)",
                notes=["No reference mandi price records found matching the requested query parameters."],
            )

        if is_live:
            return MarketQueryResponse(
                query_commodity=commodity,
                query_district=district,
                total_records=len(deduped),
                records=deduped,
                as_of=deduped[0].price_date,
                sample_notice="Live Agmarknet API feed via data.gov.in",
                provenance=Provenance.LIVE,
                source="data.gov.in Agmarknet API",
                attribution="Government of India Open Government Data",
                notes=["Live APMC rates fetched from data.gov.in in INR per quintal."],
            )

        return MarketQueryResponse(
            query_commodity=commodity,
            query_district=district,
            total_records=len(deduped),
            records=deduped,
            as_of="2026-10-19",
            sample_notice="Sample reference rates, reference date shown, not live.",
            provenance=Provenance.CURATED_REFERENCE,
            source="Agmarknet APMC Reference",
            attribution="APMC Reference Dataset (Sample, not live)",
            notes=["Sample, not live. Reference rates, reference date shown. Prices reported in INR per quintal (100 kg) as of 2026-10-19."],
        )

    def compare_mandis(
        self,
        commodity: str,
        origin_district: str = "Nashik",
        quantity_quintals: float = 10.0,
        transport_rate_per_qtl_per_100km: float = 120.0,
    ) -> MandiComparisonResponse:
        """Compare APMC mandis for a commodity ranked by net price after transport cost."""
        resp = self.query_prices(commodity=commodity)
        if not resp.records:
            return MandiComparisonResponse(
                commodity=commodity,
                origin_district=origin_district,
                quantity_quintals=quantity_quintals,
                transport_rate_per_qtl_per_100km=transport_rate_per_qtl_per_100km,
                total_markets_compared=0,
                comparisons=[],
                price_provenance=Provenance.UNAVAILABLE,
                methodology="Estimated road distance = Haversine * 1.25; transport cost = (distance_km / 100) * rate.",
                source=resp.source,
            )

        scored: list[dict] = []
        for rec in resp.records:
            dist = estimate_road_distance_km(origin_district, rec.district)
            transport = round((dist / 100.0) * transport_rate_per_qtl_per_100km, 2) if dist is not None else 0.0
            net_qtl = round(rec.modal_price - transport, 2)
            net_total = round(net_qtl * quantity_quintals, 2)
            scored.append(
                {
                    "rec": rec,
                    "distance_km": dist,
                    "transport": transport,
                    "net_qtl": net_qtl,
                    "net_total": net_total,
                }
            )

        scored.sort(key=lambda x: x["net_qtl"], reverse=True)
        items = [
            MandiComparisonItem(
                rank=idx + 1,
                id=s["rec"].id,
                commodity=s["rec"].commodity,
                district=s["rec"].district,
                market=s["rec"].market,
                variety=s["rec"].variety,
                min_price=s["rec"].min_price,
                modal_price=s["rec"].modal_price,
                max_price=s["rec"].max_price,
                price_date=s["rec"].price_date,
                distance_km=s["distance_km"],
                estimated_transport_cost_per_qtl=s["transport"],
                net_price_per_qtl=s["net_qtl"],
                net_total_realization_inr=s["net_total"],
                price_provenance=s["rec"].provenance,
                source=s["rec"].source,
            )
            for idx, s in enumerate(scored)
        ]

        return MandiComparisonResponse(
            commodity=commodity,
            origin_district=origin_district,
            quantity_quintals=quantity_quintals,
            transport_rate_per_qtl_per_100km=transport_rate_per_qtl_per_100km,
            total_markets_compared=len(items),
            best_market=items[0].market,
            best_net_price_per_qtl=items[0].net_price_per_qtl,
            comparisons=items,
            price_provenance=resp.provenance,
            methodology="Estimated road distance = Haversine * 1.25 (18 km intra-district default); transport cost = (distance_km / 100) * rate.",
            source=resp.source,
        )

    def get_available_commodities(self) -> list[str]:
        return sorted(list({r["commodity"] for r in self._records}))

    def get_available_districts(self) -> list[str]:
        return sorted(list({r["district"] for r in self._records}))


market_service = MarketService()
